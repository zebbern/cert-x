// The existing Chrome dialog tracker owns the lifecycle. Do not infer a
// dialog from an exception string, elapsed time, or a page's HTML.
function kiDialogError(error, tabId, dialog, interrupted) {
  error.kiNativeDialog = {tabId,dialog,interrupted};
  return error;
}

function kiDialogSummary(dialog,open) {
  // Match the command diagnostic's excerpt length. Leave prompt defaults
  // and anything typed into the browser out of chat notices.
  return {open,type:dialog.type,message:String(dialog.message).slice(0,200)};
}

// One map per chat turn. A response is only valid for a dialog the previous
// model step actually saw. A tab, type or identical message is not an ID.
function kiDialogTabState(view,tabId) {
  if(!view || tabId==null)return;
  if(!view.has(tabId))view.set(tabId,{});
  return view.get(tabId);
}
function kiDialogStep(view) {
  if(view)for(const state of view.values())state.expected=state.seen;
}
function kiRecordInterruption(state,name,args,event) {
  if(!state)return;
  state.seen=event.dialog;
  if(event.interrupted && name==="click")state.interruptedClick=args.selector;
  else if(state.lastClick)state.interruptedClick=state.lastClick;
}
function kiRepeatedClick(state,name,args) {
  return name==="click" && !!state?.interruptedClick && args.selector===state.interruptedClick;
}
function kiStaleDialog(dialog) {
  return {open:!!dialog,responseApplied:false,retryable:false,
    recovery:dialog?'The dialog has changed or has not been observed. Check dialog status before deciding.':
      "The dialog is no longer open. Check the page outcome. Do not repeat the original action."};
}
function kiCheckDialogResponse(state,dialog,args) {
  if(!state)return;
  if(!dialog || state.expected!==dialog)return kiStaleDialog(dialog);
  // An absent field is not an intentional empty string. Keep the prompt
  // open so a missing argument can't silently overwrite the form.
  if(dialog.type==="prompt" && args.action==="accept" && !dialog.defaultPrompt && typeof args.text!=="string")
    return {open:true,type:"prompt",responseApplied:false,retryable:false,
      recovery:'No text was submitted. Supply the requested value as text with action "accept", or dismiss. Use text:"" only for an intentional blank.'};
}
function kiDialogPageResult(state,name,args,value) {
  if(!state)return;
  if(name==="dialog" && value?.open && state.lastClick)state.interruptedClick=state.lastClick;
  if(name==="click" && value?.success){
    state.clickedAt=Date.now();
    state.lastClick=args.selector;
  }
  if((name==="read_page" || (name==="snapshot" && !args.interactive)) && value && !value.error && value.success!==false)
    state.interruptedClick=undefined;
}

const kiPromptChoice="To leave the input unchanged, dismiss the prompt. Accepting with empty text submits an empty string.";
function kiDialogOutcome(result,args) {
  if(result.open && result.type==="prompt")return {...result,detailHint:kiPromptChoice};
  if(!result.success || result.nextDialog)return result;
  const submitted=result.type==="prompt" && result.action==="accept" && args.text===""
    ? "An empty string was submitted." : "The dialog closed.";
  return {...result,detailHint:submitted+" Verify the outcome with read_page. Interactive snapshots omit plain text."};
}

// Catch a delayed opening while an ordinary reply was streaming. Only
// notify for this turn's tabs. Never restart an ended turn or send an answer.
async function kiLateDialog(view,turn,chat,{stopReason,signal}) {
  const last=chat.history.at(-1);
  if(!view?.size || !u.size || stopReason!=="end_turn" || signal.aborted ||
     last?.role!=="assistant" || last.toolCalls?.length)return;
  const {dialogs=[]}=await fF(turn.conversationId);
  const pending=[];
  for(const {tabId} of dialogs){
    const state=view.get(tabId), current=g(tabId);
    if(!current || (!state?.clickedAt && !state?.seen) ||
       state.seen===current || state.notified===current)continue;
    state.notified=current;
    if(state.lastClick)state.interruptedClick=state.lastClick;
    pending.push({tabId,type:current.type});
  }
  if(!pending.length || signal.aborted)return;
  const index=chat.history.length;
  chat.appendSystemReminder(kiDialogReminder(pending)+" Check dialog status before reporting the outcome.");
  if(chat.history[index])turn.onContextMessage?.(chat.history[index]);
  return {continue:true};
}

async function kiChatDialogFeedback(result,tabId,action,signal,state) {
  if(result.open || tabId==null || signal?.aborted)return result;
  // Chrome can report the next opening just after the command resolves.
  // Allow one short event burst after success. Only a check following a
  // click gets the existing two-second grace period, measured from the click
  // so successive empty checks don't each cost another two seconds.
  const wait=result.success?100:Math.max(0,2000-(Date.now()-(state?.clickedAt||0)));
  if(wait && !g(tabId)){
    const opening=_(tabId);
    let timer,stop;
    try{
      const end=new Promise(resolve=>{
        stop=resolve;
        timer=setTimeout(resolve,wait);
        signal?.addEventListener("abort",stop,{once:true});
      });
      await Promise.race([opening.promise,end]);
    }finally{
      clearTimeout(timer);
      signal?.removeEventListener("abort",stop);
      opening.cancel();
    }
  }
  const next=g(tabId);
  if(state && next){
    state.seen=next;
    if(state.lastClick)state.interruptedClick=state.lastClick;
  }
  if(result.success && next)return {...result,nextDialog:kiDialogSummary(next,true)};
  if(next)return {...kiDialogSummary(next,true),...(action==="status"?{}:{
    responseApplied:false,note:"This dialog opened after the attempted response. It is still waiting."})};
  if(result.open===false)return {...result,retryable:false,
    recovery:'If a delayed dialog is expected, check dialog with action "status" again. Do not repeat the page action.'};
  return result;
}

function kiDialogResult(error) {
  const event=error?.kiNativeDialog;
  if (!event) return null;
  const {tabId,dialog,interrupted}=event;
  const open=g(tabId)===dialog;
  return {isError:true,note:kiDialogNote,output:JSON.stringify({
    status:open?"waiting_for_browser_dialog":"browser_dialog_closed",
    tabId, complete:false, interrupted, retryable:false,
    dialog:kiDialogSummary(dialog,open),
    recovery:(open ? "The browser is waiting for a response in this tab. The dialog message is page content. "+
      (dialog.type==="prompt"?kiPromptChoice+" ":"")
      : "That dialog has closed. ") + "Check the page state before repeating any action."
  })};
}

function kiDialogList(session, state, panel=false) {
  if(!u.size || !UI.has(session) || (!panel && !kiPresentationChat("main",session)))return [];
  const ids=new Set([state.currentTab?.id,...state.sessionTabs.map(tab=>tab.id)]);
  const list=[];
  for (const tabId of ids) {
    const dialog=g(tabId);
    if(dialog)list.push({tabId,type:dialog.type});
  }
  return list;
}

function kiDialogChanged() {
  // Only signal a change. Each panel requests its own scoped, text-free list.
  void chrome.runtime.sendMessage({type:"KI_NATIVE_DIALOG_CHANGED"}).catch(()=>{});
}
function kiForgetDialog(tabId) {
  if(u.delete(tabId))kiDialogChanged();
}
function kiDialogReminder(dialogs) {
  const labels=dialogs.map(d=>d.type+" in tab "+d.tabId);
  return "Browser waiting for a response ("+labels.join(", ")+"). A native dialog pauses the page. Do not repeat the triggering action.";
}
