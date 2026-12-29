async function kiBackup(op, fields) {
  const reply = await chrome.runtime.sendMessage({ type: "KI_CHAT_BACKUP", op, ...fields });
  if (!reply || reply.error) throw Error(reply?.error || "unavailable");
  return reply;
}

// A restored text transcript is a reader, never an active chat. Treat even
// Markdown or HTML in an imported file as literal text.
async function kiOpenArchivedChat(entry, lang) {
  const zh = lang === "zh-CN", dialog = document.createElement("dialog");
  dialog.className = "ki-archive-reader";
  dialog.setAttribute("aria-label", entry.title);
  function add(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    dialog.append(node);
    return node;
  }
  const close = add("button", zh ? "关闭" : "Close");
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  add("h2", entry.title);
  const info = add("p", zh ? "正在加载…" : "Loading…");
  document.querySelector(".wb-history-page").append(dialog);
  dialog.showModal();
  try {
    const { chat } = await kiBackup("read", { id: entry.chatId });
    info.textContent = (zh ? "只读备份 · " : "Read-only backup · ") + new Date(chat.date).toLocaleString(lang)
      + (chat.kept ? (zh ? " · 原来已保留" : " · Originally kept") : "");
    for (const doc of chat.documents || []) {
      const row = add("details", "");
      const heading = document.createElement("summary");
      heading.textContent = doc.title + " · " + (zh ? "修订 " : "Revision ") + doc.revision;
      const text = document.createElement("p");
      text.textContent = doc.text;
      row.append(heading, text);
    }
    for (const [index, message] of chat.messages.entries()) {
      add("h3", message.role === "user" ? (zh ? "你" : "You") : "cert-x");
      add("p", message.text).dataset.wbItem = "archive-" + index;
    }
    if (entry.messageId) kiJumpToHistoryMessage(entry.messageId, dialog);
  } catch {
    info.setAttribute("role", "alert");
    info.textContent = zh ? "无法读取此备份。" : "Couldn’t read this backup.";
  }
}

