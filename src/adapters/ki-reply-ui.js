// The local 1,200-row JSON fixture created 20,404 spans and a peak 259 ms
// task. Budget roughly one 50 ms long task at that density. Punctuation and
// line breaks predict markup cost without first generating all those tokens.
function kiDenseCode(text) {
  const budget = Math.floor(20404 * 50 / 259);
  if (text.length <= budget) return false;
  const markers = /[\n\r]|[^\s\p{L}\p{N}_]/gu;
  let count = 0;
  while (markers.test(text)) if (++count > budget) return true;
  return false;
}

function KiOverflow({ code, children, lang }) {
  const ref = (0, _.useRef)(null);
  const [overflow, setOverflow] = (0, _.useState)(false);
  (0, _.useLayoutEffect)(() => {
    const el = ref.current;
    const check = () => setOverflow(el.scrollWidth > el.clientWidth);
    const observer = new ResizeObserver(check);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    check();
    return () => observer.disconnect();
  }, [children]);
  const zh = lang === "zh-CN";
  return (0, A.jsx)(code ? "pre" : "div", {
    ref, className: code ? "wb-rt-pre" : "wb-rt-tablewrap",
    ...(overflow && { tabIndex: 0, role: "group", "aria-label": code
      ? (zh ? "代码，可横向滚动" : "Code, scrolls sideways")
      : (zh ? "表格，可横向滚动" : "Table, scrolls sideways") }),
    children,
  });
}

function KiCodeBlock({ children }) {
  const lang = m(), zh = lang === "zh-CN";
  const { className, children: source } = children?.props || {};
  const [highlight, setHighlight] = (0, _.useState)(false);
  const dense = (0, _.useMemo)(() =>
    typeof source === "string" && syntaxLanguage(/language-(\S+)/.exec(className)?.[1]) && kiDenseCode(source), [className, source]);
  const block = (0, A.jsxs)("div", { className: "wb-rt-codewrap", children: [
    (0, A.jsx)(KiOverflow, { code: true, lang, children: dense && !highlight
      ? (0, A.jsx)("code", { children: source.replace(/\n$/, "") }) : children }),
    (0, A.jsx)(KiReplyCopy, { kind: "code", lang, getText: button => button.parentElement.querySelector("pre").textContent }),
    dense && (0, A.jsx)("button", { type: "button", className: "ki-highlight", onClick: () => setHighlight(!highlight),
      children: highlight ? (zh ? "显示纯文本" : "Show plain text") : (zh ? "显示语法高亮" : "Show highlighting") }),
  ] });
  return typeof source === "string" && /\blanguage-mermaid(?:\s|$)/i.test(className)
    ? A.jsx(KiDiagram, { source: source.replace(/\n$/, ""), lang, children: block }) : block;
}

