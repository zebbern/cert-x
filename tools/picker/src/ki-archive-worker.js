// Backups contain visible text and opt-in saved documents. Imported records
// live beside ordinary history but never become live conversations.
const kiBackupFormat = "cert-x.chats";
const kiDisplayChoices = {
  sidepanel_theme: ["dark", "light", "system"],
  sidepanel_language: ["en", "zh-CN"],
  sidepanel_zoom: [0.8, 0.9, 1, 1.1, 1.25, 1.5],
};
function kiBackupDisplay(values) {
  return Object.fromEntries(Object.entries(kiDisplayChoices)
    .filter(([key, allowed]) => allowed.includes(values?.[key]))
    .map(([key]) => [key, values[key]]));
}

// Existing text-only edits have no metadata. The key alone must keep their
// conversation; the title and original are recovered from its first card.
async function kiDocumentIndex() {
  const byChat = new Map();
  for (const key of await chrome.storage.local.getKeys()) {
    if (!key.startsWith(kiWritingPrefix)) continue;
    const id = key.slice(kiWritingPrefix.length), chat = id.split(":")[0];
    if (!byChat.has(chat)) byChat.set(chat, []);
    byChat.get(chat).push(id);
  }
  return byChat;
}

async function kiHistoryWithWriting() {
  const [entries, saved] = await Promise.all([Lk(await WL(), await GL()), kiDocumentIndex()]);
  return entries.map(entry => ({ ...entry, documentCount: saved.get(entry.chatId)?.length || entry.documentCount || 0 }));
}

async function kiLocalWriting(entry, items, ids) {
  const documents = [];
  for (const id of ids || []) {
    const record = await kiWritingRead(id);
    if (!record) continue;
    const original = items.find(item => item.name === "create_document" && entry.chatId + ":" + item.toolCallId === id)?.args;
    documents.push({ ...record, id, title: record.title || original?.title || entry.title,
      updatedAt: record.updatedAt || entry.lastActiveAt, original: record.original ?? original?.text ?? record.text });
  }
  return documents;
}
function kiBackupDocument(value) {
  const { title, original, text, revision, updatedAt, versions, bookmarks = [] } = value || {};
  const integer = n => Number.isSafeInteger(n) && n >= 0;
  if (![title, original, text].every(s => typeof s === "string") ||
      !integer(revision) || !integer(updatedAt) || !Array.isArray(versions)) throw Error("invalid");
  if (!Array.isArray(bookmarks)) throw Error("invalid");
  if (bookmarks.length) {
    const lines = text.split("\n").length;
    if (bookmarks.some((line,i) => !integer(line) || line >= lines || (i && line <= bookmarks[i-1]))) throw Error("invalid");
  }
  return { title, original, text, revision, updatedAt, ...(bookmarks.length ? {bookmarks} : {}), versions: versions.map(v => {
    if (!v || typeof v.name !== "string" || typeof v.text !== "string" || !integer(v.revision) || !integer(v.updatedAt)) throw Error("invalid");
    return { name: v.name, text: v.text, revision: v.revision, updatedAt: v.updatedAt };
  }) };
}

function kiTextBackup(chat) {
  const { id, title, date, kept, messages } = chat || {};
  if (typeof id !== "string" || !id || typeof title !== "string" || !Number.isSafeInteger(date) ||
      date < 0 || !Number.isFinite(new Date(date).getTime()) || typeof kept !== "boolean" ||
      !Array.isArray(messages) || !messages.length) throw Error("invalid");
  if (chat.documents !== undefined && !Array.isArray(chat.documents)) throw Error("invalid");
  return { id, title, date, kept, ...(chat.documents?.length ? { documents: chat.documents.map(kiBackupDocument) } : {}), messages: messages.map(item => {
    if (!["user", "assistant"].includes(item?.role) || typeof item.text !== "string") throw Error("invalid");
    return { role: item.role, text: item.text };
  }) };
}

