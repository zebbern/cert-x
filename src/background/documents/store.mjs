// The current text keeps its original key for existing installations. Metadata
// and named milestones are committed together with that text.
export const kiWritingPrefix = "ki_writing:";
export const kiWritingMetaPrefix = "ki_writing_meta:";
// A line bookmark stays with the same line when text above it changes.
// Positions within an edited block keep their relative line if it survives.
export function kiWritingMoveMarks(before, after, marks = []) {
  if (!marks.length || before === after) return marks;
  const old = before.split("\n"), next = after.split("\n");
  let start = 0, end = old.length, tail = next.length;
  while (start < end && old[start] === next[start]) start++;
  while (end > start && tail > start && old[end-1] === next[tail-1]) { end--; tail--; }
  return marks.filter(line => line < tail || line >= end).map(line => line >= end ? line + tail - end : line);
}
export function kiWritingRecord(id, values) {
  const text = values[kiWritingPrefix + id];
  if (typeof text !== "string") return null;
  const meta = values[kiWritingMetaPrefix + id] || {};
  return { title: meta.title || "", original: meta.original, revision: meta.revision ?? 1,
    updatedAt: meta.updatedAt || 0, versions: meta.versions || [], bookmarks: meta.bookmarks || [], text };
}
export async function kiWritingRead(id, local = chrome.storage.local) {
  return kiWritingRecord(id, await local.get([kiWritingPrefix + id, kiWritingMetaPrefix + id]));
}

export async function kiWritingCommit(id, edit, local = chrome.storage.local, locks = navigator.locks) {
  return locks.request(kiWritingPrefix + id, async () => {
    const prior = await kiWritingRead(id, local);
    const current = prior?.text ?? null;
    const revision = prior?.revision ?? 0;
    // Bookmarks do not change the text revision used by proposals. Compare
    // the editor's original marks separately before replacing them.
    const marks = String(prior?.bookmarks || []);
    const staleMarks = edit.expectedBookmarks !== undefined && marks !== String(edit.expectedBookmarks);
    if (current !== edit.expectedText || revision !== edit.expectedRevision || staleMarks) {
      if (!edit.versionName && prior && current === edit.text &&
          (edit.bookmarks === undefined || marks === String(edit.bookmarks))) return { saved: prior };
      return { conflict: prior };
    }
    const original = prior?.original ?? edit.original;
    const text = edit.versionOnly ? current ?? original : edit.text;
    if (typeof text !== "string" || typeof original !== "string" || typeof edit.text !== "string") throw Error("Missing document text.");
    const versions = [...(prior?.versions || [])], updatedAt = Date.now();
    const next = current === text || (!prior && edit.versionOnly) ? revision : revision + 1;
    if (edit.versionName !== undefined || edit.versionOnly) {
      const name = edit.versionName?.trim();
      if (!name) throw Error("Enter a version name.");
      if (versions.some(v => v.name.toLowerCase() === name.toLowerCase())) throw Error("That version name is already in use.");
      versions.push({ name, text: edit.text, revision: next, updatedAt });
    }
    const bookmarks = edit.bookmarks ?? kiWritingMoveMarks(current ?? original, text, prior?.bookmarks);
    const meta = { title: prior?.title || edit.title, original, revision: next, updatedAt, versions, bookmarks };
    await local.set({ [kiWritingPrefix + id]: text, [kiWritingMetaPrefix + id]: meta });
    return { saved: { ...meta, text } };
  });
}

// Existing text-only edits have no metadata. The key alone must keep their
// conversation; the title and original are recovered from its first card.
export async function kiDocumentIndex(local = chrome.storage.local) {
  const byChat = new Map();
  for (const key of await local.getKeys()) {
    if (!key.startsWith(kiWritingPrefix)) continue;
    const id = key.slice(kiWritingPrefix.length), chat = id.split(":")[0];
    if (!byChat.has(chat)) byChat.set(chat, []);
    byChat.get(chat).push(id);
  }
  return byChat;
}

export async function kiLocalWriting(entry, items, ids, local = chrome.storage.local) {
  const documents = [];
  for (const id of ids || []) {
    const record = await kiWritingRead(id, local);
    if (!record) continue;
    const original = items.find(item => item.name === "create_document" && entry.chatId + ":" + item.toolCallId === id)?.args;
    documents.push({ ...record, id, title: record.title || original?.title || entry.title,
      updatedAt: record.updatedAt || entry.lastActiveAt, original: record.original ?? original?.text ?? record.text });
  }
  return documents;
}

export async function kiClearWriting(chat, storage = chrome.storage) {
  const keys = (await storage.local.getKeys()).filter(key => [kiWritingPrefix, kiWritingMetaPrefix].some(prefix => key.startsWith(prefix + chat + ":")));
  if (keys.length) await storage.local.remove(keys);
  const temporary = (await storage.session.getKeys()).filter(key =>
    ["ki_table:", "ki_chart:", "ki_writing_draft:"].some(prefix => key.startsWith(prefix + chat + ":")));
  if (temporary.length) await storage.session.remove(temporary);
}
