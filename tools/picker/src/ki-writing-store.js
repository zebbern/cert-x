// The current text keeps its original key for existing installations. Metadata
// and named milestones are committed together with that text.
const kiWritingPrefix = "ki_writing:";
const kiWritingMetaPrefix = "ki_writing_meta:";
// A line bookmark stays with the same line when text above it changes.
// Positions within an edited block keep their relative line if it survives.
function kiWritingMoveMarks(before, after, marks = []) {
  if (!marks.length || before === after) return marks;
  const old = before.split("\n"), next = after.split("\n");
  let start = 0, end = old.length, tail = next.length;
  while (start < end && old[start] === next[start]) start++;
  while (end > start && tail > start && old[end-1] === next[tail-1]) { end--; tail--; }
  return marks.filter(line => line < tail || line >= end).map(line => line >= end ? line + tail - end : line);
}
function kiWritingRecord(id, values) {
  const text = values[kiWritingPrefix + id];
  if (typeof text !== "string") return null;
  const meta = values[kiWritingMetaPrefix + id] || {};
  return { title: meta.title || "", original: meta.original, revision: meta.revision ?? 1,
    updatedAt: meta.updatedAt || 0, versions: meta.versions || [], bookmarks: meta.bookmarks || [], text };
}
async function kiWritingRead(id) {
  return kiWritingRecord(id, await chrome.storage.local.get([kiWritingPrefix + id, kiWritingMetaPrefix + id]));
}

async function kiWritingCommit(id, edit) {
  return navigator.locks.request(kiWritingPrefix + id, async () => {
    const prior = await kiWritingRead(id);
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
    await chrome.storage.local.set({ [kiWritingPrefix + id]: text, [kiWritingMetaPrefix + id]: meta });
    return { saved: { ...meta, text } };
  });
}
