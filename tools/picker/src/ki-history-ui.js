async function kiHistoryRequest(type, fields) {
  const reply = await chrome.runtime.sendMessage({ type, ...fields });
  if (!reply || reply.error || reply.ok === false || reply.success === false) throw Error(reply?.error || type);
  return reply;
}

function kiJumpToHistoryMessage(itemId, root = document) {
  if (!itemId) return false;
  const row = root.querySelector('[data-wb-item="' + CSS.escape(String(itemId)) + '"]');
  if (!row) return false;
  row.tabIndex = -1;
  row.focus({ preventScroll: true });
  row.scrollIntoView({ block: "center", behavior: "instant" });
  row.classList.add("ki-flash");
  row.addEventListener("animationend", () => row.classList.remove("ki-flash"), { once: true });
  return true;
}

function kiUseHistoryJump(chatId, ready, items) {
  const [target, select] = _.useState(null);
  _.useEffect(() => {
    if (!ready || target?.chatId !== chatId || !target?.messageId) return;
    const frame = requestAnimationFrame(() => {
      if (kiJumpToHistoryMessage(target.messageId)) { select(null); return; }
      // Newly streamed replies have temporary IDs until the next hydrate.
      // Use their position only if the role and visible excerpt also match.
      const live = items.filter(row => row.kind === "user" || row.kind === "assistant")[target.messageIndex];
      const excerpt = target.snippet?.replace(/^…|…$/g, "");
      if (excerpt && live?.kind === target.role && live.text?.replaceAll("\uFFFC","").replace(/\s+/g," ").includes(excerpt)
        && kiJumpToHistoryMessage(live.id)) select(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [chatId, ready, items, target]);
  return _.useCallback(entry => select(entry?.messageId ? entry : null), []);
}

function kiUseHistorySearch(entries) {
  const [input, change] = _.useState(""), [result, set] = _.useState(null);
  const [attempt, retry] = _.useReducer(n => n + 1, 0);
  const query = input.trim().toLowerCase();
  _.useEffect(() => {
    if (!query || !entries?.length) { set(null); return; }
    const hits = new Map();
    let port, frame, closed = false;
    function stop() {
      closed = true;
      cancelAnimationFrame(frame);
      port?.disconnect();
    }
    function publish(done, error = false) {
      frame = null;
      const snapshot = new Map(hits);
      // A refresh of the same query may be in progress while a result has
      // keyboard focus. Retire old matches only once the replay finishes.
      set(old => ({ query, entries, done, error, attempt,
        hits: !done && old?.query === query ? new Map([...old.hits, ...snapshot]) : snapshot }));
    }
    function receive(row) {
      if (closed) return;
      if (row.done || row.error) {
        stop();
        publish(!!row.done, !!row.error);
        return;
      }
      hits.set(row.chatId, row.hits);
      // A short chat can finish before the previous one has painted.
      if (!frame) frame = requestAnimationFrame(() => publish(false));
    }
    // Debounce typing before opening a fresh, cancellable search.
    const timer = setTimeout(() => {
      try {
        port = chrome.runtime.connect({ name: "ki-history-search" });
        port.onMessage.addListener(receive);
        port.onDisconnect.addListener(() => { void chrome.runtime.lastError; receive({error:true}); });
        port.postMessage({query});
      } catch { receive({error:true}); }
    }, 250);
    return () => { clearTimeout(timer); if (!closed) stop(); };
  }, [query, entries, attempt]);
  const current = query && result?.query === query ? result : null;
  const fresh = current?.entries === entries && current?.attempt === attempt;
  return { input, change, query, hits: current?.hits, done: fresh && current.done, error: fresh && current.error, retry };
}

function KiHistoryTrash({ rows, pending, titleOf, lang, remove }) {
  if (!rows.length) return null;
  const zh = lang === "zh-CN";
  return A.jsxs("details", { className: "ki-archive ki-history-trash", children: [
    A.jsx("summary", { children: (zh ? "最近删除" : "Recently deleted") + " · " + rows.length }),
    A.jsxs("div", { className: "ki-history-banner", children: [
      A.jsx("span", { children: zh ? "7 天后永久删除" : "Permanently deleted after 7 days" }),
      rows.length > 1 && A.jsx("button", { type: "button", onClick: () => remove(rows[0].chatId, "restore", rows.map(r => r.chatId)),
        children: zh ? "全部恢复" : "Restore all" }),
    ] }),
    rows.map(row => {
      const date = new Date(pending[row.chatId].expiresAt).toLocaleString(lang);
      return A.jsxs("div", { className: "ki-history-banner", children: [
        A.jsxs("span", { children: [titleOf(row), A.jsx("small", { children: (zh ? "删除时间 " : "Deletes ") + date })] }),
        A.jsxs("div", { className: "ki-history-actions", children: [
          A.jsx("button", { type: "button", onClick: () => remove(row.chatId, "restore"), children: zh ? "恢复" : "Restore" }),
          A.jsx("button", { type: "button", onClick: () => remove(row.chatId, "now"), children: zh ? "立即删除" : "Delete now" }),
        ] }),
      ] }, row.chatId);
    }),
  ] });
}

function KiHistoryRename({ entry, title, lang, onEnd }) {
  const zh = lang === "zh-CN", input = _.useRef(null);
  const [draft, setDraft] = _.useState(title), [busy, setBusy] = _.useState(false), [error, setError] = _.useState(false);
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const next = draft.replace(/\s+/g, " ").trim();
    if (!next || next === title) { onEnd(); return; }
    setBusy(true);
    try {
      const response = await kiHistoryRequest("HISTORY_RENAME", { chatId: entry.chatId, title: next });
      if (response.title !== next) throw Error("Rename not saved");
      onEnd(response.title);
    } catch {
      setError(true); setBusy(false); input.current?.focus();
    }
  }
  return A.jsxs("form", { className: "ki-history-rename", onSubmit: save, "aria-busy": busy, children: [
    A.jsx("input", { className: "wb-history-rename", ref: input, autoFocus: true, maxLength: 40, value: draft,
      readOnly: busy, "aria-label": f(lang, "history.renameInput"),
      onFocus: event => event.target.select(), onChange: event => setDraft(event.target.value),
      onKeyDown: event => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.stopPropagation(); event.preventDefault(); if (!busy) onEnd();
        }
      } }),
    error && A.jsx("span", { role: "alert", children: zh ? "保存失败。原名称为「" + title + "」。" : "Couldn’t rename. Saved title is “" + title + "”." }),
    A.jsxs("div", { className: "ki-history-actions", children: [
      A.jsx("button", { type: "button", disabled: busy, onClick: () => onEnd(), children: f(lang, "common.cancel") }),
      A.jsx("button", { type: "submit", disabled: busy || !draft.trim(), children: busy ? (zh ? "保存中…" : "Saving…")
        : error ? f(lang, "common.retry") : zh ? "保存" : "Save" }),
    ] }),
  ] });
}

function KiHistoryPending({ title, deadline, lang, act, autoFocus }) {
  const zh = lang === "zh-CN", [now, setNow] = _.useState(Date.now);
  _.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  return A.jsxs("div", { className: "ki-history-banner", children: [
    A.jsx("span", { role: "status", children: zh ? "将「" + title + "」移至最近删除" : "Moving “" + title + "” to Recently deleted" }),
    A.jsxs("div", { className: "ki-history-actions", children: [
      A.jsx("span", { "aria-live": "off", children: seconds + (zh ? " 秒" : "s") }),
      A.jsx("button", { type: "button", autoFocus, disabled: !seconds, onClick: () => act("undo"), children: zh ? "撤销" : "Undo" }),
      A.jsx("button", { type: "button", disabled: !seconds, onClick: () => act("now"), children: zh ? "立即删除" : "Delete now" }),
    ] }),
  ] });
}

function Un({ language: lang, currentChatId, onOpen, onClose, composer }) {
  const zh = lang === "zh-CN", label = (key, args) => f(lang, "history." + key, args);
  const titleOf = entry => entry.title || entry.preview || label("untitled");
  const [all, setAll] = _.useState(null), [pending, setPending] = _.useState({});
  const [readError, setReadError] = _.useState(false), [removeError, setRemoveError] = _.useState("");
  const [editing, setEditing] = _.useState(null), [focusId, setFocusId] = _.useState(null);
  const [confirmDocs, setConfirmDocs] = _.useState(null);
  const sequence = _.useRef(0), recent = _.useRef(null);
  const refresh = _.useCallback(async () => {
    const token = ++sequence.current;
    try {
      const [reply, stored] = await Promise.all([kiHistoryRequest("HISTORY_LIST"), chrome.storage.local.get("ki_history_removals")]);
      if (!Array.isArray(reply.entries)) throw Error("Missing history list");
      if (sequence.current !== token) return;
      setAll(reply.entries); setPending(stored.ki_history_removals || {}); setReadError(false);
    } catch { if (sequence.current === token) setReadError(true); }
  }, []);
  _.useEffect(() => {
    const changed = (changes, area) => {
      if (area !== "local" || !changes.ki_history_removals) return;
      // Even if the fresh list is unavailable, the last good rows and this
      // committed deadline are enough to offer Undo immediately.
      setPending(changes.ki_history_removals.newValue || {});
      void refresh();
    };
    const failed = message => { if (message?.type === "KI_HISTORY_REMOVE_FAILED") setRemoveError(message.error); };
    chrome.storage.onChanged.addListener(changed);
    chrome.runtime.onMessage.addListener(failed);
    void refresh();
    return () => {
      ++sequence.current;
      chrome.storage.onChanged.removeListener(changed);
      chrome.runtime.onMessage.removeListener(failed);
    };
  }, [refresh]);
  const entries = _.useMemo(() => all?.filter(row => !pending[row.chatId]) ?? null, [all, pending]);
  const value = KiUseHistoryFilter(entries), drafts = kiUseDraftIndex(), search = kiUseHistorySearch(entries);
  const visible = search.query ? value.entries?.filter(entry =>
    search.hits?.has(entry.chatId) || titleOf(entry).toLowerCase().includes(search.query)) : value.entries;
  const hitCount = visible?.reduce((sum, row) => sum + (search.hits?.get(row.chatId)?.length || 0), 0);
  async function remove(chatId, action, ids) {
    setRemoveError("");
    recent.current = action === "delay" ? chatId : null;
    if (action === "undo" || action === "restore") setFocusId(chatId);
    try {
      const reply = await kiHistoryRequest("HISTORY_DELETE", { chatId, action, ids });
      if (reply.success !== true) throw Error("delete");
    } catch (failure) {
      setFocusId(null);
      setRemoveError(failure.message === "expired" || failure.message === "active" ? failure.message : action);
      await refresh();
    }
  }
  function row(entry) {
    const { chatId: id } = entry;
    const title = titleOf(entry), current = id === currentChatId, state = value.state.chats[id];
    const when = gn(entry.lastActiveAt, Date.now(), lang);
    const badge = current ? label("current") : entry.archived ? (zh ? "备份" : "Backup")
      : (state?.kept || entry.documentCount) && !state?.workspaceId ? (zh ? "已保留" : "Kept") : "";
    if (id === confirmDocs) return A.jsxs("li", { className:"ki-history-banner", children:[
      A.jsx("span", {role:"alert", children: zh ? "删除「" + title + "」及 " + entry.documentCount + " 份已保存文档和版本？"
        : "Delete “" + title + "” and " + entry.documentCount + (entry.documentCount===1 ? " saved document" : " saved documents") + " including versions?" }),
      A.jsxs("div",{ className:"ki-history-actions", children:[
        A.jsx("button",{ type:"button", autoFocus:true, onClick:()=>setConfirmDocs(null), children:f(lang,"common.cancel") }),
        A.jsx("button",{ type:"button", onClick:()=>{ setConfirmDocs(null); void remove(id,"delay"); }, children:zh ? "删除对话与文档":"Delete chat and documents" }),
      ] }),
    ] },id);
    if (id === editing) return A.jsx("li", { className: "wb-history-row is-editing", children:
      A.jsx(KiHistoryRename, { entry, title, lang, onEnd: updated => {
        if (updated) setAll(old => old.map(item => item.chatId === id ? { ...item, title: updated } : item));
        setFocusId(id); setEditing(null);
      } }) }, id);
    return A.jsxs("li", { className: "wb-history-row" + (current ? "" : " has-two-actions"), children: [
      A.jsxs("button", { type: "button", className: "wb-history-open", "aria-current": current || undefined,
        autoFocus: focusId === id, onFocus: () => { if (focusId === id) setFocusId(null); },
        onClick: () => entry.archived ? kiOpenArchivedChat(entry, lang) : onOpen(entry), children: [
          A.jsxs("span", { className: "wb-history-line", children: [
            A.jsx("span", { className: "wb-history-title", children: title }),
            badge && A.jsx("span", { className: "wb-history-badge", children: badge }),
          ] }),
          A.jsxs("span", { className: "wb-history-meta", children: [
            drafts.items[kiDraftPrefix + id] && A.jsx("span", { className: "ki-draft-label", children: zh ? "草稿" : "Draft" }),
            A.jsx("span", { className: "wb-history-when", children: when.key === "history.onDate" ? when.date : f(lang, when.key, { n: when.n }) }),
            entry.preview && entry.preview !== title && A.jsx("span", { className: "wb-history-preview", children: entry.preview }),
          ] }),
        ] }),
      A.jsxs("div", { className: "wb-history-actions", children: [
        A.jsx("button", { type: "button", className: "wb-icon-button wb-history-action", "aria-label": label("rename", { title }),
          onClick: () => setEditing(id), children: A.jsx(Vt, { className: "h-5 w-5", "aria-hidden": true }) }),
        !current && A.jsx("button", { type: "button", className: "wb-icon-button wb-history-action is-danger", "aria-label": label("delete", { title }),
          onClick: () => entry.documentCount ? setConfirmDocs(id) : remove(id, "delay"), children: A.jsx(Bt, { className: "h-5 w-5", "aria-hidden": true }) }),
      ] }),
    ] }, id);
  }
  function result(entry) {
    const hits = search.hits?.get(entry.chatId);
    // Keep the same keyed wrapper when a title match gains message matches.
    return A.jsxs(A.Fragment, { children: [
      row(entry),
      !!hits?.length && A.jsx("li", { className: "ki-history-results", children: hits.map(hit =>
        A.jsxs("button", { type: "button", onClick: () => {
          const selected = { ...entry, ...hit };
          if (entry.archived) void kiOpenArchivedChat(selected, lang); else onOpen(selected);
        }, children: [A.jsx("strong", { children: hit.role === "user" ? (zh ? "你" : "You") : "cert-x" }), " · ", hit.snippet] }, hit.messageId)) }),
    ] }, entry.chatId);
  }
  const waiting = all?.filter(entry => Number.isFinite(pending[entry.chatId])) || [];
  const deleted = all?.filter(entry => pending[entry.chatId]?.expiresAt) || [];
  return A.jsxs("section", { className: "wb-settings-page wb-history-page", "aria-label": label("title"), children: [
    A.jsxs("div", { className: "wb-settings-head", children: [
      A.jsx("button", { type: "button", className: "wb-icon-button wb-settings-back", onClick: onClose, "aria-label": label("back"),
        children: A.jsx(mt, { className: "h-5 w-5", "aria-hidden": true }) }),
      A.jsx("div", { className: "wb-settings-title", children: label("title") }),
    ] }),
    A.jsxs("div", { className: "wb-settings-body wb-history-body", children: [
      readError && A.jsxs("div", { className: "ki-history-banner", children: [
        A.jsx("span", { role: "alert", children: all ? (zh ? "无法刷新，以下可能是旧记录。" : "Couldn’t refresh. Showing the last saved list.")
          : zh ? "无法加载历史记录。" : "Couldn’t load history." }),
        A.jsx("button", { type: "button", onClick: refresh, children: f(lang, "common.retry") }),
      ] }),
      all === null && !readError && A.jsx("p", { role: "status", children: zh ? "正在加载历史记录…" : "Loading history…" }),
      removeError && A.jsx("p", { role: "alert", children: removeError === "active" ? (zh ? "对话正在使用中，未删除。" : "Chat is in use. It wasn’t deleted.")
        : removeError === "expired" ? (zh ? "恢复时间已过。" : "The recovery period has ended.")
        : removeError === "restore" ? (zh ? "无法恢复，请重试。" : "Couldn’t restore. Try again.")
        : removeError === "undo" ? (zh ? "撤销失败，请在倒计时结束前重试。" : "Couldn’t undo. Try again before the countdown ends.")
        : zh ? "删除失败，请重试。" : "Couldn’t delete chat. Try again." }),
      waiting.map(entry => A.jsx(KiHistoryPending, { lang, title: titleOf(entry), deadline: pending[entry.chatId],
        autoFocus: recent.current === entry.chatId, act: action => remove(entry.chatId, action) }, entry.chatId)),
      A.jsx(KiHistoryTrash, { rows: deleted, pending, titleOf, lang, remove }),
      !!entries?.length && A.jsx("input", { className: "ki-history-search", type: "search", value: search.input,
        onChange: event => search.change(event.target.value), "aria-label": zh ? "搜索对话" : "Search chats",
        placeholder: zh ? "搜索标题和消息" : "Search titles and messages" }),
      !readError && A.jsx(KiHistoryDrafts, { lang, index: drafts, entries: all, currentChatId, onClose, composer }),
      entries?.some(row => row.documentCount > 0) && A.jsx(KiWritingShelf, { lang, entries, onOpen }),
      A.jsx(KiReadingSets, { lang }),
      entries && !readError && A.jsx(KiHistoryArchive, { lang, entries, onRefresh: refresh }),
      entries && A.jsx(KiHistoryFilter, { value, lang }),
      search.query && !!entries?.length && (search.error ? A.jsxs("div", { className: "ki-history-banner", role: "alert", children: [
        zh ? "无法搜索对话。" : "Couldn’t search chats.",
        A.jsx("button", { type: "button", onClick: search.retry, children: f(lang, "common.retry") }),
      ] }) : A.jsx("p", { role: "status", children: !search.done ? (zh ? "搜索中…" : "Searching…")
        : !visible.length ? (zh ? "没有匹配的对话" : "No matching chats")
        : zh ? visible.length + " 个对话 · " + hitCount + " 条消息"
        : visible.length + (visible.length === 1 ? " chat · " : " chats · ") + hitCount + (hitCount === 1 ? " message" : " messages") })),
      !search.query && value.entries?.length === 0 && !readError && !waiting.length && A.jsx("div", { className: "wb-history-empty",
        children: value.filter === "all" ? label("empty") : A.jsx(KiEmptyHistory, { value, lang }) }),
      !!visible?.length && A.jsxs(A.Fragment, { children: [
        A.jsx("ul", { className: "wb-set-card wb-history-list", children: visible.map(result) }),
        A.jsx("div", { className: "wb-history-foot", children: zh ? "工作区和已保留的对话会一直保存，直到删除。其他对话保留最近 10 条。"
          : "Workspace and kept chats stay until deleted. Other chats keep the latest 10." }),
      ] }),
    ] }),
  ] });
}
