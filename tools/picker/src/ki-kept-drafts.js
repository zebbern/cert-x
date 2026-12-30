// The ordinary composer remains temporary. A kept draft is an explicit local
// snapshot of typed text and filenames, never an automatic file backup.
const kiDraftPrefix = "ki_kept_draft:";
function kiDraftWarnings(draft) {
  return draft.names.map(fileName => kiDocuments.pendingFile({ id: OF(), kind: "file", fileName }));
}
async function kiReadDraftView(session) {
  // Only supply a fallback as part of the original view load. A separate
  // effect would race that load and could overwrite newer uncommitted text.
  const key = kiDraftPrefix + session;
  const draft = (await chrome.storage.local.get(key))[key];
  return draft ? FM({ draft: draft.text, attachments: kiDraftWarnings(draft) }) : null;
}
function kiDraftContents(text, files) {
  return {
    text: text.replaceAll("\uFFFC", ""),
    names: files.filter(file => file.kind === "file" || file.kind === "image")
      .map(file => file.fileName?.split(/[\\/]/).pop()).filter(Boolean),
  };
}

function kiUseKeptDraft({ session, text, files, timeline, change, setFiles, ready, lang, pending }) {
  const [record, setRecord] = _.useState(null), [error, setError] = _.useState(false);
  const zh = lang === "zh-CN", key = kiDraftPrefix + session;
  const saved = record?.key === key ? record.draft : null;
  const empty = !text && !files.length;
  _.useEffect(() => {
    if (!session) return;
    let live = true, updated = false;
    setError(false);
    function changed(changes, area) {
      if (area !== "local" || !changes[key]) return;
      updated = true;
      setRecord({ key, draft: changes[key].newValue });
    }
    chrome.storage.onChanged.addListener(changed);
    chrome.storage.local.get(key).then(data => {
      if (live && !updated) setRecord({ key, draft: data[key] });
    }).catch(() => { if (live) setError(true); });
    return () => { live = false; chrome.storage.onChanged.removeListener(changed); };
  }, [key]);
  function restore(draft) {
    if (!empty) return;
    change(draft.text, draft.text.length);
    setFiles(kiDraftWarnings(draft));
  }
  async function keep(content, items = files) {
    const draft = { ...kiDraftContents(content, items), revision: crypto.randomUUID() };
    if (!draft.text.trim() && !draft.names.length) return;
    try {
      await chrome.storage.local.set({ [key]: draft });
      setError(false);
    } catch { setError(true); }
  }
  async function discard() {
    try { await chrome.storage.local.remove(key); setError(false); }
    catch { setError(true); }
  }
  _.useEffect(() => {
    const sent = pending.current;
    if (!sent || sent.key !== key || sent.revision !== saved?.revision) return;
    const user = timeline.findLast(item => item.kind === "user");
    if (!user || user.id === sent.previous || user.text.trim() !== sent.text) return;
    pending.current = null;
    void discard();
  }, [timeline, saved, key]);
  function submitting(value) {
    if (!saved) return;
    pending.current = { key, revision: saved.revision, text: value,
      previous: timeline.findLast(item => item.kind === "user")?.id };
  }
  const button = (children, onClick) => A.jsx("button", { type: "button", onClick, children });
  const current = saved && kiDraftContents(text, files);
  const changed = saved && (saved.text !== current.text || JSON.stringify(saved.names) !== JSON.stringify(current.names));
  const notice = (error || saved) && A.jsxs("div", { className: "ki-saved-draft", children: [
    A.jsx("span", { role: error ? "alert" : "status", children: error ? (zh ? "无法更新草稿" : "Couldn’t update saved draft")
      : changed ? (zh ? "已保留较早的草稿" : "Earlier draft kept") : (zh ? "草稿已保存在本机" : "Draft kept on this device") }),
    changed && (empty ? button(zh ? "恢复" : "Restore", () => restore(saved)) : button(zh ? "更新" : "Update", () => keep(text))),
    saved && button(zh ? "删除保存的副本" : "Remove saved copy", discard),
    !saved && button(zh ? "重试" : "Retry", () => keep(text)),
  ] });
  return { keep, notice, submitting, key, restore, empty: empty && ready && !timeline.length && !saved };
}

function kiUseDraftIndex() {
  const [items, setItems] = _.useState({}), [error, setError] = _.useState(false);
  _.useEffect(() => {
    let live = true, revision = 0;
    async function read() {
      const token = ++revision;
      try {
        const keys = (await chrome.storage.local.getKeys()).filter(k => k.startsWith(kiDraftPrefix));
        const drafts = await chrome.storage.local.get(keys);
        if (live && token === revision) setItems(drafts);
      } catch { if (live) setError(true); }
    }
    const changed = (changes, area) => {
      if (area === "local" && Object.keys(changes).some(k => k.startsWith(kiDraftPrefix))) void read();
    };
    void read();
    chrome.storage.onChanged.addListener(changed);
    return () => { live = false; chrome.storage.onChanged.removeListener(changed); };
  }, []);
  return { items, error, setError };
}

function KiHistoryDrafts({ lang, index, entries, currentChatId, onClose, composer }) {
  const zh = lang === "zh-CN";
  const { items, error, setError } = index;
  if (!entries) return null;
  const attached = new Set(entries.map(entry => kiDraftPrefix + entry.chatId));
  const unlisted = Object.entries(items).filter(([key]) => !attached.has(key));
  if (!unlisted.length && !error) return null;
  async function take(key, draft) {
    try {
      // Only a never-sent draft without a history entry can move, by explicit
      // user choice, into a completely empty new chat.
      if (!composer.empty) return;
      await chrome.storage.local.set({ [composer.key]: draft });
      await chrome.storage.local.remove(key);
      composer.restore(draft);
      onClose();
    } catch { setError(true); }
  }
  return A.jsxs("div", { className: "ki-kept-list", children: [
    A.jsx("strong", { children: zh ? "保留的草稿" : "Kept drafts" }),
    error && A.jsx("span", { role: "alert", children: zh ? "无法读取或更新草稿" : "Couldn’t read or update drafts." }),
    unlisted.map(([key, draft]) => {
      const active = key === kiDraftPrefix + currentChatId;
      return A.jsxs("div", { className: "ki-kept-item", children: [
        A.jsx("div", { children: draft.text || draft.names.join(", ") }),
        active ? A.jsx("button", { type: "button", onClick: onClose, children: zh ? "打开" : "Open draft" })
          : composer.empty ? A.jsx("button", { type: "button", onClick: () => take(key, draft), children: zh ? "在此恢复" : "Restore here" })
          : A.jsx("small", { children: zh ? "请在空白对话中恢复" : "Start an empty chat to restore" }),
        A.jsx("button", { type: "button", onClick: () => chrome.storage.local.remove(key).catch(() => setError(true)), children: zh ? "删除副本" : "Remove saved copy" }),
      ] }, key);
    }),
  ] });
}