function KiDiagram({ source, lang, children }) {
  const streaming = _.useContext(KiReplyStreaming), zh = lang === "zh-CN";
  const frame = _.useRef(null);
  const [result, setResult] = _.useState(null);
  const [attempt, retry] = _.useReducer(n => n + 1, 0);
  const [code, showCode] = _.useState(false);
  const [fit, setFit] = _.useState(true);
  const [wide, setWide] = _.useState(false);
  _.useEffect(() => {
    if (streaming) return;
    let live = true, url;
    setResult(null);
    const dark = !!frame.current?.closest('[data-wb-theme="dark"]');
    import("../assets/diagrams/renderer.mjs").then(({ render }) => render(source, dark)).then(svg => {
      if (!live) return;
      // Use an image, never insert the diagram's SVG into the extension DOM.
      url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      setResult({ url });
    }).catch(() => { if (live) setResult({ failed: true }); });
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [source, streaming, attempt]);
  if (streaming) return children;
  const preview = result?.url && !code;
  return A.jsxs("div", { ref: frame, className: "ki-diagram", children: [
    A.jsxs("div", { className: "ki-diagram-tools", children: [
      result?.failed ? A.jsx("span", { role: "status", children: zh ? "无法预览此图。" : "This diagram couldn’t be previewed." })
        : A.jsx("span", { children: "Mermaid" }),
      result?.failed ? A.jsx("button", { type: "button", onClick: retry, children: zh ? "重试" : "Try again" })
        : result && A.jsx("button", { type: "button", onClick: () => showCode(!code),
          children: code ? (zh ? "预览" : "Preview") : (zh ? "显示源代码" : "Show source") }),
      preview && wide && A.jsx("button", { type: "button", onClick: () => setFit(!fit),
        children: fit ? (zh ? "原始大小" : "Actual size") : (zh ? "适应宽度" : "Fit to width") }),
      preview && A.jsx(KiReplyCopy, { kind: "code", lang, getText: () => source }),
    ] }),
    preview ? A.jsx("div", { className: fit ? "ki-diagram-view" : "ki-diagram-view actual", tabIndex: fit ? undefined : 0,
      children: A.jsx("img", { src: result.url, alt: zh ? "Mermaid 图，可查看源代码" : "Mermaid diagram. Show source for text.",
        onLoad: ({currentTarget: image}) => setWide(image.naturalWidth > image.parentElement.clientWidth),
        onError: () => setResult({ failed: true }) }) }) : children,
  ] });
}

// Only the explicit user-facing cutoff warning belongs with the reply. Other
// notices can contain unrelated diagnostics and must stay out of the export.
function kiTruncationNotice(item) {
  if (item.finishReason) return item.kind === "notice" && item.finishReason === "max_tokens";
  return item.kind === "notice" && item.level === "warn" &&
    (item.text === f("en", "run.truncatedLength") || item.text === f("zh-CN", "run.truncatedLength"));
}
function kiCutOffReplies(items) {
  const ids = new Set();
  let answer;
  for (const item of items) {
    if (item.kind === "user") answer = undefined;
    if (item.kind === "assistant" && item.text.trim()) {
      answer = item.id;
      if (item.finishReason === "max_tokens") ids.add(answer);
    }
    // Older saved timelines only have a localized warning.
    if (answer && !item.finishReason && kiTruncationNotice(item)) ids.add(answer);
  }
  return ids;
}

function KiReplyCopy({ kind, lang, getText, count, onToast }) {
  const [result, setResult] = (0, _.useState)(null);
  const [busy, setBusy] = (0, _.useState)(false);
  const dialog = (0, _.useRef)(null);
  const copy = async event => {
    if (busy) return;
    if (kind === "turns" && !count) return onToast("error", f(lang, "turnSelect.empty"));
    const text = getText(event.currentTarget);
    setBusy(true);
    setResult(null);
    try {
      if (kind === "turns") {
        await navigator.clipboard.write([new ClipboardItem({
          "text/plain": new Blob([text], { type: "text/plain" }),
          "text/html": new Blob([RF(text)], { type: "text/html" }),
        })]);
        onToast("success", f(lang, "turnSelect.copied", { count }));
      } else {
        await navigator.clipboard.writeText(text);
        setResult({ copied: true });
      }
    } catch {
      setResult({ text });
      onToast?.("error", f(lang, "turnSelect.copyFailed"));
    } finally { setBusy(false); }
  };
  const copied = result?.copied;
  (0, _.useEffect)(() => {
    if (!copied) return;
    // Match the existing panel's 1.2 s confirmation display.
    const timer = setTimeout(() => setResult(null), 1200);
    return () => clearTimeout(timer);
  }, [result]);
  const turns = kind === "turns", code = kind === "code", zh = lang === "zh-CN";
  const label = f(lang, code ? "code.copyAria" : turns ? "turnSelect.copy" : "msg.copyAria");
  const select = zh ? "选择文本" : "Select text";
  return (0, A.jsxs)(A.Fragment, { children: [
    (0, A.jsxs)("button", {
      type: "button", disabled: busy, onClick: copy, "aria-label": label,
      className: code ? "wb-rt-copy" : turns ? "wb-turn-bar-action" : copied ? "wb-mini-action on" : "wb-mini-action",
      children: [
        !code && (0, A.jsx)(copied ? Ae : Ve, { className: turns ? undefined : "h-3 w-3", "aria-hidden": true }),
        turns ? label : f(lang, copied ? "common.copied" : "common.copy"),
      ],
    }),
    result && !copied && (0, A.jsxs)("div", { className: "ki-copy-issue", children: [
      !turns && (0, A.jsx)("span", { role: "alert", children: f(lang, "turnSelect.copyFailed") }),
      (0, A.jsx)("button", { type: "button", children: select, onClick: () => {
        dialog.current.showModal();
        const area = dialog.current.querySelector("textarea");
        area.focus(); area.select();
      } }),
      (0, A.jsxs)("dialog", { ref: dialog, "aria-label": select,
        // Escape dismisses the manual copy dialog without also exiting turn selection.
        onKeyDown: event => { if (event.key === "Escape") event.stopPropagation(); }, children: [
        (0, A.jsx)("textarea", { "aria-label": label, dir: "auto", readOnly: true, value: result.text }),
        (0, A.jsx)("button", { type: "button", children: f(lang, "common.close"), onClick: () => dialog.current.close() }),
      ] }),
    ] }),
  ] });
}

function kiRequestMarkdown(text, filename, toast, lang) {
  let url;
  try {
    const link = document.createElement("a");
    url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    link.href = url;
    link.download = filename;
    link.click();
    toast("info", lang === "zh-CN" ? "已请求下载 Markdown 文件" : "Markdown download requested");
  } catch {
    toast("error", lang === "zh-CN" ? "无法请求下载。请重试。" : "Couldn’t request the download. Try again.");
  } finally {
    // Keep the panel's existing object URL grace period for browser handoff.
    if (url) setTimeout(() => URL.revokeObjectURL(url), 40000);
  }
}
