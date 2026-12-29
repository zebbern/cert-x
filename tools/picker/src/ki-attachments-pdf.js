// The original File lives only as long as the active tray item. Drafts persist
// page offsets into the existing extracted text, never another PDF or bitmap.
const kiPdfSources = new WeakMap();

// A square OCR raster can take 38 MiB (3136² RGBA). Allow six such buffers
// for rendering, encoding and the WASM reader. Add workers only when a sixteenth
// of reported RAM and half the CPU threads can fit them, leaving room for Chrome.
// Without device hints use one worker. Ordinary text never waits on this queue.
const kiPdfImageEdge = 1568;
const kiPdfRasterMiB = (kiPdfImageEdge * 2) ** 2 * 4 / (1024 ** 2);
const kiPdfOcrLimit = Math.max(1, Math.floor(Math.min(
  (globalThis.navigator?.deviceMemory || 0) * 1024 / 16 / (6 * kiPdfRasterMiB),
  (globalThis.navigator?.hardwareConcurrency || 0) / 2
)));
const kiPdfOcrWaiters = [];
let kiPdfOcrActive = 0;

async function kiAcquirePdfOcr() {
  if (kiPdfOcrActive < kiPdfOcrLimit) kiPdfOcrActive++;
  else await new Promise(resolve => kiPdfOcrWaiters.push(resolve));
  return () => {
    if (kiPdfOcrWaiters.length) kiPdfOcrWaiters.shift()();
    else kiPdfOcrActive--;
  };
}

async function kiOpenPdf(file) {
  const pdf = await import("./pdf-D28fd1ry.js");
  pdf.GlobalWorkerOptions.workerSrc = "/assets/pdf.worker.min-CrMmvqMo.mjs";
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, useWasm: false });
  try { return await task.promise; }
  catch (error) {
    await task.destroy();
    throw error?.name === "PasswordException" ? new _F(file.name) : error;
  }
}

async function kiPdfRaster(page, label) {
  const { width, height } = page.getViewport({ scale: 1 });
  // Match the image composer's 1568px long edge. OCR uses twice that sampling
  // for small print (~270 dpi on A4), processing only one page at a time.
  const edge = kiPdfImageEdge, footer = label ? 42 : 0;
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

function kiPdfOcr(worker, bytes) {
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => data.failed ? reject(Error("OCR unavailable")) : resolve(data.text);
    worker.onerror = reject;
    worker.postMessage(bytes, [bytes]);
  });
}

async function kiExtractPdf(file, { cancelled = () => false, progress = () => {} } = {}) {
  const doc = await kiOpenPdf(file), total = doc.numPages, pages = [];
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
          release ??= await kiAcquirePdfOcr();
          if (cancelled()) throw Error("Attachment removed");
          progress({ page: number, total, ocr: true });
          const image = await kiPdfRaster(page);
          const bytes = await image.arrayBuffer();
          if (cancelled()) throw Error("Attachment removed");
          worker ??= new Worker(chrome.runtime.getURL("assets/pdf-ocr/worker.js"));
          content = await kiPdfOcr(worker, bytes);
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
      if (body.length > cF) throw new yF(file.name, body.length, cF, "chars", true);
    }
  } finally {
    worker?.terminate();
    release?.();
    await doc.loadingTask.destroy();
  }
  return kiPdfForFile(file, { text: body, kiPdf: { pages, readable, ocr, offset: 0 } });
}

// A renamed copy shares page text and offsets but owns its citation and source
// file. Removing one copy must leave the other's visual preview usable.
function kiPdfForFile(file, { text, kiPdf: { pages, readable, ocr, offset } }) {
  const total = pages.length;
  const header = "Text on " + readable + " of " + total + " pages. Cite [" + file.name + ", p. N] using the page markers." +
    (readable < total ? " Missing pages have no readable text." : "") + "\n\n";
  const kiPdf = { pages, readable, ocr, offset: header.length };
  kiPdfSources.set(kiPdf, file);
  return { text: header + text.slice(offset), kiPdf };
}

function kiPdfPageText(item, index) {
  const { pages, offset } = item.kiPdf, page = pages[index];
  return item.text.slice(offset + page.start, offset + page.end);
}

function kiPdfProgress({ page, total, ocr }, lang) {
  return (ocr ? "OCR " : lang === "zh-CN" ? "读取 " : "Reading ") + page + "/" + total;
}

