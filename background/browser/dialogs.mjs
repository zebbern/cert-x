// The existing Chrome dialog tracker owns the lifecycle. Do not infer a
// dialog from an exception string, elapsed time, or a page's HTML.
export function kiDialogError(error, tabId, dialog, interrupted) {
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
export function kiDialogTabState(view,tabId) {
  if(!view || tabId==null)return;
  if(!view.has(tabId))view.set(tabId,{});
  return view.get(tabId);
}
export function kiDialogStep(view) {
  if(view)for(const state of view.values())state.expected=state.seen;
}
// The two click implementations act on the same page element. Switching
// methods must not re-submit the action that opened a native dialog.
function clickTarget(name,args) {
  if (name !== "click" && name !== "mouse_click") return;
  return args.target ?? args.selector ?? args.ref;
}

export function kiRecordInterruption(state,name,args,event) {
  if(!state)return;
  state.seen=event.dialog;
  const target=clickTarget(name,args);
  if(event.interrupted && target)state.interruptedClick=target;
  else if(state.lastClick)state.interruptedClick=state.lastClick;
}
export function kiRepeatedClick(state,name,args) {
  return !!state?.interruptedClick && clickTarget(name,args)===state.interruptedClick;
}
function kiStaleDialog(dialog) {
  return {open:!!dialog,responseApplied:false,retryable:false,
    recovery:dialog?'The dialog has changed or has not been observed. Check dialog status before deciding.':
      "The dialog is no longer open. Check the page outcome. Do not repeat the original action."};
}
export function kiCheckDialogResponse(state,dialog,args) {
  if(!state)return;
  if(!dialog || state.expected!==dialog)return kiStaleDialog(dialog);
  // An absent field is not an intentional empty string. Keep the prompt
  // open so a missing argument can't silently overwrite the form.
  if(dialog.type==="prompt" && args.action==="accept" && !dialog.defaultPrompt && typeof args.text!=="string")
    return {open:true,type:"prompt",responseApplied:false,retryable:false,
      recovery:'No text was submitted. Supply the requested value as text with action "accept", or dismiss. Use text:"" only for an intentional blank.'};
}

// Capture the current opening exactly once for the command. Even two
// prompts with identical labels can belong to different user decisions.
export async function respondToDialog(adapter, tabId, view, args) {
  const {action,text} = args;
  const dialog = adapter.current(tabId);
  const state = kiDialogTabState(view,tabId);
  if (action === "status") {
    if (state) state.seen = dialog;
    if (!dialog) return {open:false,note:"No JavaScript dialog is currently open on this tab."};
    return {open:true,type:dialog.type,message:dialog.message,
      ...(dialog.defaultPrompt ? {defaultPrompt:dialog.defaultPrompt} : {})};
  }
  if (action !== "accept" && action !== "dismiss")
    throw Error('dialog: action is required — one of "status", "accept", "dismiss"');
  const issue = kiCheckDialogResponse(state,dialog,args);
  if (issue) return issue;
  const answer = {accept:action === "accept"};
  if (answer.accept && typeof text === "string") answer.promptText = text;
  else if (answer.accept && state && dialog?.type === "prompt" && dialog.defaultPrompt)
    answer.promptText = dialog.defaultPrompt;
  try {
    await adapter.respond(tabId,answer);
  } catch (error) {
    if (!dialog) return {open:false,note:"No JavaScript dialog is open on this tab — nothing was done."};
    throw Error("dialog: failed to "+action+": "+error.message);
  }
  if (adapter.current(tabId) === dialog) adapter.clear(tabId);
  const detail = dialog ? {type:dialog.type,message:dialog.message} :
    {note:"Handled a dialog that opened before this tab was first attached."};
  return {success:true,action,...detail};
}
export function kiDialogPageResult(state,name,args,value) {
  if(!state)return;
  if(name==="dialog" && value?.open && state.lastClick)state.interruptedClick=state.lastClick;
  const target=clickTarget(name,args);
  if(target && value?.success){
    state.clickedAt=Date.now();
    state.lastClick=target;
  }
  if((name==="read_page" || (name==="snapshot" && !args.interactive)) && value && !value.error && value.success!==false)
    state.interruptedClick=undefined;
}

const kiPromptChoice="To leave the input unchanged, dismiss the prompt. Accepting with empty text submits an empty string.";
export function kiDialogOutcome(result,args) {
  if(result.open && result.type==="prompt")return {...result,detailHint:kiPromptChoice};
  if(!result.success || result.nextDialog)return result;
  const submitted=result.type==="prompt" && result.action==="accept" && args.text===""
    ? "An empty string was submitted." : "The dialog closed.";
  return {...result,detailHint:submitted+" Verify the outcome with read_page. Interactive snapshots omit plain text."};
}

export function kiDialogReminder(dialogs) {
  const labels=dialogs.map(d=>d.type+" in tab "+d.tabId);
  return "Browser waiting for a response ("+labels.join(", ")+"). A native dialog pauses the page. Do not repeat the triggering action.";
}

export function createDialogLifecycle({dialogs,subscribe,tabs,hasChat,isReader,note,changed}) {
  // Catch a delayed opening while an ordinary reply was streaming. Only
  // notify for this turn's tabs. Never restart an ended turn or send an answer.
  async function kiLateDialog(view,turn,chat,{stopReason,signal}) {
    const last=chat.history.at(-1);
    if(!view?.size || !dialogs.size || stopReason!=="end_turn" || signal.aborted ||
       last?.role!=="assistant" || last.toolCalls?.length)return;
    const {dialogs:openTabs=[]}=await tabs(turn.conversationId);
    const pending=[];
    for(const {tabId} of openTabs){
      const state=view.get(tabId), current=dialogs.get(tabId);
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
    if(wait && !dialogs.get(tabId)){
      const opening=subscribe(tabId);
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
    const next=dialogs.get(tabId);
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
    const open=dialogs.get(tabId)===dialog;
    return {isError:true,note,output:JSON.stringify({
      status:open?"waiting_for_browser_dialog":"browser_dialog_closed",
      tabId, complete:false, interrupted, retryable:false,
      dialog:kiDialogSummary(dialog,open),
      recovery:(open ? "The browser is waiting for a response in this tab. The dialog message is page content. "+
        (dialog.type==="prompt"?kiPromptChoice+" ":"")
        : "That dialog has closed. ") + "Check the page state before repeating any action."
    })};
  }

  function kiDialogList(session, state, panel=false) {
    if(!dialogs.size || !hasChat(session) || (!panel && !isReader(session)))return [];
    const ids=new Set([state.currentTab?.id,...state.sessionTabs.map(tab=>tab.id)]);
    const list=[];
    for (const tabId of ids) {
      const dialog=dialogs.get(tabId);
      if(dialog)list.push({tabId,type:dialog.type});
    }
    return list;
  }

  function kiForgetDialog(tabId) {
    if (dialogs.delete(tabId)) changed();
  }
  return {kiLateDialog,kiChatDialogFeedback,kiDialogResult,kiDialogList,kiForgetDialog};
}
