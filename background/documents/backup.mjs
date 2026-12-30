// Backups contain visible text and opt-in saved documents. Imported records
// live beside ordinary history but never become live conversations.
export const kiBackupFormat = "cert-x.chats";
export const kiDisplayChoices = {
  sidepanel_theme: ["dark", "light", "system"],
  sidepanel_language: ["en", "zh-CN"],
  sidepanel_zoom: [0.8, 0.9, 1, 1.1, 1.25, 1.5],
};
export function kiBackupDisplay(values) {
  return Object.fromEntries(Object.entries(kiDisplayChoices)
    .filter(([key, allowed]) => allowed.includes(values?.[key]))
    .map(([key]) => [key, values[key]]));
}

export function kiBackupDocument(value) {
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

export function kiTextBackup(chat) {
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

// Recheck on confirmation, including copies from earlier imports. Never
// overwrite an original or create an extra copy on repeated imports.
export function kiPlanBackup(chats, known, includeConflicts) {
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
