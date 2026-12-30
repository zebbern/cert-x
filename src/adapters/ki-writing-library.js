function KiWritingShelf({ entries, lang, onOpen }) {
  const zh = lang === "zh-CN";
  const [open, toggle] = _.useState(false), [query, search] = _.useState("");
  const [rows, load] = _.useState(null), [error, fail] = _.useState(false);
  const [retry, reload] = _.useState(0);
  _.useEffect(() => {
    if (!open) return;
    let token = 0;
    function read() {
      const request = ++token;
      fail(false);
      kiBackup("documents").then(({documents}) => { if (request === token) load(documents); })
        .catch(() => { if (request === token) fail(true); });
    }
    function changed(changes, area) {
      if (area === "local" && Object.keys(changes).some(key =>
        key.startsWith(kiWritingPrefix) || key.startsWith(kiWritingMetaPrefix))) read();
    }
    chrome.storage.onChanged.addListener(changed);
    read();
    return () => { ++token; chrome.storage.onChanged.removeListener(changed); };
  }, [open, entries, retry]);
  const matches = rows?.filter(row => [row.title, row.entry.title, row.text].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return A.jsxs("details", { className: "ki-archive ki-writing-shelf", onToggle: e => toggle(e.currentTarget.open), children: [
    A.jsx("summary", { children: (zh ? "文档" : "Documents") + " · " + entries.reduce((n,e) => n + (e.documentCount || 0),0) }),
    open && A.jsxs("div", { className:"ki-shelf-body", children: [
      A.jsx("input", {type:"search", value:query, onChange:e => search(e.target.value),
        placeholder: zh ? "搜索文档" : "Search documents", "aria-label": zh ? "搜索文档" : "Search documents"}),
      error ? A.jsx("button",{ type:"button", onClick:()=>reload(n=>n+1), children:zh ? "重新加载文档" : "Retry loading documents" })
        : !matches ? A.jsx("p", {role:"status",children:zh ? "加载中…" : "Loading…"})
        : A.jsx("p",{role:"status",children: !matches.length ? (zh ? "没有匹配的文档" : "No matching documents")
          : !query.trim() ? "" : zh ? matches.length + " 份文档" : matches.length + (matches.length === 1 ? " document" : " documents")}),
      matches?.map((row,i) => A.jsx(KiShelfEntry, { row, lang, onOpen }, row.id || row.entry.chatId + ":" + i)),
    ] }),
  ] });
}
// Read-only copies have no editor toolbar. Keep the text selectable while
// marking exactly the bookmarked lines of the current revision.
function kiArchivedText(text, marks) {
  if (!marks?.length) return text;
  const lines = text.split("\n");
  for (const line of marks) lines[line] = A.jsx("mark", { children:lines[line] }, line);
  return lines.flatMap((line,i)=>i ? ["\n",line] : [line]);
}

function KiShelfEntry({ row, lang, onOpen }) {
  const [open, toggle] = _.useState(false), zh = lang === "zh-CN";
  const {entry} = row;
  return A.jsxs("details",{className:"ki-shelf-entry",onToggle:e=>toggle(e.currentTarget.open),children:[
    A.jsxs("summary",{children:[
      row.title,
      A.jsx("small",{children:[entry.archived ? (zh ? "备份" : "Backup") : entry.title, new Date(row.updatedAt).toLocaleDateString(lang)].join(" · ")}),
    ]}),
    open && (!entry.archived
      ? A.jsx(KiWritingDocument, {id:row.id,data:{title:row.title,text:row.original},lang,shareable:false})
      : A.jsxs(A.Fragment,{children:[
        A.jsx("p",{children:zh ? "只读备份" : "Read-only backup"}),
        [{ name:(zh ? "修订 " : "Revision ") + row.revision, text:row.text }, ...row.versions,
          { name:zh ? "原文" : "Original", text:row.original }].map((version,i) =>
          A.jsxs("details",{children:[A.jsx("summary",{children:version.name}), A.jsx("pre",{children:kiArchivedText(version.text,i===0 && row.bookmarks)}),
            A.jsx("button",{type:"button",onClick:()=>kiWritingDownload(row.title,version.text),children:zh ? "下载 .txt" : "Download .txt"})]},i)),
      ]})),
    open && A.jsx("button",{className:"ki-shelf-open",type:"button",onClick:()=>entry.archived?kiOpenArchivedChat(entry,lang):onOpen(entry),
      children:zh ? "打开原对话" : "Open source chat"}),
  ]});
}

// These functions only stage text in the foreground composer. The user sees
// the selected text or document, can remove it, and decides when to send.
let kiReadingComposer = null;
function kiWritingBaseline(id) {
  return kiReadingComposer?.originals.get(id) ?? null;
}
async function kiWritingShare(id, record) {
  if (!kiWritingBaseline(id)) throw Error("Open the original chat to share this revision.");
  kiReadingComposer.stage(id, record);
}
async function kiInsertReadingText(text) {
  if (!kiReadingComposer) throw Error("Open a chat first.");
  return kiReadingComposer.insert(text);
}

function kiWritingOriginals(chat, timeline) {
  const map = new Map();
  for (const item of timeline) if (item.kind === "tool" && item.name === "create_document" &&
      (item.status === "success" || (item.status === "running" && item.kiCardReady))) {
    map.set(chat + ":" + item.toolCallId, item.args);
  }
  return map;
}

function kiUseReadingComposer(chat, timeline, text, files, setFiles, change, remove, editor, lang) {
  const originals = _.useMemo(() => kiWritingOriginals(chat, timeline), [chat, timeline]);
  _.useLayoutEffect(() => {
    if (!chat) return;
    const composer = {
      chat, originals,
      insert(value) {
        const next = [text, value].filter(Boolean).join("\n\n");
        change(next, next.length);
        requestAnimationFrame(() => editor.current?.focus());
      },
      stage(id, doc) {
        const existing = files.find(f => f.kiRevision?.id === id);
        if (existing) remove(existing.id);
        else if (files.filter(f => f.status !== "error").length >= 6) throw Error(f(lang,"notice.maxAttachments",{max:6}));
        // Use the chat-local call reference, never an internal conversation ID.
        const ref = id.slice(chat.length + 1), revision = doc.revision || 0;
        const title = doc.title + " · " + (doc.versionName || "r" + revision);
        const data = "documentId: " + ref + "\nbaseRevision: " + revision + "\n\n" + doc.text;
        const file = {id:OF(), kind:"file", fileName:title+".txt", text:data,
          mimeType:"text/plain", fileSize:new TextEncoder().encode(data).length, status:"ready",
          kiRevision:{id,revision,title,versionName:doc.versionName}};
        setFiles(old => [...old, file]);
        requestAnimationFrame(() => editor.current?.focus());
      },
    };
    kiReadingComposer = composer;
    return () => { if (kiReadingComposer === composer) kiReadingComposer = null; };
  });
}

function KiStagedRevision({ file, lang }) {
  const zh = lang === "zh-CN", [latest, setLatest] = _.useState(null);
  const {id, revision, versionName} = file.kiRevision;
  _.useEffect(() => {
    let active=true;
    const refresh = () => kiWritingRead(id).then(value => { if(active)setLatest(value); }).catch(()=>{});
    const update = (changes, area) => { if (area === "local" && changes[kiWritingMetaPrefix + id]) void refresh(); };
    chrome.storage.onChanged.addListener(update); void refresh();
    return () => { active=false; chrome.storage.onChanged.removeListener(update); };
  }, [id]);
  return A.jsxs("div", { className:"ki-staged-revision", children:[
    A.jsxs("details",{children:[
      A.jsx("summary",{children:(zh?"查看共享版本 · ":"Review attached text · ")+file.kiRevision.title}),
      A.jsx("pre",{children:file.text}),
    ]}),
    latest && (latest.revision !== revision || versionName && !file.text.endsWith("\n\n"+latest.text)) &&
      A.jsxs("div",{role:"status",children:[
        zh?"有更新的本机版本。":"A different local revision is available. ",
        A.jsx("button",{type:"button",onClick:()=>kiWritingShare(id, latest),children:zh?"更新":"Update attachment"}),
      ]}),
  ]});
}