async function kiReadBackup(entry, context, index, include = false) {
  const records = await AI(entry.chatId);
  if (entry.archived) {
    const saved = records.find(item => item.type === kiBackupFormat);
    return kiTextBackup({ ...saved?.chat, title: entry.title, documents: include ? saved?.chat?.documents : undefined });
  }
  // The existing timeline reader accounts for undone turns. Do not resolve
  // file data or include internal records, connection settings or tool output.
  const { items } = await rI(records);
  const chat = context.chats[entry.chatId];
  const messages = items.filter(item => item.kind === "user" || item.kind === "assistant")
    .map(item => ({ role: item.kind, text: (item.text || "").replaceAll("\uFFFC", "") }));
  return kiTextBackup({ id: entry.chatId, title: entry.title, date: entry.lastActiveAt,
    kept: !!(chat?.workspaceId || chat?.kept || index.has(entry.chatId)), messages,
    documents: include ? await kiLocalWriting(entry, items, index.get(entry.chatId)) : undefined });
}

// Use the same replay as chat history so undone turns never reappear. Backups
// have no message IDs, but their immutable message order gives stable anchors.
async function kiHistoryTimeline(entry, signal) {
  const records = await AI(entry.chatId);
  signal?.throwIfAborted();
  if (!entry.archived) return (await rI(records)).items;
  const chat = kiTextBackup(records.find(row => row.type === kiBackupFormat)?.chat);
  return chat.messages.map(({role, text}, index) => ({ kind: role, id: "archive-" + index, text }));
}

function kiHistoryHits(entry, items, query) {
  const hits = [];
  const messages = items.filter(item => item.kind === "user" || item.kind === "assistant");
  for (const [messageIndex, item] of messages.entries()) {
    const text = (item.text || "").replaceAll("\uFFFC", "");
    const at = text.toLowerCase().indexOf(query);
    if (at < 0) continue;
    // Return a few lines of context for the narrow panel, not the transcript.
    const start = Math.max(0, at - 45), end = at + query.length + 65;
    hits.push({ messageId: item.id, messageIndex, role: item.kind,
      snippet: (start ? "…" : "") + text.slice(start, end).replace(/\s+/g, " ") + (end < text.length ? "…" : "") });
  }
  if (!hits.length && !entry.title.toLowerCase().includes(query)) return null;
  return { chatId: entry.chatId, hits };
}

function kiChatPanelSender(sender) {
  return sender?.id === chrome.runtime.id && sender.url?.split("?")[0] === chrome.runtime.getURL("pages/sidepanel.html");
}

// Read in recency order, outside the backup write queue. Closing the search
// cancels further reads and even skips replay of a still-pending record.
async function kiSearchHistory(input, signal, emit) {
  const query = input.trim().toLowerCase();
  if (!query) return;
  const [userId, active, pending] = await Promise.all([WL(), GL(), kiPendingHistory()]);
  signal.throwIfAborted();
  for (const entry of await Lk(userId, active)) {
    signal.throwIfAborted();
    if (Object.hasOwn(pending,entry.chatId)) continue;
    const items = await kiHistoryTimeline(entry, signal);
    signal.throwIfAborted();
    const match = kiHistoryHits(entry, items, query);
    if (match) emit(match);
  }
}

function kiHistorySearchPort(port) {
  if (port.name !== "ki-history-search") return;
  if (!kiChatPanelSender(port.sender)) { port.disconnect(); return; }
  const search = new AbortController();
  port.onDisconnect.addListener(() => search.abort());
  port.onMessage.addListener(async function start({query}) {
    port.onMessage.removeListener(start);
    function send(row) {
      if (search.signal.aborted) return;
      try { port.postMessage(row); } catch { search.abort(); }
    }
    try {
      await kiSearchHistory(query, search.signal, send);
      send({done:true});
    } catch { send({error:true}); }
  });
}

// Recheck on confirmation, including copies from earlier imports. Never
// overwrite an original or create an extra copy on repeated imports.
function kiPlanBackup(chats, known, includeConflicts) {
  const plan = { added: 0, conflicts: 0, unchanged: 0, insert: [] };
  const index = new Map();
  function remember(chat) {
    if (!index.has(chat.id)) index.set(chat.id, new Set());
    index.get(chat.id).add(JSON.stringify(chat));
  }
  for (const chat of known) remember(chat);
  for (const chat of chats) {
    const versions = index.get(chat.id);
    if (versions?.has(JSON.stringify(chat))) { plan.unchanged++; continue; }
    if (versions) plan.conflicts++;
    else plan.added++;
    if (!versions || includeConflicts) {
      plan.insert.push(chat);
      remember(chat);
    }
  }
  return plan;
}

