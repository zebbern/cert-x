// Quoted text and scroll positions stay inside the panel. Only explicit Save
// actions persist a title and ordinary article URL. No page content is fetched.
function kiArticleUrl(raw) {
  const url = kiReadingUrl(raw);
  if (url) url.hash = url.hash.split(":~:")[0];
  return url;
}

// A model may transcribe a supplied HTTPS citation as HTTP. Resolve only
// that exact difference against this turn's own text or selected excerpts.
// Keep the provider transcript intact and use the same links in the packet.
function kiReadingTimeline(rows) {
  let prompt, links;
  return rows.map(row => {
    if (row.kind === "user") { prompt = row; links = null; return row; }
    if (row.kind !== "tool") return row;
    const field = row.name === "show_sources" ? "sources" : row.name === "compare_passages" ? "passages"
      : row.name === "reading_outline" ? "sections" : null;
    if (!field || !Array.isArray(row.args?.[field])) return row;
    const shared = field === "sections" && typeof row.args.url === "string" ? row.args.url : null;
    let corrected = false, inherited = false;
    const entries = row.args[field].map(source => {
      if (shared && source && source.url === undefined) {
        source = { ...source, url: shared };
        inherited = true;
      }
      const url = source?.url;
      if (!prompt || typeof url !== "string" || !url.startsWith("http://")) return source;
      if (!links) {
        const typed = (prompt.text || "").match(/https?:\/\/[^\s<>"'()\[\]]+/g) || [];
        links = new Set(typed.flatMap(s => [s, s.replace(/[.,;:!?]+$/, "")]));
        for (const file of prompt.attachments || []) if (file.kind === "selection") links.add(file.source?.url);
      }
      const supplied = "https" + url.slice(4);
      if (links.has(url) || !links.has(supplied)) return source;
      corrected = true;
      return { ...source, url: supplied };
    });
    return corrected || inherited ? { ...row, args: { ...row.args, [field]: entries }, keptHttps: corrected } : row;
  });
}

function kiPassageHref(source) {
  const url = kiArticleUrl(source.url);
  if (!url || !source.quote?.trim()) return null;
  // Text fragments use comma and hyphen as separators. Keep them literal
  // inside the passage by percent-encoding both, including leading hyphens.
  const quote = source.quote.trim().replace(/\s+/gu, " ");
  const encoded = encodeURIComponent(quote.toWellFormed()).replaceAll("-", "%2D");
  url.hash += ":~:text=" + encoded;
  return url.href;
}

function kiPassageMatch(source, selections = []) {
  const url = kiArticleUrl(source.url);
  if (!url || !source.quote?.trim()) return false;
  return selections.some(item => (item.quote ?? item.text) === source.quote &&
    kiArticleUrl(item.url ?? item.source?.url)?.href === url.href);
}

function kiQuotedSource(source) {
  const url = kiArticleUrl(source.url);
  return [source.quote, [source.title, url?.href].filter(Boolean).join(" · ")].filter(Boolean).join("\n");
}

const kiReadingSetKey = "ki_reading_sets";
async function kiSaveReadingLink(setName, source, remove = false) {
  const url = kiArticleUrl(source.url), name = setName.trim();
  if (!url || !name) throw Error("Missing article or set");
  return navigator.locks.request(kiReadingSetKey, async () => {
    const sets = (await chrome.storage.local.get(kiReadingSetKey))[kiReadingSetKey] || [];
    let set = sets.find(item => item.name === name);
    if (!set && !remove) { set = { name, links: [] }; sets.push(set); }
    if (!set) return;
    const index = set.links.findIndex(link => link.url === url.href);
    if (remove) {
      if (index >= 0) set.links.splice(index, 1);
    } else {
      const value = { title: source.title || url.host, url: url.href };
      if (index === -1) set.links.push(value);
      else set.links[index] = value;
    }
    await chrome.storage.local.set({ [kiReadingSetKey]: sets.filter(item => item.links.length) });
  });
}

// A temporary return point belongs to this view only. Never guess at another
// row if the old row disappeared while the user was away.
let kiReadingSpot = { link: null, picks: [] };
const kiReadingWatchers = new Set();
function kiRememberReading(fields) {
  kiReadingSpot = { ...kiReadingSpot, ...fields };
  for (const update of kiReadingWatchers) update(kiReadingSpot);
}
function kiUseReadingSpot() {
  const [spot, update] = _.useState(kiReadingSpot);
  _.useEffect(() => {
    kiReadingWatchers.add(update);
    update(kiReadingSpot);
    return () => kiReadingWatchers.delete(update);
  }, []);
  return spot;
}
function kiReadingBookmark(target) {
  const offset = target.getBoundingClientRect().top;
  const card = target.closest("[data-reading-id]")?.dataset.readingId;
  const action = target.dataset.readingAction, href = target.href || target.dataset.readingHref;
  kiRememberReading({ link: { target: new WeakRef(target), offset, card, action, href } });
}
function kiReadingTarget(link) {
  const target = link.target.deref();
  const matches = node => node.dataset.readingAction === link.action &&
    (node.href || node.dataset.readingHref) === link.href && node.getClientRects().length;
  if (target?.isConnected && matches(target)) return target;
  if (!link.card || !link.action || !link.href) return null;
  const candidates = [...document.querySelectorAll("[data-reading-id] [data-reading-action]")].filter(node =>
    node.closest("[data-reading-id]").dataset.readingId === link.card && matches(node));
  return candidates.length === 1 ? candidates[0] : null;
}

function KiPassageLink({ source, lang }) {
  const url = kiArticleUrl(source.url);
  const name = A.jsx("bdi", { children: source.title || url?.host || (lang === "zh-CN" ? "选文" : "Passage") });
  if (!url) return A.jsxs("span", { className: "ki-passage-link", children: [
    name, source.url && A.jsx("span", { className: "ki-reading-host", children: lang === "zh-CN" ? "链接不可用" : "Link unavailable" }),
  ] });
  let path = url.pathname === "/" ? "" : url.pathname;
  try { path = decodeURI(path); } catch {}
  return A.jsxs("a", { className: "ki-passage-link", href: url.href, target: "_blank", rel: "noopener noreferrer",
    title: url.href, "data-reading-action": "source", onClick: event => kiReadingBookmark(event.currentTarget), children: [
      name, A.jsx("bdi", { dir: "ltr", className: "ki-reading-host", children: url.host }),
      path && A.jsx("bdi", { dir: "ltr", className: "ki-reading-path", children: path }),
    ] });
}

function kiReadingMatches(text, quote) {
  const starts = [];
  if (!quote) return starts;
  for (let i = text.indexOf(quote); i >= 0; i = text.indexOf(quote, i + quote.length)) starts.push(i);
  return starts;
}

function KiCitationPreview({ source, lang, find, close, copy, selections }) {
  const zh = lang === "zh-CN", quote = source.quote;
  const [text, edit] = _.useState(""), [index, choose] = _.useState(0);
  const url = kiArticleUrl(source.url);
  const supplied = url && selections.find(item => {
    const value = item.quote ?? item.text;
    return typeof value === "string" && value.length > quote.length && value.includes(quote) &&
      kiArticleUrl(item.url ?? item.source?.url)?.href === url.href;
  });
  const matches = _.useMemo(() => kiReadingMatches(text, quote), [text, quote]);
  const start = matches[index];
  const marker = _.useRef(null);
  _.useLayoutEffect(() => {
    const el = marker.current;
    if (el) el.parentElement.scrollTop = el.offsetTop - el.parentElement.clientHeight / 2;
  }, [start, text]);
  function setText(value) { edit(value); choose(0); }
  const action = (name, click, disabled = false) => A.jsx("button", { type:"button", disabled, onClick:click, children:name });
  return A.jsxs("div", { className:"ki-citation-preview", onKeyDown: event => {
    event.stopPropagation();
    if (event.key === "Escape") close();
  }, children:[
    A.jsx("pre", { dir:"auto", tabIndex:0, children:kiQuotedSource(source) }),
    find && A.jsxs(A.Fragment, { children:[
      A.jsx("p", { children: zh ? "粘贴原文，仅在这里查找。网页中可使用 Ctrl+F 或 ⌘F。" : "Paste source text to search here. On the article, use Ctrl+F or ⌘F." }),
      supplied && action(zh ? "使用所选文本" : "Use selected text", () => setText(supplied.quote ?? supplied.text)),
      A.jsx("textarea", { autoFocus:true, rows:3, value:text, spellCheck:false, "aria-label":zh?"原文":"Source text",
        onChange:event => setText(event.target.value) }),
      text && (start == null ? A.jsx("div", {role:"status", children:zh?"未找到完全一致的引文。":"No exact match in this text."})
        : A.jsxs(A.Fragment, { children:[
          A.jsxs("div", {className:"ki-passage-actions",children:[
            action(zh?"上一个匹配":"Previous match",()=>choose(index-1),index===0),
            A.jsx("span",{role:"status",children:zh?(index+1)+" / "+matches.length:(index+1)+" of "+matches.length}),
            action(zh?"下一个匹配":"Next match",()=>choose(index+1),index===matches.length-1),
          ]}),
          A.jsxs("pre",{dir:"auto",tabIndex:0,children:[
            text.slice(0,start),A.jsx("mark",{ref:marker,children:quote}),text.slice(start+quote.length),
          ]}),
        ]})),
    ]}),
    A.jsxs("div",{className:"ki-passage-actions",children:[
      action(zh?"复制":"Copy",copy),action(zh?"关闭预览":"Close preview",close),
    ]}),
  ]});
}

function KiPassageActions({ source, lang, selectedByUser = false, match = false, comparing = false, selections = [] }) {
  const zh = lang === "zh-CN", url = kiArticleUrl(source.url), href = kiPassageHref(source);
  const [status, report] = _.useState(""), [issue, setIssue] = _.useState("");
  const [names, show] = _.useState(null), [name, edit] = _.useState("");
  const [preview, setPreview] = _.useState(null);
  const id = _.useId();
  const { picks } = kiUseReadingSpot();
  const picked = picks.find(p => p.source.quote === source.quote &&
    (p.source.url || p.source.title) === (source.url || source.title));
  const line = kiQuotedSource(source);
  const button = (children, onClick, props) => A.jsx("button", { type: "button", children, onClick, ...props });
  async function run(action) {
    report(""); setIssue("");
    try { await action(); }
    catch (error) {
      setIssue(error.message === "panel-unavailable"
        ? (zh ? "请在原侧边栏打开此对话或复制引文及出处。" : "Open this chat in the original panel or use Copy with source.")
        : (zh ? "操作失败，请重试。" : "Couldn’t finish. Try again."));
    }
  }
  function prepareSave() {
    return run(async () => {
      const sets = (await chrome.storage.local.get(kiReadingSetKey))[kiReadingSetKey] || [];
      show(sets.map(s => s.name));
      edit(sets[0]?.name || (zh ? "稍后阅读" : "Reading list"));
    });
  }
  const origin = selectedByUser ? (zh ? "你选择的原文" : "Selected by you")
    : match ? (zh ? "与所选原文完全一致，观点仍需核实" : "Exact match to your selection · Claim unverified")
    : source.quote ? (zh ? "模型提供的引文，尚未核实" : "Model-supplied quotation · Unverified")
    : (zh ? "模型概述，非原文" : "Model summary · No quotation");
  return A.jsxs("div", { className: "ki-passage-tools", children: [
    A.jsx("span", { className: "ki-reading-note", children: origin }),
    A.jsxs("div", { className: "ki-passage-actions", children: [
      href && A.jsx("a", { href, target: "_blank", rel: "noopener noreferrer", "data-reading-action":"find",
        onClick: event => {
          kiReadingBookmark(event.currentTarget);
          report(zh ? "若未高亮，请打开原文并用 Ctrl+F 或 ⌘F 查找。" : "No highlight? Open the article and use Ctrl+F or ⌘F to find the quoted words.");
        }, children: zh ? "定位原文" : "Find passage" }),
      source.quote && button(zh ? "复制引文及出处" : "Copy with source", () => setPreview("copy"), { "aria-expanded":preview==="copy" }),
      source.quote && button(zh ? "在文本中查找" : "Find in text", () => setPreview("find"), { "aria-expanded":preview==="find" }),
      source.quote && button(zh ? "插入草稿" : "Insert into draft", () => run(async () => {
        await kiInsertReadingText(line);
        report(zh ? "已插入草稿" : "Inserted into draft");
      })),
      source.quote && !comparing && button(zh ? "比较" : "Compare", () => {
        if (picked) return kiRememberReading({ picks: picks.filter(p => p !== picked) });
        if (picks.length >= 2) return report(zh ? "请先取消一个选段。" : "Clear a passage before choosing another.");
        kiRememberReading({ picks: [...picks, { source, selectedByUser, match }] });
      }, { "aria-pressed": !!picked }),
      url && button(zh ? "并排阅读" : "Open beside", event => {
        kiReadingBookmark(event.currentTarget);
        window.open(href || url.href, "_blank", "popup,noopener,noreferrer");
        report(zh ? "若窗口未打开，请使用文章链接。" : "If the window didn’t open, use the article link.");
      }, { "data-reading-action":"beside", "data-reading-href":href || url?.href }),
      url && !names && button(zh ? "保存链接" : "Save link", prepareSave),
    ] }),
    preview && A.jsx(KiCitationPreview,{source,lang,selections,find:preview==="find",close:()=>setPreview(null),
      copy:()=>run(async()=>{
        await navigator.clipboard.writeText(line);
        setPreview(null);
        report(zh?"已复制":"Copied");
      })}),
    names && A.jsxs("form", { className: "ki-passage-save", onSubmit: event => {
      event.stopPropagation(); event.preventDefault();
      void run(async () => {
        await kiSaveReadingLink(name, source);
        show(null);
        report((zh ? "链接已保存至 " : "Link saved to ") + name.trim());
      });
    }, onKeyDown: event => event.stopPropagation(), children: [
      A.jsx("input", { type: "text", list: id, value: name, autoFocus: true, onFocus: event => event.target.select(),
        "aria-label": zh ? "阅读集名称" : "Reading set name", onChange: event => edit(event.target.value) }),
      A.jsx("datalist", { id, children: names.map(t => A.jsx("option", { value: t }, t)) }),
      button(zh ? "取消" : "Cancel", () => show(null)),
      A.jsx("button", { type: "submit", disabled: !name.trim(), children: zh ? "保存" : "Save" }),
    ] }),
    issue && A.jsx("span", { role: "alert", children: issue }),
    status && A.jsx("span", { role: "status", children: status }),
  ] });
}

function KiPassageCompare({ data, lang, selections = [], picks }) {
  const passages = picks || data.passages.map(source => ({ source, match: kiPassageMatch(source, selections) }));
  const [positions, choose] = _.useState([0, 1]);
  const indices = positions.every(i => i < passages.length) ? positions : [0, 1];
  const pair = indices.map(i => passages[i]);
  const [first, second] = pair;
  const differences = _.useMemo(() => kiWritingWords(first.source.quote, second.source.quote),
    [first.source.quote, second.source.quote]);
  return A.jsxs("div", { className: "ki-passage-compare", children: [
    passages.length > 2 && A.jsx("div", { className: "ki-passage-pair", children:
      indices.map((value, side) => A.jsx("select", {
        "aria-label": (lang === "zh-CN" ? "选段 " : "Passage ") + (side + 1), value,
        onChange: event => choose(indices.map((index, i) => i === side ? Number(event.target.value) : index)),
        children: passages.map(({ source }, i) => A.jsx("option", {
          value: i, disabled: i === indices[1 - side], children: (i + 1) + " · " + source.title,
        }, i)),
      }, side)) }),
    A.jsx("div", { className: "ki-passage-pair", children: pair.map(({ source, match, selectedByUser }, i) =>
      A.jsxs("section", { children: [
        A.jsx(KiPassageLink, { source, lang }),
        A.jsx("blockquote", { className: "ki-passage-quote", dir: "auto", children:
          (i ? differences.after : differences.before).map((part, j) => part.changed
            ? A.jsx("mark", { children: part.text }, j) : part.text) }),
        source.note && A.jsx("p", { dir: "auto", children: source.note }),
        A.jsx(KiPassageActions, { source, lang, match, selectedByUser, comparing: true, selections }),
      ] }, indices[i])) }),
    first.source.quote === second.source.quote && A.jsx("p", { className: "ki-reading-note",
      children: lang === "zh-CN" ? "两段引文用词相同，出处分别保留。" : "Identical wording. Both references are shown." }),
  ] });
}

function KiReadingOutline({ data, lang, selections = [] }) {
  return A.jsx("ol", { className: "ki-reading-outline", children: data.sections.map((section, i) =>
    A.jsxs("li", { children: [
      A.jsx("h4", { dir: "auto", children: section.title }),
      A.jsx("p", { dir: "auto", children: section.summary }),
      section.quote && A.jsxs("details", { children: [
        A.jsx("summary", { children: lang === "zh-CN" ? "查看引文" : "Show passage" }),
        A.jsx("blockquote", { className: "ki-passage-quote", dir: "auto", children: section.quote }),
      ] }),
      section.url && A.jsx(KiPassageLink, { source: { ...section, title: lang === "zh-CN" ? "打开原文" : "Open article" }, lang }),
      (section.url || section.quote) && A.jsx(KiPassageActions, { source: section, lang, selections, match: kiPassageMatch(section, selections) }),
    ] }, i)) });
}

function KiReadingReturn({ lang }) {
  const zh = lang === "zh-CN", { link, picks } = kiUseReadingSpot();
  const dialog = _.useRef(null);
  const [warning, warn] = _.useState(false);
  if (!link && !picks.length && !warning) return null;
  function back() {
    const target = kiReadingTarget(link);
    if (target) {
      const scroller = target.closest(".wb-scroll, .wb-history-body");
      if (scroller) scroller.scrollTop += (target.getBoundingClientRect().top - link.offset) / (scroller.currentCSSZoom || 1);
      else target.scrollIntoView({ block: "center" });
      target.focus({ preventScroll: true });
      warn(false);
    } else { warn(true); return; }
    kiRememberReading({ link: null });
  }
  return A.jsxs("div", { className: "ki-reading-return", children: [
    link && A.jsx("button", { type: "button", onClick: back, children: zh ? "返回引文" : "Back to passage" }),
    warning && A.jsx("span", { role: "status", children: zh ? "请打开原对话和引文，再返回。" : "Reopen the original chat and expand the source, then try again." }),
    !!picks.length && A.jsx("span", { role: "status", children: zh ? "已选 " + picks.length + "/2" : picks.length + " of 2 passages" }),
    picks.length === 2 && A.jsx("button", { type: "button", onClick: () => dialog.current.showModal(),
      children: zh ? "比较选段" : "Compare passages" }),
    A.jsx("button", { type: "button", onClick: () => { kiRememberReading({ link: null, picks: [] }); warn(false); },
      children: zh ? "清除" : "Clear" }),
    picks.length === 2 && A.jsxs("dialog", { ref: dialog, className: "ki-passage-review",
      "aria-label": zh ? "比较选段" : "Compare passages", onKeyDown: event => event.stopPropagation(), children: [
        A.jsx("button", { type: "button", onClick: () => dialog.current.close(), children: zh ? "关闭" : "Close" }),
        A.jsx(KiPassageCompare, { lang, picks }),
      ] }),
  ] });
}

function KiReadingSets({ lang }) {
  const zh = lang === "zh-CN";
  const [sets, update] = _.useState([]), [issue, error] = _.useState(false), [opened, setOpened] = _.useState("");
  _.useEffect(() => {
    let live = true, changed = false;
    function receive(changes, area) {
      if (area !== "local" || !Object.hasOwn(changes, kiReadingSetKey)) return;
      changed = true;
      update(changes[kiReadingSetKey].newValue || []);
    }
    chrome.storage.onChanged.addListener(receive);
    chrome.storage.local.get(kiReadingSetKey).then(record => {
      if (live && !changed) update(record[kiReadingSetKey] || []);
    }).catch(() => { if (live) error(true); });
    return () => { live = false; chrome.storage.onChanged.removeListener(receive); };
  }, []);
  if (!sets.length && !issue) return null;
  return A.jsxs("div", { className: "ki-reading-sets", children: [
    issue && A.jsx("p", { role: "alert", children: zh ? "无法读取或更新阅读集" : "Couldn’t read or update reading sets." }),
    sets.map(set => A.jsxs("details", { children: [
      A.jsx("summary", { children: set.name + " · " + set.links.length }),
      set.links.length > 1 && A.jsx("button", { type: "button", onClick: () => {
        for (const article of set.links) {
          const url = kiArticleUrl(article.url);
          if (url) window.open(url.href, "_blank", "noopener,noreferrer");
        }
        setOpened(set.name);
      }, children: zh ? "打开全部文章" : "Open all articles" }),
      opened === set.name && A.jsx("p", { role: "status", children: zh ? "若浏览器阻止多个窗口，请逐个打开文章。"
        : "If your browser blocked extra tabs, use the individual links." }),
      set.links.map(source => A.jsxs("div", { className: "ki-reading-bookmark", children: [
        A.jsx(KiPassageLink, { source, lang }),
        A.jsx("button", { type: "button", onClick: () => kiSaveReadingLink(set.name, source, true).catch(() => error(true)),
          children: zh ? "移除" : "Remove" }),
      ] }, source.url)),
    ] }, set.name)),
  ] });
}
