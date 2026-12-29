function KiProviderWindow({ model, lang, warningsOnly=false }) {
  const [state,set] = _.useState(null), [dismissed,dismiss] = _.useState(null);
  const [now,tick] = _.useState(Date.now);
  const key = model && "ki_limits:"+model.connectionId;
  _.useEffect(()=>{
    if (!key) return;
    let live=true, changed=false;
    const sync = value=>{if (live) {set({key,value}); tick(Date.now());}};
    const onChange=(changes,area)=>{
      if (area==="session" && changes[key]) { changed=true; sync(changes[key].newValue); }
    };
    chrome.storage.onChanged.addListener(onChange);
    chrome.storage.session.get(key).then(data=>{ if (!changed) sync(data[key]); });
    return ()=>{ live=false;chrome.storage.onChanged.removeListener(onChange); };
  },[key]);
  const snapshot = state?.key===key ? state?.value : null;
  const rows=snapshot?.rows.filter(row=>!row.reset||row.reset>now) || [];
  const waiting=snapshot?.waitUntil>now;
  const end=Math.min(...rows.map(row=>row.reset||Infinity),waiting?snapshot.waitUntil:Infinity);
  _.useEffect(()=>{
    if (!Number.isFinite(end)) return;
    // setTimeout uses a signed 32-bit delay. Recheck a distant reset later.
    const timer=setTimeout(()=>tick(Date.now()), Math.min(end-now+1,2147483647));
    return ()=>clearTimeout(timer);
  },[end,now]);
  if(!snapshot || (!rows.length && !waiting)) return null;
  // Keep ordinary counts in the picker. Surface the last tenth in chat
  // so the user can finish a turn before the window runs out.
  if (warningsOnly && (dismissed===snapshot.at || (!waiting &&
        !rows.some(r=>r.remaining===0 || r.limit && r.remaining/r.limit<=.1)))) return null;
  const zh=lang==="zh-CN";
  const time=stamp=>new Date(stamp).toLocaleString(lang,{hour:"numeric",minute:"2-digit",second:"2-digit",
    ...(new Date(stamp).toDateString()===new Date(now).toDateString()?{}:{month:"short",day:"numeric"})});
  const lines=rows.map(row=>{
    const unit=row.unit==="tokens"?(zh?"令牌":"tokens"):(zh?"请求":"requests");
    return (zh?"剩余 ":"")+row.remaining.toLocaleString(lang)+(row.limit?"/"+row.limit.toLocaleString(lang):"")+" "+unit+
      (zh?"":" left")+(row.reset?(zh?" · 重置于 ":" · resets ")+time(row.reset):"");
  });
  if (waiting) lines.push((zh?"请于以下时间重试 ":"Retry after ")+time(snapshot.waitUntil));
  return A.jsxs("div",{className:"ki-chat-limit",role:"status",children:[
    A.jsx("span",{children:lines.join(" · ")+(zh?" · 更新于 ":" · as of ")+time(snapshot.at)}),
    warningsOnly && A.jsx("button",{type:"button","aria-label":zh?"忽略":"Dismiss limit notice",onClick:()=>dismiss(snapshot.at),children:"×"})
  ]});
}

function KiRetryModel({ items, session, lang, models, current, connections, retry, busy, enabled }) {
  const [pending,setPending]=_.useState(false), [issue,report]=_.useState("");
  const notice=items.at(-1);
  if (!enabled || busy || !session || notice?.kind!=="notice" || notice.level!=="error" || notice.action!=="retry") return null;
  const target=kiFallbackModel(models,current);
  if (!target) return null;
  const zh=lang==="zh-CN", provider=connections.find(c=>c.id===target.connectionId)?.label;
  const label=[provider,target.modelId].filter(Boolean).join(" · ");
  async function run(){
    setPending(true); report("");
    try {
      await KiRememberModel(session,target);
      await retry();
    } catch { report(zh?"无法切换模型。":"Couldn’t change the model."); }
    finally {setPending(false);}
  }
  return A.jsxs("div",{className:"ki-chat-retry",children:[
    A.jsx("button",{type:"button", onClick:run,disabled:pending,
      title:zh?"仅为当前对话切换模型并重试":"Switch models for this chat and resend the failed turn",
      children:(zh?"重试 · ":"Retry with ")+label}),
    issue && A.jsx("span",{role:"alert",children:issue})
  ]});
}
