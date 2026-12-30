import { kiBackupFormat } from "../documents/backup.mjs";

// The database name, v1 keys and counters are persisted in users' profiles.
// Changing the spelling would silently create a second, empty history.
const databaseName = "webbridge-conversations";
const version = 1;
const allStores = ["chats", "records", "blobs"];
// v1 charges serialized string lengths against this per-chat budget.
// Keep its units and freeze point, including the last record that crossed it.
const chatBudget = 512 * 1024 * 1024;
const size = value => typeof value === "string" ? value.length : JSON.stringify(value).length;

export class ChatStoreFullError extends Error {
  constructor(chatId, bytes) {
    super("Conversation " + chatId + " reached the store ceiling (" + bytes + " bytes)");
    this.name = "ChatStoreFullError";
    this.chatId = chatId;
    this.bytes = bytes;
  }
}

function read(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? Error("IndexedDB request failed"));
  });
}

let opening;
function connect() {
  if (opening) return opening;
  const request = indexedDB.open(databaseName, version);
  request.onupgradeneeded = () => {
    const db = request.result;
    if (!db.objectStoreNames.contains("records")) {
      db.createObjectStore("records", {autoIncrement:true}).createIndex("by_chat", "chatId");
    }
    if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs", {keyPath:["chatId", "blobId"]});
    if (!db.objectStoreNames.contains("chats")) db.createObjectStore("chats", {keyPath:"chatId"});
  };
  function reset() {
    if (opening === pending) opening = undefined;
  }
  const pending = read(request).then(db => {
    db.onclose = reset;
    db.onversionchange = () => { db.close(); reset(); };
    return db;
  }, error => { reset(); throw error; });
  opening = pending;
  return pending;
}

// Only await IndexedDB operations inside a transaction. Resolve after the
// commit so a caller never announces a revision or deletion that failed.
async function write(stores, update, durability = "default") {
  const tx = (await connect()).transaction(stores, "readwrite", {durability});
  const committed = new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? Error("Chat storage transaction aborted"));
  });
  try {
    const result = await update(tx);
    await committed;
    return result;
  } catch (error) {
    try { tx.abort(); } catch { /* The engine already aborted it. */ }
    await committed.catch(() => {});
    throw error;
  }
}

async function reader(name) {
  return (await connect()).transaction(name).objectStore(name);
}

export const transcripts = {
  async read(chatId) {
    const records = await reader("records");
    return (await read(records.index("by_chat").getAll(chatId))).map(row => row.record);
  },

  begin(chatId, browserSession) {
    return write(["chats"], async tx => {
      const chats = tx.objectStore("chats");
      const item = await read(chats.get(chatId));
      const sessionChanged = item?.browserSession !== browserSession;
      if (sessionChanged) chats.put({chatId,createdAt:Date.now(),bytes:0,...item,browserSession});
      return {existed:item !== undefined,sessionChanged};
    });
  },

  async append(chatId, record) {
    // Prioritize durability for the reply a reader may have just seen.
    // Flush the rolling snapshot, final text and completed turn. Keep the
    // default for other journal traffic, including intermediate tool results.
    const persist = record.checkpoint || record.event?.part?.type === "text" || record.type === "turn.ended";
    const bytes = await write(["records", "chats"], async tx => {
      const chats = tx.objectStore("chats");
      const item = await read(chats.get(chatId));
      if (item?.frozen) throw new ChatStoreFullError(chatId, item.bytes);
      const records = tx.objectStore("records");
      const length = size(record);
      let bytes = (item?.bytes ?? 0) + length;
      const next = {...item,chatId,createdAt:item?.createdAt ?? record.time};
      // Replace the rolling text snapshot and its storage charge atomically.
      // An interrupted step keeps its last snapshot when a new step begins.
      const event = record.event;
      if (event?.type === "content.part" && event.part.type === "text") {
        if (next.checkpoint && next.checkpoint.stepUuid === event.stepUuid) {
          records.delete(next.checkpoint.key);
          bytes -= next.checkpoint.length;
        }
        delete next.checkpoint;
      }
      const added = records.add({chatId,record});
      if (record.checkpoint) next.checkpoint = {key:await read(added),length,stepUuid:event.stepUuid};
      chats.put({...next,bytes,
        ...(bytes > chatBudget ? {frozen:true} : {})});
      return bytes;
    },persist ? "strict" : "default");
    if (bytes > chatBudget) throw new ChatStoreFullError(chatId, bytes);
  },

  storeAttachment(chatId, blobId, data) {
    return write(["blobs","chats"], async tx => {
      const chats = tx.objectStore("chats");
      const item = await read(chats.get(chatId));
      const blobs = tx.objectStore("blobs");
      const previous = await read(blobs.get([chatId,blobId]));
      blobs.put({chatId,blobId,data});
      const bytes = (item?.bytes ?? 0) + data.length - (previous?.data.length ?? 0);
      chats.put({chatId,createdAt:Date.now(),...item,bytes});
    });
  },

  async readAttachment(chatId, blobId) {
    return (await read((await reader("blobs")).get([chatId,blobId])))?.data;
  },

  discardAttachments(chatId, ids) {
    return write(["blobs","chats"], async tx => {
      const blobs = tx.objectStore("blobs");
      let discarded = 0;
      for (const id of ids) {
        const value = await read(blobs.get([chatId,id]));
        if (!value) continue;
        discarded += value.data.length;
        blobs.delete([chatId,id]);
      }
      const chats = tx.objectStore("chats");
      const item = await read(chats.get(chatId));
      if (item && discarded) chats.put({...item,bytes:Math.max(0,item.bytes-discarded)});
    });
  }
};

export const chatRecords = {
  async get(chatId) { return read((await reader("chats")).get(chatId)); },
  async list() { return read((await reader("chats")).getAll()); },

  change(chatId, patch) {
    return write(["chats"], async tx => {
      const store = tx.objectStore("chats");
      const item = await read(store.get(chatId));
      if (!item) return;
      for (const [key, value] of Object.entries(patch(item))) {
        if (value === undefined) delete item[key];
        else item[key] = value;
      }
      store.put(item);
      return item;
    });
  },

  async importCopies(copies,userId) {
    if (!copies.length) return;
    await write(["chats","records"], tx => {
      for (const chat of copies) {
        const chatId = "archive-" + crypto.randomUUID();
        const record = { type:kiBackupFormat,chat };
        tx.objectStore("records").add({chatId,record});
        tx.objectStore("chats").add({chatId,userId,createdAt:chat.date,lastActiveAt:chat.date,
          // Preserve the existing backup preview width and source identity.
          title:chat.title,preview:chat.messages[0].text.slice(0,140),bytes:size(record),
          archived:true,archiveSource:chat.id,documentCount:chat.documents?.length || 0});
      }
    });
  },

  remove(chatId) {
    return write(allStores, async tx => {
      const records = tx.objectStore("records");
      const keys = await read(records.index("by_chat").getAllKeys(chatId));
      for (const key of keys) records.delete(key);
      tx.objectStore("blobs").delete(IDBKeyRange.bound([chatId,""],[chatId,"\uFFFF"]));
      tx.objectStore("chats").delete(chatId);
    });
  }
};