function KiHistoryArchive({ lang, entries, onRefresh }) {
  const zh = lang === "zh-CN";
  const [ids, select] = _.useState([]), [include, setInclude] = _.useState(false);
  const [documents, setDocuments] = _.useState(false);
  const [preview, setPreview] = _.useState(null), [copies, setCopies] = _.useState(false);
  const [applyDisplay, setApplyDisplay] = _.useState(false), [busy, setBusy] = _.useState(false);
  const [info, setInfo] = _.useState(null), picker = _.useRef(null);
  const selected = entries.filter(row => ids.includes(row.chatId)).map(row => row.chatId);
  const documentCount = entries.reduce((n,row) => n + (ids.includes(row.chatId) ? row.documentCount || 0 : 0), 0);
  const report = (message, error = false) => setInfo({ message, error });
  const check = (value, onChange, text, key) => A.jsxs("label", { children: [
    A.jsx("input", { type: "checkbox", checked: value, onChange: event => onChange(event.target.checked) }),
    A.jsx("span", { children: text }),
  ] }, key);
  const button = (label, action, disabled = false) => A.jsx("button", { type: "button", disabled, onClick: action, children: label });
  async function run(action) {
    setBusy(true);
    setInfo(null);
    try { await action(); }
    catch (error) {
      const invalid = error.message === "invalid" || error instanceof SyntaxError;
      report(invalid ? (zh ? "请选择有效的 cert-x 对话备份。" : "Choose a valid cert-x chat backup.")
        : zh ? "无法完成操作，请重试。" : "Couldn’t finish. Try again.", true);
    } finally { setBusy(false); }
  }
  function download() {
    return run(async () => {
      const { data } = await kiBackup("export", { ids: selected, display: include, documents: !!documentCount && documents });
      const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const anchor = document.createElement("a");
      anchor.href = URL.createObjectURL(file);
      anchor.download = "cert-x-chats-" + new Date().toISOString().slice(0, 10) + ".json";
      anchor.click();
      // Allow the browser to consume the URL before releasing it, as in Markdown export.
      setTimeout(() => URL.revokeObjectURL(anchor.href), 40000);
      report(zh ? "已请求下载备份。" : "Backup download requested.");
    });
  }
  function openBackup(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    return run(async () => {
      const data = JSON.parse(await file.text());
      const plan = await kiBackup("preview", { data });
      setCopies(false); setApplyDisplay(false);
      setPreview({ ...plan, data });
    });
  }
  function restore() {
    return run(async () => {
      const result = await kiBackup("restore", { data: preview.data, copies, display: applyDisplay });
      setPreview(null);
      await onRefresh();
      const count = result.restored;
      const message = zh ? "已恢复 " + count + " 条对话。" : "Restored " + count + (count === 1 ? " chat." : " chats.");
      report(message + (result.displayError ? (zh ? " 未应用显示设置。" : " Display settings couldn’t be applied.")
        : applyDisplay ? (zh ? " 重新打开侧边栏后应用显示设置。" : " Reopen the panel to apply display settings.") : ""), result.displayError);
    });
  }
  return A.jsxs("details", { className: "ki-archive", children: [
    A.jsx("summary", { children: zh ? "备份或恢复对话" : "Back up or restore chats" }),
    A.jsxs("fieldset", { disabled: busy, children: [
      A.jsx("p", { children: zh ? "仅保存标题、日期、保留状态和对话文本。文件和连接设置不包含在内。备份是明文，请仅选择你想保留的对话。"
        : "Includes titles, dates, kept status and chat text. Excludes files and connections. Choose carefully. The backup contains your messages in plain text." }),
      preview ? A.jsxs(A.Fragment, { children: [
        A.jsx("strong", { children: zh ? "恢复预览" : "Restore preview" }),
        preview.documentCount > 0 && A.jsx("span", { children: (zh ? "文档及命名版本 · " : "Documents with saved versions · ") + preview.documentCount }),
        A.jsx("p", { role: "status", children: zh
          ? "新增 " + preview.added + " · 未更改 " + preview.unchanged + " · 冲突 " + preview.conflicts
          : preview.added + " new · " + preview.unchanged + " unchanged · " + preview.conflicts + " conflicting" }),
        A.jsx("p", { children: zh ? "将作为只读备份显示在历史记录中，不会覆盖现有对话。"
          : "Restored chats appear as read-only backups in History. Existing chats stay unchanged." }),
        preview.conflicts > 0 && check(copies, setCopies, zh ? "将冲突的对话另存为副本" : "Save conflicts as separate copies"),
        preview.display && check(applyDisplay, setApplyDisplay, zh ? "替换外观、语言和缩放设置" : "Replace appearance, language and zoom"),
        A.jsxs("div", { className: "ki-history-actions", children: [
          button(zh ? "取消" : "Cancel", () => { setPreview(null); setInfo(null); }),
          button(zh ? "恢复备份" : "Restore backup", restore, !preview.added && !copies && !applyDisplay),
        ] }),
      ] }) : A.jsxs(A.Fragment, { children: [
        entries.length > 0 && A.jsx("div", { className: "ki-archive-list", children: entries.map(entry =>
          check(ids.includes(entry.chatId), tick => select(old => tick ? [...old, entry.chatId] : old.filter(id => id !== entry.chatId)),
            entry.title || entry.preview || f(lang, "history.untitled"), entry.chatId)) }),
        documentCount > 0 && check(documents, setDocuments, (zh ? "包括已保存的文档及版本 · " : "Include saved documents and versions · ") + documentCount),
        documentCount > 0 && !documents && A.jsx("small", { children: zh ? "仅备份对话不会保存编辑过的文档。" : "Chat text alone excludes your document edits." }),
        entries.length > 0 && check(include, setInclude, zh ? "包括外观、语言和缩放设置" : "Include appearance, language and zoom"),
        A.jsx("input", { type: "file", accept: ".json,application/json", hidden: true, ref: picker, onChange: openBackup }),
        A.jsxs("div", { className: "ki-history-actions", children: [
          entries.length > 0 && button(zh ? "下载备份" : "Download backup", download, !selected.length),
          button(zh ? "打开备份" : "Open backup", () => picker.current.click()),
        ] }),
      ] }),
      info && A.jsx("p", { role: info.error ? "alert" : "status", children: info.message }),
    ] }),
  ] });
}
