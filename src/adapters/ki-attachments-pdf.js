// Adapt the host's existing text ceiling and localized errors at the boundary.
const kiReadPdf = kiPdfReader.createPdfReader();
async function kiExtractPdf(file, read) {
  try {
    return await kiReadPdf(file, { ...read, maxChars: cF });
  } catch (error) {
    if (error?.name === "PasswordException") throw new _F(file.name);
    if (error instanceof kiPdfReader.PdfTextLimit) throw new yF(file.name, error.length, cF, "chars", true);
    throw error;
  }
}

function kiPdfProgress({ page, total, ocr }, lang) {
  return (ocr ? "OCR " : lang === "zh-CN" ? "读取 " : "Reading ") + page + "/" + total;
}

function KiPdfReview({ item, lang, onPageImage, nativePdf }) {
  const [open, setOpen] = _.useState(false), zh = lang === "zh-CN";
  const { pages, readable, ocr } = item.kiPdf, partial = readable < pages.length;
  const summary = readable + "/" + pages.length + (zh ? " 页有文字" : " pages read");
  const label = partial ? (zh ? "部分 " : "Partial ") + readable + "/" + pages.length : ocr ? "OCR " + readable + "/" + pages.length : summary;
  return A.jsxs(A.Fragment, { children: [
    A.jsx("button", { type: "button", className: nativePdf ? "ki-pdf-review ki-media-source" : "ki-pdf-review", "data-partial": partial,
      "aria-label": (zh ? "预览 " : "Review ") + item.fileName + " · " + summary,
      onClick: () => setOpen(true), children: (zh ? "预览" : "Review") + (nativePdf ? (zh ? " · PDF 原件" : " · Original PDF") : readable ? " · " + label : "") }),
    open && A.jsx(KiPdfDialog, { item, zh, onPageImage, nativePdf, summary, dismiss: () => setOpen(false) }),
  ] });
}

function KiPdfDialog({ item, zh, summary, dismiss, onPageImage, nativePdf }) {
  const dialog = _.useRef(null), { pages, readable, ocr } = item.kiPdf;
  const [index, select] = _.useState(() => Math.max(0, pages.findIndex(p => p.end === p.start)));
  const [preview, setPreview] = _.useState(null), file = kiPdfReader.sourceFile(item.kiPdf);
  const number = index + 1, total = pages.length, page = pages[index];
  const image = preview?.index === index ? preview : null;
  const label = item.fileName + ", p. " + number;
  _.useEffect(() => { dialog.current.showModal(); }, []);
  _.useEffect(() => {
    if (!file) return;
    let stale = false, url, doc;
    (async () => {
      try {
        doc = await kiPdfReader.openPdf(file);
        if (stale) return;
        const blob = await kiPdfReader.rasterPage(await doc.getPage(number), label);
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
  const text = kiPdfReader.pageText(item, index);
  const note = nativePdf ? (zh ? "发送消息时将附上 PDF 原件。" : "Your message will include the original PDF.")
    : onPageImage === false ? (zh ? "当前模型只能接收提取的文本。" : "This model can read the extracted text only.")
    : !file ? (zh ? "请重新添加 PDF 以附加页面图片。" : "Reattach the PDF to include a page image.")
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