function KiPdfReview({ item, lang, onPageImage }) {
  const [open, setOpen] = _.useState(false), zh = lang === "zh-CN";
  const { pages, readable, ocr } = item.kiPdf, partial = readable < pages.length;
  const summary = readable + "/" + pages.length + (zh ? " 页有文字" : " pages read");
  const label = partial ? (zh ? "部分 " : "Partial ") + readable + "/" + pages.length : ocr ? "OCR " + readable + "/" + pages.length : summary;
  return A.jsxs(A.Fragment, { children: [
    A.jsx("button", { type: "button", className: "ki-pdf-review", "data-partial": partial,
      "aria-label": (zh ? "预览 " : "Review ") + item.fileName + " · " + summary,
      onClick: () => setOpen(true), children: (zh ? "预览" : "Review") + (readable ? " · " + label : "") }),
    open && A.jsx(KiPdfDialog, { item, zh, onPageImage, summary, dismiss: () => setOpen(false) }),
  ] });
}

function KiPdfDialog({ item, zh, summary, dismiss, onPageImage }) {
  const dialog = _.useRef(null), { pages, readable, ocr } = item.kiPdf;
  const [index, select] = _.useState(() => Math.max(0, pages.findIndex(p => p.end === p.start)));
  const [preview, setPreview] = _.useState(null), file = kiPdfSources.get(item.kiPdf);
  const number = index + 1, total = pages.length, page = pages[index];
  const image = preview?.index === index ? preview : null;
  const label = item.fileName + ", p. " + number;
  _.useEffect(() => { dialog.current.showModal(); }, []);
  _.useEffect(() => {
    if (!file) return;
    let stale = false, url, doc;
    (async () => {
      try {
        doc = await kiOpenPdf(file);
        if (stale) return;
        const blob = await kiPdfRaster(await doc.getPage(number), label);
        if (!stale) {
          url = URL.createObjectURL(blob);
          setPreview({ index, blob, url });
        }
      } catch {
        if (!stale) setPreview({ index, failed: true });
      } finally { await doc?.loadingTask.destroy(); }
    })();
    return () => { stale = true; if (url) URL.revokeObjectURL(url); };
  }, [file, index]);
  const text = kiPdfPageText(item, index);
  const note = !file ? (zh ? "请重新添加 PDF 以附加页面图片。" : "Reattach the PDF to include a page image.")
    : image?.failed ? (zh ? "无法显示此页图片。" : "Couldn’t render this page.")
    : !onPageImage ? (zh ? "请先移除一个附件。" : "Remove an attachment to make room for this page.")
    : (zh ? "仅支持图片的模型能查看附加的图表或页面。" : "For charts, attach this page if your model supports images.");
  const button = (title, click, disabled = false) => A.jsx("button", { type: "button", onClick: click, disabled, children: title });
  function attach() {
    onPageImage(new File([image.blob], item.fileName + " - p. " + number + ".png", { type: "image/png" }));
    dialog.current.close();
  }
  return A.jsxs("dialog", { ref: dialog, className: "ki-pdf-dialog", "aria-label": item.fileName, onClose: dismiss,
    onKeyDown: e => e.stopPropagation(), children: [
      A.jsxs("header", { children: [A.jsx("strong", { children: item.fileName }), button(zh ? "关闭" : "Close", () => dialog.current.close())] }),
      A.jsx("p", { role: "status", children: summary +
        (readable < total ? (zh ? " · 部分页面没有可读文字。" : " · Some pages have no readable text.") : "") +
        (ocr ? (zh ? " · 英文 OCR 可能有误。" : " · English OCR can make mistakes.") : "") }),
      A.jsxs("nav", { children: [
        button(zh ? "上一页" : "Previous", () => select(index - 1), !index),
        A.jsxs("label", { children: [
          zh ? "页码 " : "Page ",
          A.jsx("input", { type: "number", min: 1, max: total, value: number, onFocus: e => e.target.select(),
            onChange: e => { const n = e.target.valueAsNumber; if (Number.isInteger(n) && n >= 1 && n <= total) select(n - 1); } }),
          " / " + total,
        ] }),
        button(zh ? "下一页" : "Next", () => select(index + 1), number === total),
      ] }),
      A.jsxs("section", { key: index, children: [
        A.jsx("strong", { children: page.source === "ocr" ? (zh ? "英文 OCR" : "English OCR") : (zh ? "提取的文字" : "Extracted text") }),
        A.jsx("pre", { children: text || (page.source === "failed"
          ? (zh ? "无法读取此页。" : "Text unavailable for this page.")
          : (zh ? "未识别出文字。" : "No text detected.")) }),
        image?.url && A.jsx("img", { src: image.url, alt: label }),
      ] }),
      A.jsx("p", { children: note }),
      file && button(zh ? "附加此页图片" : "Attach page image", attach, !onPageImage || !image?.blob),
    ] });
}
