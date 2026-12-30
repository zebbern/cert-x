async function KiContextRequest(op, fields = {}) {
  const response = await chrome.runtime.sendMessage({ type: "KI_CONTEXT", op, ...fields });
  if (!response?.ok) throw Error(response?.error || "Could not load task settings.");
  return response.result;
}
function KiUseContextState(session) {
  const [state, setState] = (0, _.useState)({ profiles: [], workspaces: [], chats: {}, revision: 0, error: "" });
  (0, _.useEffect)(() => {
    let live = true, sequence = 0;
    const update = async () => {
      const token = ++sequence;
      try { const value = await KiContextRequest("state"), effective = session && session !== "history" ? await KiContextRequest("effective", { session }) : null; if (live && token === sequence) setState(old => ({ ...value, effective, revision: old.revision + 1, error: "" })); }
      catch (error) { if (live && token === sequence) setState(old => ({ ...old, error: error.message })); }
    };
    const changed = (changes, area) => { if (area === "local" && changes.ki_contexts) void update(); };
    void update(); chrome.storage.onChanged.addListener(changed);
    return () => { live = false; chrome.storage.onChanged.removeListener(changed); };
  }, [session]);
  return state;
}
async function KiInitializeChat(session, previous) {
  await KiContextRequest("initialize_chat", { session, previousSession: previous || null });
}
async function KiRememberModel(session, {connectionId, modelId}, {makeDefault = false} = {}) {
  return KiContextRequest("assign_chat", { session, modelExplicit: {connectionId, modelId}, makeDefault });
}
function kiRefreshingModels(previous,connections) {
  // A removed account must stop being selectable before another host
  // answers. Keep the still-valid choices while their refresh is pending.
  const old=new Map(previous.connections.map(row=>[row.id,row]));
  const retained=new Set(connections.filter(c=>sameConnection(old.get(c.id),c)).map(c=>c.id));
  const models=previous.models.filter(row=>retained.has(row.connectionId));
  return {connections,models,done:false,firstKnown:false};
}
function kiUseModelCatalog(){
  const [view,set]=_.useState({connections:[],models:[],done:false,firstKnown:false});
  const refreshTask=_.useRef(null);
  const refresh=_.useCallback(async(force=false)=>{
    if (!force && refreshTask.current) return;
    refreshTask.current?.abort();
    const controller = new AbortController();
    refreshTask.current=controller;
    const {signal}=controller;
    try {
      const connections=await readConnections();
      if(signal.aborted)return;
      if (force) set(previous=>kiRefreshingModels(previous,connections));
      await panelCatalog(connections,{signal,previewCache:true,progress:catalog=>{
        if(!signal.aborted)set({...catalog,connections});
      }});
    }catch{
      if(!signal.aborted)set({connections:[],models:[],done:true,firstKnown:true});
    } finally {
      if(refreshTask.current===controller) refreshTask.current=null;
    }
  },[]);
  _.useEffect(()=>{
    void refresh();
    const unsubscribe=onConnectionsChange(()=>void refresh(true));
    return ()=>{refreshTask.current?.abort(); refreshTask.current=null; unsubscribe();};
  },[refresh]);
  _.useEffect(() => {
    if (!view.done) return;
    const {connections} = view;
    return modelSettings.onCatalogChange(connections, (connection, rows) => {
      set(previous => {
        if (previous.connections !== connections) return previous;
        // Preserve the user's provider order when a turn refreshes one catalog.
        const models = connections.flatMap(item => item === connection ? rows :
          previous.models.filter(row => row.connectionId === item.id));
        return {...previous, models};
      });
    });
  }, [view.connections, view.done]);
  return [view,refresh];
}
async function KiResolveChatModel(session, models, firstKnown = true) {
  const context = await KiContextRequest("effective", { session });
  const preference = context.model || await modelSettings.preferred();
  const model = await modelSettings.resolve(models, preference, firstKnown);
  return { model, missing: model ? null : preference || null };
}
function KiProfileSelector({ session, state, busy, onOpen }) {
  const [error, setError] = (0, _.useState)(""), [saving, setSaving] = (0, _.useState)(false);
  const chat = state.chats[session] || {}, workspace = state.workspaces.find(item => item.id === chat.workspaceId);
  const base = state.profiles.find(item => item.id === (workspace?.profileId || "default"));
  const change = async value => {
    if (value === "manage") return onOpen("profiles");
    setSaving(true); setError("");
    try { await KiContextRequest("assign_chat", { session, profileId: value || null }); }
    catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  };
  return (0, A.jsxs)("span", { className: "ki-profile-control", children: [
    (0, A.jsx)("select", { "aria-label": "Profile", title: error || (chat.profileId ? "Profile: " + state.profiles.find(profile => profile.id === chat.profileId)?.name : (workspace ? "Workspace default: " : "Profile: ") + (base?.name || "Default")), value: chat.profileId || "", disabled: !session || busy || saving || !state.profiles.length,
      onChange: event => void change(event.target.value), children: [
        (0, A.jsx)("option", { value: "", children: base?.name || "Default" }, "inherit"),
        ...state.profiles.filter(profile => profile.id !== (base?.id || "default") || profile.id === chat.profileId).map(profile => (0, A.jsx)("option", { value: profile.id, children: profile.name }, profile.id)),
        (0, A.jsx)("option", { value: "manage", children: "Manage profiles…" }, "manage"),
      ] }),
    error && (0, A.jsx)("span", { role: "alert", className: "ki-context-error", children: error }),
  ] });
}
function KiWorkspaceSelector({ session, state, busy, onOpen, lang }) {
  const [error, setError] = (0, _.useState)(""), [saving, setSaving] = (0, _.useState)(false);
  const workspace = state.workspaces.find(item => item.id === state.chats[session]?.workspaceId);
  const disabled = !session || busy || saving, zh = lang === "zh-CN";
  const manage = zh ? "管理工作区" : "Manage workspaces";
  const title = workspace ? [workspace.name, workspace.folder].filter(Boolean).join(" · ") : zh ? "选择工作区" : "Choose workspace";
  const folder = (0, A.jsx)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
    children: (0, A.jsx)("path", { d: "M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" }) });
  const change = async value => {
    if (value === "manage") return onOpen("workspaces");
    setSaving(true); setError("");
    try { await KiContextRequest("assign_chat", { session, workspaceId: value || null, profileId: null }); }
    catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  };
  return (0, A.jsxs)("div", { className: "ki-workspace-control", children: [
    state.workspaces.length === 0
      ? (0, A.jsx)("button", { type: "button", className: "wb-topnav-circle", title: manage, "aria-label": manage,
          disabled, onClick: () => onOpen("workspaces"), children: folder })
      : (0, A.jsxs)("label", { className: "wb-topnav-circle ki-workspace-picker", title, children: [
          folder,
          workspace && (0, A.jsx)("span", { className: "ki-workspace-name", "aria-hidden": true, children: workspace.name }),
          (0, A.jsxs)("select", { "aria-label": zh ? "工作区" : "Workspace", title, value: workspace?.id || "", disabled,
            onChange: event => void change(event.target.value), children: [
              (0, A.jsx)("option", { value: "", children: zh ? "无工作区" : "No workspace" }, "none"),
              ...state.workspaces.map(item => (0, A.jsx)("option", { value: item.id, children: item.name }, item.id)),
              (0, A.jsx)("option", { value: "manage", children: manage + "…" }, "manage"),
            ] }),
        ] }),
    error && (0, A.jsx)("span", { role: "alert", className: "ki-context-error", children: error }),
  ] });
}

