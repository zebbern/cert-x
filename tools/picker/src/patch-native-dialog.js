const fs=require("node:fs"),path=require("node:path");

module.exports=function patchNativeDialog(worker,swap){
  const patch=(before,after)=>{ worker=swap(worker,before,after); };
  const source=fs.readFileSync(path.join(__dirname,"ki-native-dialog.js"),"utf8");
  patch("function g(e){return u.get(e)}",source+"\nfunction g(e){return u.get(e)}");
  // Preserve Chrome's tracker, its cancellation paths and the original
  // errors for non-chat callers. Opening, closing, tab removal and detach
  // all come from the same source of truth.
  patch("u.set(e.tabId,r);let i=d.get(e.tabId)", "u.set(e.tabId,r);kiDialogChanged();let i=d.get(e.tabId)");
  patch('t===\x60Page.javascriptDialogClosed\x60&&(u.delete(e.tabId),m(e.tabId))',
    't===\x60Page.javascriptDialogClosed\x60&&(kiForgetDialog(e.tabId),m(e.tabId))');
  patch("chrome.tabs.onRemoved.addListener(e=>{u.delete(e),m(e)})",
    "chrome.tabs.onRemoved.addListener(e=>{kiForgetDialog(e),m(e)})");
  patch("e.tabId&&(u.delete(e.tabId),m(e.tabId))","e.tabId&&(kiForgetDialog(e.tabId),m(e.tabId))");
  patch("function v(e){u.delete(e),m(e)}","function v(e){kiForgetDialog(e),m(e)}");
  // Keep identities inside the turn, never in provider-supplied arguments.
  patch("async function tF(e){let t=e.skills", 'async function tF(e){const kiView=(e.profile??"main")==="main"?new Map():null;let t=e.skills');
  patch("BP(e.conversationId,n,t,{...e.onChildEvent", "BP(e.conversationId,n,t,{kiView,...e.onChildEvent");
  patch("kiBefore:async()=>{await kiGate", "kiBefore:async()=>{kiDialogStep(kiView);await kiGate");
  patch("afterStep:async()=>{await p?.afterStep()}",
    "afterStep:async()=>{await p?.afterStep()},shouldContinueAfterStop:stop=>kiLateDialog(kiView,e,n,stop)");
  patch("kP(i,a,e,!!kiCards.length)", "kP(i,a,e,!!kiCards.length,r?.kiView)");
  patch("function kP(e,t,n,kiChatReader){", "function kP(e,t,n,kiChatReader,kiView){");
  patch("name=`dialog`;async execute(e){let t=e.action", "name=`dialog`;async execute(e,view){let t=e.action");
  patch("let r=g(n);if(t===`status`)return r?",
    'let r=g(n);const state=kiDialogTabState(view,n);if(state&&t==="status")state.seen=r;if(t===`status`)return r?');
  patch("let i=t===`accept`,a=i&&typeof e.text",
    'const issue=kiCheckDialogResponse(state,r,e);if(issue)return issue;let i=t===`accept`,a=i&&typeof e.text');
  // Chrome sends an empty string if promptText is absent, even for a
  // prefilled prompt. Match pressing OK without editing the field.
  patch("{promptText:e.text}:{};try{await E(n,`Page.handleJavaScriptDialog`",
    '{promptText:e.text}:i&&state&&r?.type==="prompt"&&r.defaultPrompt?{promptText:r.defaultPrompt}:{};try{await E(n,`Page.handleJavaScriptDialog`');
  patch("return v(n),await ke(n),{success:!0,action:t","return g(n)===r&&v(n),await ke(n),{success:!0,action:t");
  patch("await kiPolicyRecheck(i[KI_POLICY_CONTEXT]);let c=await kiBrowserAgentResult(e,o,await r.execute(",
    'await kiPolicyRecheck(i[KI_POLICY_CONTEXT]);const kiState=kiDialogTabState(kiView,u);'+
    'if(kiRepeatedClick(kiState,e,o))return{output:JSON.stringify({success:false,retryable:false,recovery:"This click already opened a dialog. Check the result with read_page. Interactive snapshots omit plain text."}),isError:true};'+
    'let c=await kiBrowserAgentResult(e,o,e==="dialog"?await r.execute(o,kiView):await r.execute(');
  patch("let r=g(e);if(r&&!Te.has(t))throw Error(", "const kiDialogTab=e;let r=g(e);if(r&&!Te.has(t))throw kiDialogError(Error(");
  patch('first.\x60);let i,a=new Promise((e,n)=>{i=setTimeout','first.\x60),kiDialogTab,r,false);let i,a=new Promise((e,n)=>{i=setTimeout');
  patch("s=o?o.promise.then(e=>{throw Error(","s=o?o.promise.then(e=>{throw kiDialogError(Error(");
  patch('to continue.\x60)}):null;try{return await Promise.race([',
    'to continue.\x60),kiDialogTab,e,true)}):null;try{return await Promise.race([');
  patch("await DP(c,{selfBounded:t.selfBoundedOutput})}catch(t){return",
    'kiDialogPageResult(kiState,e,o,c),await DP(kiState&&e==="dialog"?kiDialogOutcome(kiChatReader?await kiChatDialogFeedback(c,u,a.action,i.signal,kiState):c,a):c,{selfBounded:t.selfBoundedOutput})}catch(t){'+
    'if(t?.kiNativeDialog){kiRecordInterruption(kiDialogTabState(kiView,t.kiNativeDialog.tabId),e,a,t.kiNativeDialog);if(kiChatReader)return kiDialogResult(t)}return');
  // Keep isError for incomplete commands. The typed receipt already explains
  // the pause, so don't prefix it with the generic execution-failed banner.
  patch("function yA(e){let t=bA(e);","function yA(e){if(e.note===kiDialogNote)return bA({...e,isError:false});let t=bA(e);");
  patch("async function fF(e){let t=Tt(e)", "async function fF(e,kiPanel=false){let t=Tt(e)");
  patch("return{currentTab:n,sessionTabs:r}}var pF=",
    "const state={currentTab:n,sessionTabs:r};if(u.size)state.dialogs=kiDialogList(e,state,kiPanel);return state}var pF=");
  patch('return t.push(\x60This is the live state and supersedes',
    'if(e.dialogs?.length)t.push(kiDialogReminder(e.dialogs));return t.push(\x60This is the live state and supersedes');
  patch('case "KI_CHAT_CHOICE":','case "KI_NATIVE_DIALOG_STATE":'+
    'if(t.id!==chrome.runtime.id||t.url?.split("?")[0]!==chrome.runtime.getURL("pages/sidepanel.html")){n({error:"forbidden"});break}'+
    'n({dialogs:u.size&&UI.has(e.session)?(await fF(e.session,true)).dialogs||[]:[]});break;case "KI_CHAT_CHOICE":');
  return worker;
};
