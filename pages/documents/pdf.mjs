// The original File lives only as long as the active tray item. Drafts persist
// page offsets into the existing extracted text, never another PDF or bitmap.
const sources = new WeakMap();

export const sourceFile = metadata => sources.get(metadata);

const imageEdge = 1568;
const rasterMiB = (imageEdge * 2) ** 2 * 4 / (1024 ** 2);

export async function openPdf(file) {
  const pdf = await import("../../chunks/pdf-D28fd1ry.js");
  pdf.GlobalWorkerOptions.workerSrc = "/assets/pdf.worker.min-CrMmvqMo.mjs";
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, useWasm: false });
  try { return await task.promise; }
  catch (error) {
    await task.destroy();
    throw error;
  }
}

export async function rasterPage(page, label) {
  const { width, height } = page.getViewport({ scale: 1 });
  // Match the image composer's 1568px long edge. OCR uses twice that sampling
  // for small print (~270 dpi on A4), processing only one page at a time.
  const edge = imageEdge, footer = label ? 42 : 0;
  const viewport = page.getViewport({ scale: (label ? edge - footer : edge * 2) / Math.max(width, height) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height) + footer;
  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport, background: "white" }).promise;
  // Providers may receive the image without its filename. Put its citation
  // below the source page, so even multiple attached charts are unambiguous.
  if (label) {
    ctx.fillStyle = "#eee";
    ctx.fillRect(0, canvas.height - footer, canvas.width, footer);
    ctx.fillStyle = "#222";
    ctx.font = "22px sans-serif";
    ctx.fillText(label, 12, canvas.height - 13, canvas.width - 24);
  }
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    canvas.width = canvas.height = 0;
    if (blob) resolve(blob);
    else reject(Error("Page image unavailable"));
  }));
}

function recognize(worker, bytes) {
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => data.failed ? reject(Error("OCR unavailable")) : resolve(data.text);
    worker.onerror = reject;
    worker.postMessage(bytes, [bytes]);
  });
}

export class PdfTextLimit extends Error {
  constructor(length) {
    super("Extracted PDF text exceeds the attachment limit");
    this.length = length;
  }
}

// Keep one queue per composer reader. Text layers never take a raster slot.
export function createPdfReader({
  hardware = globalThis.navigator,
  open = openPdf,
  raster = rasterPage,
  createWorker = () => new Worker(new URL("../../assets/pdf-ocr/worker.js", import.meta.url)),
} = {}) {
  // A 3136² RGBA canvas takes 38 MiB. Allow six buffers for rendering, encoding
  // and the WASM reader. Reserve one sixteenth of reported memory and at most
  // half the CPU threads for OCR, falling back to one worker without hints.
  const limit = Math.max(1, Math.floor(Math.min(
    (hardware?.deviceMemory || 0) * 1024 / 16 / (6 * rasterMiB),
    (hardware?.hardwareConcurrency || 0) / 2
  )));
  const waiters = [];
  let active = 0;

  async function acquire() {
    if (active < limit) active++;
    else await new Promise(resolve => waiters.push(resolve));
    return () => {
      if (waiters.length) waiters.shift()();
      else active--;
    };
  }

  return async function extract(file, { cancelled = () => false, progress = () => {}, maxChars } = {}) {
    const doc = await open(file), total = doc.numPages, pages = [];
    let worker, release, body = "", readable = 0, ocr = 0;
    try {
      for (let number = 1; number <= total; number++) {
        if (cancelled()) throw Error("Attachment removed");
        progress({ page: number, total });
        let page, content = "", source = "text";
        try {
          page = await doc.getPage(number);
          const layer = await page.getTextContent().catch(() => null);
          content = layer?.items.map(part => (part.str || "") + (part.hasEOL ? "\n" : " ")).join("").trim() || "";
          if (!content) {
            if (cancelled()) throw Error("Attachment removed");
            release ??= await acquire();
            if (cancelled()) throw Error("Attachment removed");
            progress({ page: number, total, ocr: true });
            const image = await raster(page);
            const bytes = await image.arrayBuffer();
            if (cancelled()) throw Error("Attachment removed");
            worker ??= createWorker();
            content = await recognize(worker, bytes);
            source = content ? "ocr" : "empty";
          }
        } catch (error) {
          if (cancelled()) throw error;
          // A bad page or unavailable OCR must not discard all the other pages.
          source = "failed";
          worker?.terminate();
          worker = null;
        } finally { page?.cleanup(); }
        if (content) readable++;
        if (source === "ocr") ocr++;
        body += (number > 1 ? "\n\n" : "") + "--- Page " + number + " ---\n";
        if (source === "ocr") body += "[English OCR · verify exact wording]\n";
        pages.push({ start: body.length, end: body.length + content.length, source });
        body += content || (source === "empty" ? "[No text detected]" : "[Text unavailable]");
        if (body.length > maxChars) throw new PdfTextLimit(body.length);
      }
    } finally {
      worker?.terminate();
      release?.();
      await doc.loadingTask.destroy();
    }
    return pdfForFile(file, { text: body, kiPdf: { pages, readable, ocr, offset: 0 } });
  };
}

// A renamed copy shares page text and offsets but owns its citation and source
// file. Removing one copy must leave the other's visual preview usable.
export function pdfForFile(file, { text, kiPdf: { pages, readable, ocr, offset } }) {
  const total = pages.length;
  const header = "Text on " + readable + " of " + total + " pages. Cite [" + file.name + ", p. N] using the page markers." +
    (readable < total ? " Missing pages have no readable text." : "") + "\n\n";
  const kiPdf = { pages, readable, ocr, offset: header.length };
  sources.set(kiPdf, file);
  return { text: header + text.slice(offset), kiPdf };
}

export function pageText(item, index) {
  const { pages, offset } = item.kiPdf, page = pages[index];
  return item.text.slice(offset + page.start, offset + page.end);
}