async function kiImportTextChats(chats, userId) {
  if (!chats.length) return;
  const db = await gk(), tx = db.transaction([sk, lk], "readwrite");
  const done = hk(tx);
  try {
    for (const chat of chats) {
      const chatId = "archive-" + crypto.randomUUID();
      const record = { type: kiBackupFormat, chat };
      tx.objectStore(sk).add({ chatId, record });
      tx.objectStore(lk).add({ chatId, userId, createdAt: chat.date, lastActiveAt: chat.date,
        title: chat.title, preview: chat.messages[0].text.slice(0, 140), bytes: _k(record),
        archived: true, archiveSource: chat.id, documentCount: chat.documents?.length || 0 });
    }
  } catch (error) {
    tx.abort(); await done.catch(() => {}); throw error;
  }
  await done;
}

async function kiBackupRequest(request) {
  const [userId, context, pending, saved] = await Promise.all([WL(), kiContextLoad(), kiPendingHistory(), kiDocumentIndex()]);
  const list = (await Lk(userId, await GL())).filter(item => !Object.hasOwn(pending, item.chatId));
  if (request.op === "timeline") {
    const entry = list.find(item => item.chatId === request.id);
    if (!entry) throw Error("missing");
    return { items: await kiHistoryTimeline(entry) };
  }
  if (request.op === "documents") {
    const documents = [];
    for (const entry of list) {
      if (!entry.documentCount && !saved.has(entry.chatId)) continue;
      const local = entry.archived ? (await kiReadBackup(entry, context, saved, true)).documents || [] :
        await kiLocalWriting(entry, (await rI(await AI(entry.chatId))).items, saved.get(entry.chatId));
      for (const record of local) documents.push({ ...record, entry });
    }
    return { documents: documents.sort((a,b) => b.updatedAt - a.updatedAt) };
  }
  if (request.op === "export") {
    const selected = new Set(request.ids);
    const entries = list.filter(item => selected.has(item.chatId));
    if (!entries.length || selected.size !== entries.length) throw Error("missing");
    const chats = [];
    for (const entry of entries) chats.push(await kiReadBackup(entry, context, saved, request.documents === true));
    const data = { format: kiBackupFormat, version: 1, chats };
    if (request.display) data.display = kiBackupDisplay(await chrome.storage.local.get(Object.keys(kiDisplayChoices)));
    return { data };
  }
  if (request.op === "read") {
    const entry = list.find(item => item.chatId === request.id && item.archived);
    if (!entry) throw Error("missing");
    return { chat: await kiReadBackup(entry, context, saved, true) };
  }
  const data = request.data;
  if (!["preview", "restore"].includes(request.op) || data?.format !== kiBackupFormat || data.version !== 1 ||
      !Array.isArray(data.chats) || !data.chats.length) throw Error("invalid");
  const chats = data.chats.map(kiTextBackup), ids = new Set(chats.map(chat => chat.id));
  const documentCount = chats.reduce((count,chat) => count + (chat.documents?.length || 0), 0);
  const known = [];
  for (const entry of list) {
    if (ids.has(entry.archiveSource || entry.chatId)) known.push(await kiReadBackup(entry, context, saved, documentCount > 0));
  }
  const display = kiBackupDisplay(data.display);
  const { insert, ...counts } = kiPlanBackup(chats, known, request.copies);
  if (request.op === "preview") return { ...counts, documentCount, display: Object.keys(display).length > 0 };
  await kiImportTextChats(insert, userId);
  let displayError = false;
  if (request.display && Object.keys(display).length) {
    try { await chrome.storage.local.set(display); } catch { displayError = true; }
  }
  return { ...counts, restored: insert.length, displayError };
}

let kiBackupQueue = Promise.resolve();
function kiRunBackup(request) {
  const job = kiBackupQueue.then(() => kiBackupRequest(request));
  kiBackupQueue = job.catch(() => {});
  return job;
}