function KiDefaultModel({ session, state, busy, lang, onClose }) {
  const [error, setError] = (0, _.useState)(""), [saving, setSaving] = (0, _.useState)(false);
  if (!state.chats[session]?.modelExplicit) return null;
  const reset = async () => {
    setSaving(true);
    try { await KiContextRequest("assign_chat", { session, modelExplicit: null }); onClose?.(); }
    catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  };
  return (0, A.jsxs)(A.Fragment, { children: [
    (0, A.jsx)("button", { type: "button", role: onClose ? "menuitem" : undefined, disabled: busy || saving, onClick: reset,
      className: onClose ? "ki-mm-row ki-context-default" : "ki-context-default",
      children: lang === "zh-CN" ? "使用默认模型" : "Use default model" }),
    error && (0, A.jsx)("span", { role: "alert", className: "ki-context-error", children: error }),
  ] });
}

function KiModelNotice({ state, busy, missing, models, modelsReady, lang, onChoose, onOpen }) {
  if (!state.error && (!modelsReady || !missing)) return null;
  const zh = lang === "zh-CN";
  return (0, A.jsxs)("div", { role: "alert", className: "ki-context-error", children: [
    (0, A.jsx)("span", { children: state.error || (zh ? "首选模型不可用。请选择可用的模型以继续。" : "Preferred model unavailable. Choose an available model to continue.") }),
    missing && modelsReady && (0, A.jsx)("button", { type: "button", disabled: busy, className: "ki-context-default",
      onClick: () => models.length ? onChoose() : onOpen("models", missing.connectionId),
      children: models.length ? (zh ? "选择模型" : "Choose model") : (zh ? "检查提供方" : "Review provider") }),
  ] });
}

function KiUseHistoryFilter(entries) {
  const state = KiUseContextState("history"), [filter, setFilter] = (0, _.useState)("all");
  const selected = !state.workspaces.length || (filter !== "all" && filter !== "none" && !state.workspaces.some(item => item.id === filter)) ? "all" : filter;
  return { state, filter: selected, setFilter, entries: entries?.filter(entry => selected === "all" || (selected === "none" ? !state.chats[entry.chatId]?.workspaceId : state.chats[entry.chatId]?.workspaceId === selected)) ?? null };
}
function KiHistoryFilter({ value, lang }) {
  if (!value.state.workspaces.length) return null;
  const zh = lang === "zh-CN";
  return (0, A.jsx)("select", { className: "ki-history-filter", "aria-label": zh ? "按工作区筛选对话" : "Filter chats by workspace", value: value.filter, onChange: event => value.setFilter(event.target.value), children: [
    (0, A.jsx)("option", { value: "all", children: zh ? "所有对话" : "All chats" }, "all"), (0, A.jsx)("option", { value: "none", children: zh ? "无工作区" : "No workspace" }, "none"),
    ...value.state.workspaces.map(item => (0, A.jsx)("option", { value: item.id, children: item.name }, item.id)),
  ] });
}

function KiEmptyHistory({ value, lang }) {
  const zh = lang === "zh-CN";
  return (0, A.jsxs)("div", { children: [
    (0, A.jsx)("p", { role: "status", children: value.filter === "none"
      ? (zh ? "没有未分配工作区的对话。" : "No chats outside workspaces.")
      : (zh ? "该工作区暂无对话。" : "No chats in this workspace.") }),
    (0, A.jsx)("button", { type: "button", className: "ki-show-all", children: zh ? "显示所有对话" : "Show all chats",
      onClick: () => { value.setFilter("all"); document.querySelector(".ki-history-filter")?.focus(); } }),
  ] });
}
