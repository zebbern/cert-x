// Remove the vendor event clients and their callers from the prebuilt inputs.
// cert-x's local tool counts, conversation history and failure details are separate.
module.exports = function stripVendorAnalytics(panel, worker, swap, replaceSpan) {
  const cutPanel = (from, until, text) => { panel = replaceSpan(panel, from, until, text); };
  const cutWorker = (from, until, text) => { worker = replaceSpan(worker, from, until, text); };
  const dropPanel = text => { panel = swap(panel, text, ""); };
  const dropWorker = text => { worker = swap(worker, text, ""); };

  // The panel sent events to the worker and included a second copy of the SDK.
  cutPanel('var YC=`', 'ww=`diag:failures`', 'var ');
  cutPanel('async function Ow(){', 'var kw=`LOGIN_WALL_DIAG`');
  cutPanel('var Pw=`TELEMETRY_EVENT`', 'var Ww=(0,_.memo)');
  cutWorker('var qs=`', 'function rc(e){let t=e?.userId');
  cutWorker('async function ic(){try{let e=await Bs()', 'var pc=`pages/sidepanel.html`');
  cutWorker('async function wl(){', 'var Tl=`LOGIN_WALL_DIAG`');

  // Copy used to report a chat ID on the third click. Keep normal copy feedback.
  cutPanel('function SC(e){let t=e?.required', 'var CC={baseUrl:');
  for (const prop of ['chatId:Hr??void 0,turnSelect:', 'chatId:u,turnSelect:', 'chatId:u,turnId:', 'chatId:i,turnId:'])
    panel = swap(panel, prop, prop.split(',')[1]);
  panel = swap(panel, 'c,p,u,d?void 0:f,b.get(e.item.id)', 'c,p,d?void 0:f,b.get(e.item.id)');
  panel = swap(panel, 'function hO(e,t,n,r,i,a,o,s,c,l,u,d,f,p)', 'function hO(e,t,n,r,i,a,o,s,c,l,d,f,p)');
  cutPanel(',[d,p]=(0,_.useState)(!1),h=(0,_.useRef)(null);h.current??=SC()', ';let g=xC(e,t)');
  cutPanel('i&&h.current?.()===!0&&(Iw(', '},"aria-label":c(`msg.copyAria`)');
  panel = swap(panel, 'l||d?`wb-mini-action on`', 'l?`wb-mini-action on`');
  cutPanel('children:d?(0,A.jsxs)(A.Fragment,{children:[(0,A.jsx)(Ae,', 'l?(0,A.jsxs)(A.Fragment,{children:[(0,A.jsx)(Ae,', 'children:');

  // Login and quick action events. Preserve the actions themselves.
  panel = swap(panel, 'let e=this.state.kind;if(this.state.kind===`awaitingPayment`', 'if(this.state.kind===`awaitingPayment`');
  dropPanel(',e.resume===void 0&&Iw(`webbridge_sidepanel_login_page_show`,{switching:r})');
  cutPanel('onAction:e=>{t(e),e.type===`notice`', 'onRunning:e=>{Vr.current=', 'onAction:t,');
  dropPanel('_t=()=>ve===`agent`?`distill`:`record`,');
  dropPanel('Cn=(0,_.useRef)(`typed`),');
  dropPanel('Cn.current=`button`,');
  dropPanel('Cn.current=`post_save`,');
  cutPanel(',Ba=La.length>0;', 'let Va=za.length>0?', ';');
  // Remaining events are single calls with flat parameter objects in comma expressions.
  panel = panel.replace(/Iw\(`webbridge_sidepanel_\w+`,\{[^{}]*\}\),/g, '')
    .replace(/,?Iw\(`webbridge_sidepanel_\w+`,\{[^{}]*\}\)(?=\})/g, '');

  // Opening the panel no longer needs per-window entry attribution.
  dropWorker(',mc=()=>chrome.sidePanel');
  cutWorker('var gc=new Set,_c=new Map;', 'var bc=[{id:`zebbern-code`',
    'async function vc(e){try{return await chrome.sidePanel.open({windowId:e}),!0}catch(r){console.warn(`[sidepanel] open failed for window`,e,r);return!1}}');
  worker = worker.replace(/\bvc\(([\w.]+),`(?:context_menu|selection_explain|selection_bar)`\)/g, 'vc($1)');
  dropWorker('yc(),');
  dropWorker('var zI=()=>!1;function BI(e){zI=e}');
  dropWorker('BI(()=>XB.isConnected()),');
  cutWorker('n.reuse!==!0&&M(`webbridge_sidepanel_send`', '_L(t,n.text,n.attachments');
  dropWorker('n&&M(`webbridge_sidepanel_quick_action_run`,{action:`compact`,outcome:`started`}),');
  panel = swap(panel, 'compact:(e,t)=>f.post({kind:`compact`,instruction:e,viaQuickAction:t})', 'compact:e=>f.post({kind:`compact`,instruction:e})');
  panel = swap(panel, 'ai.compact(n||void 0,!0)', 'ai.compact(n||void 0)');
  worker = swap(worker, 'function TL(e,t,n=!1)', 'function TL(e,t)');
  dropWorker(',n.viaQuickAction===!0');

  // Keep the chat's turn lifecycle and context usage, drop the analytics-only rollup.
  cutWorker('modelId:void 0,steps:0,usage:sf(),toolNames:', 'sawToolResult:!1,finish:');
  dropWorker(',trackId:void 0,responseModel:void 0');
  dropWorker('u.modelId=g.modelId,');
  dropWorker('u.modelId=n.modelId,');
  cutWorker('if(t.type===`tool.call`&&(GI.set(t.toolCallId,e.session),u.toolNames', 't.type===`step.end`&&t.usage){let n=of(t.usage)',
    'if(t.type===`tool.call`)GI.set(t.toolCallId,e.session);if(t.type===`tool.result`)u.sawToolResult=!0;if(');
  dropWorker('u.trackId=await nE(e.session,l),');
  cutWorker('M(`webbridge_sidepanel_turn_end`', 'X(`runTurn DONE session=`');

  // Selection and sign-in events, including time-to-first-token observers.
  cutWorker('var DR=`telemetry_selection_card_signin_at`', 'function AR(e){');
  cutWorker('function vz(e){switch(e){case`timeout`', 'async function bz(e,t){');
  dropWorker(';n&&e.done!==void 0&&yz(e.done)');
  dropWorker('c.done!==void 0&&yz(c.done),');
  cutWorker('function Wz(e,t){let n=crypto.randomUUID()', 'async function Gz(e={})');
  cutWorker('if(e?.type===`SELECTION_ACTION_CLICK`)', 'if(e?.type===`OPEN_EXTENSION_SETTINGS`)');
  dropWorker('r===`SELECTION_ACTION_CLICK`||');
  dropWorker('OR(),');
  cutWorker('M(`webbridge_sidepanel_upgrade_dialog`,{stage:`selectionQuota`,outcome:`confirm`', 'eB();return}if(g.kind===`follow-up`)');
  cutWorker('M(`webbridge_sidepanel_selection_card_handoff`', 'let t=s,a=u,o=e=>');
  worker = swap(worker, 'let e=Date.now(),t;f?.abort', 'f?.abort');
  dropWorker('e!==`signed-out`&&t?.finish(e,Mz(n.signal.reason)),');
  worker = worker.replaceAll(',e===`quota`&&M(`webbridge_sidepanel_upgrade_dialog`,{stage:`selectionQuota`,outcome:`shown`})', '');
  cutWorker('t=Wz(`translate`', 'cardId:i,quote:m,mode:`translate`', 'Yz({');
  dropWorker('t?.text(e),');
  dropWorker('t&&t.failureFallback(PE(e).cls),');
  worker = swap(worker, 'let v=Date.now(),y=$P(g.excerpt,_)', 'let y=$P(g.excerpt,_)');
  cutWorker(',M(`webbridge_sidepanel_selection_card_open`', ';let x=s;if(g.explain===');
  worker = swap(worker, 'let S,C=e=>{c.explain.finished=', 'let C=e=>{c.explain.finished=');
  dropWorker(',S?.finish(e,Mz(a.signal.reason))');
  cutWorker('S=Wz(`explain`', 'cardId:i,quote:x,signal:', 'Yz({');
  dropWorker('S?.text(e),');
  dropWorker('S?.failureFallback(PE(e).cls),');
  dropWorker('e.onFailure?.(r.cls),');
  cutWorker('turnId:e.requestId??crypto.randomUUID(),...e.observeRequest', 'selection:i,profile:e.mode===', 'turnId:crypto.randomUUID(),');

  // The old model wrapper generated correlation headers, hashed prompts and
  // stored a second log. Keep the provider's language and context headers.
  cutWorker('function Xw(e,t=globalThis.fetch)', 'var Zw=[`claude-3-`');
  cutWorker('var zT=`X-Msh-Track-Id`', 'var rE=class extends Od');
  for (const client of ['B', 'Yw']) {
    worker = swap(worker, '...e.observeRequest?{clientFactory:t=>new ' + client +
      '({apiKey:t.apiKey??e.apiKey,baseURL:e.baseUrl,defaultHeaders:t.headers,dangerouslyAllowBrowser:!0,fetch:Xw(e.observeRequest)})}:{}', 'defaultHeaders:e.defaultHeaders');
  }
  cutWorker('let t=tE(RT({route:e.route,', 'n=e.authResolver,kiModel=', 'let t=RT(e),');
  worker = swap(worker, 'function DF(e,t,n,r=`agent`,i,a)', 'function DF(e,t,r=`agent`,i)');
  dropWorker('...a?{observeRequest:a}:{},');
  cutWorker('trackContext:{kind:`chat`,conversationId:t', '...e.maxContextTokens===void 0?{}:{maxContextTokens:e.maxContextTokens},...s||',
    '...s?{defaultHeaders:{...await Fc(),...e.contextLengthHeaderTokens===void 0?{}:{[ql]:String(e.contextLengthHeaderTokens)}}}:{},');
  worker = swap(worker, 'let t={traceId:WT(),messageId:e.turnId},n=await DF(e.selection,e.conversationId,t,e.profile,e.quickTranslateFormat,e.observeRequest)',
    'let n=await DF(e.selection,e.conversationId,e.profile,e.quickTranslateFormat)');
  dropWorker(',{traceId:WT(),messageId:crypto.randomUUID()}');
  dropWorker('let a={kind:n,conversationId:r,traceId:WT()};');
  worker = worker.replaceAll(',trackContext:a', '').replace(/,`recording-(?:distill|distill-skill|enrich)`(?=\))/g, '');
  worker = swap(worker, 'function fD(e,t,n){', 'function fD(e,t){');
  worker = swap(worker, 'pD(r,t,n,e)', 'pD(r,t)');
  worker = swap(worker, 'function pD(e,t,n,r){', 'function pD(e,t){');

  for (const source of [panel, worker]) {
    if (/webbridge_sidepanel_|gator\.volces\.com|X-MCS-AppKey|TELEMETRY_EVENT|llmTrackLog|X-Msh-Track-Id|observeRequest/.test(source))
      throw Error("Vendor analytics still present in a generated bundle");
  }
  return { panel, worker };
};
