import { pdfForFile } from "./pdf.mjs";

export function transientFileError(error) {
  return error?.name === "NotReadableError" || error?.name === "AbortError";
}

// Only the current composer can share unfinished work. Once a file is ready
// its tray entry already holds the text, so a weak key is enough for reuse.
const documentReads = new WeakMap();

export async function readDocument(file, extract, read) {
  if (!read?.pending) return extract(file, read);
  // An earlier read can finish while a second copy is still being hashed.
  // Keep the job available to overlapping files of this format and size, but
  // only reuse its result when the bytes (not file names or dates) match.
  const group = file.name.split(".").pop().toLowerCase() + ":" + file.size;
  const batch = read.pending.get(group) || { readers: new Set(), jobs: new Map() };
  read.pending.set(group, batch);
  batch.readers.add(read);
  try {
    const bytes = await file.arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (read.cancelled()) throw Error("Attachment removed");
    const key = read.key = group + ":" + digest.join(".");
    const ready = read.ready.find(item => read.keys.get(item) === key);
    if (ready) return ready.kiPdf ? pdfForFile(file, ready) : ready.text;

    let job = batch.jobs.get(key);
    if (!job) {
      job = {};
      job.result = extract({ name: file.name, arrayBuffer: async () => bytes }, {
        cancelled: () => ![...batch.readers].some(user => (!user.key || user.key === key) && !user.cancelled()),
        progress: value => {
          job.progress = value;
          for (const user of batch.readers) if (user.key === key && !user.cancelled()) user.progress(value);
        },
      }).catch(error => { batch.jobs.delete(key); throw error; });
      batch.jobs.set(key, job);
    } else if (job.progress) read.progress(job.progress);
    const result = await job.result;
    return result.kiPdf ? pdfForFile(file, result) : result;
  } finally {
    batch.readers.delete(read);
    if (!batch.readers.size) read.pending.delete(group);
  }
}

// A failed file stays in its original position until removed or explicitly skipped.
// Keep the File for transient read errors only, never in the saved draft.
export async function addFiles(files, retryId, { used, session, removed, previews, release, stage, update, pageImage, nativePdf, ready = [] }, parser) {
  const chat = session.current;
  let batch = documentReads.get(session);
  if (!batch || batch.chat !== chat) {
    batch = { chat, pending: new Map(), keys: new WeakMap() };
    documentReads.set(session, batch);
  }
  // Preserve the composer's existing six-attachment limit across paste, drop and selection.
  const limit = 6;
  const entries = files.map((file, index) => {
    const id = retryId || parser.newId(), entry = { id, fileName: file.name, kind: parser.isImage(file) ? "image" : "file" };
    if (used + index >= limit) return { ...entry, status: "error", error: fileReason(lang => parser.overLimit(lang, limit)) };
    if (entry.kind === "image") {
      entry.imageUrl = URL.createObjectURL(file);
      previews.current.set(id, entry.imageUrl);
    }
    return { ...entry, fileSize: file.size, mimeType: file.type, status: "parsing" };
  });
  const replace = entry => update(items => items.map(item => item.id === entry.id ? entry : item));
  if (retryId) replace(entries[0]);
  else update(items => [...items, ...entries]);
  await Promise.all(entries.map(async ({ id, fileName, kind, status }, index) => {
    if (status === "error") return;
    const file = files[index], cancelled = () => removed.current.delete(id) || chat !== session.current;
    try {
      const read = {
        pending: batch.pending, keys: batch.keys, ready,
        cancelled: () => removed.current.has(id) || chat !== session.current,
        progress: kiProgress => replace({ ...entries[index], kiProgress }),
      };
      const parsed = await parser.parse(file, read);
      if (cancelled()) return;
      if (parsed.kiPdf?.readable === 0 && !nativePdf) {
        replace({ ...parsed, id, status: "error", error: {
          en: "No readable text after English OCR. Review pages to attach an image.",
          "zh-CN": "英文 OCR 未识别出文字。可预览页面并附加图片。",
        } });
        return;
      }
      // A derived page image has no original file to save in addition to the PDF.
      if (!pageImage) {
        const original = await parser.original(file);
        if (cancelled()) return;
        stage(id, original);
      }
      const item = { ...parsed, id, status: "ready" };
      if (read.key && !item.kiPdf?.pages.some(page => page.source === "failed")) batch.keys.set(item, read.key);
      replace(item);
    } catch (error) {
      if (cancelled()) return;
      const retryable = transientFileError(error);
      replace({ id, fileName, kind, status: "error", error: fileReason(lang => parser.describe(lang, error, fileName)),
        retryFile: retryable ? file : null, pageImage });
    } finally {
      release(id);
    }
  }));
}

// Use the existing parser's translations. Error objects don't survive session
// storage, and users can switch language while this draft is still open.
function fileReason(describe) {
  return { en: describe("en"), "zh-CN": describe("zh-CN") };
}

export function pendingFile({ id, fileName, kind, error, kiPdf }) {
  // Pending reads and missing stored bytes both require a fresh selection.
  if (kiPdf?.readable === 0) error = {
    en: "No readable text after English OCR. Reattach the PDF to review pages.",
    "zh-CN": "英文 OCR 未识别出文字。请重新添加 PDF 以预览页面。",
  };
  return { id, fileName, kind, status: "error", error };
}

export function filesForSend(items, skipFailed, nativePdf = false) {
  if (items.some(item => item.status === "parsing" || (item.status === "error" && skipFailed !== true))) return null;
  return items.filter(item => item.status !== "error").map(({kiPdf, nativePdf:previous, ...item}) =>
    nativePdf && (kiPdf || previous) ? {...item,nativePdf:true} : item);
}
