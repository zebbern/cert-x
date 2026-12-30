const test=require("node:test"), assert=require("node:assert/strict");
const {kiSeparatePage}=require("../../../background/browser/reading.mjs");
const dialogs=require("../../../background/browser/dialogs.mjs");
function fixture(){
  const ctx={...dialogs,u:new Map()};
  return Object.assign(ctx,dialogs.createDialogLifecycle({
    dialogs:ctx.u, subscribe:id=>ctx.subscribe(id), tabs:id=>ctx.tabs(id),
    hasChat:id=>id==="club", isReader:id=>id==="club", note:"dialog"
  }));
}
test("only actual Chrome events supply a dialog result, with no default text or prompt response",()=>{
  const f=fixture(), dialog={type:"prompt",message:"Enter your meeting time",defaultPrompt:"Not needed"};
  const error=Error("Native prompt");
  f.u.set(21,dialog);
  assert.equal(f.kiDialogResult(error),null);
  const result=f.kiDialogResult(f.kiDialogError(error,21,dialog,true));
  const state=JSON.parse(result.output);
  assert.equal(state.dialog.open,true);
  assert.equal(state.tabId,21);
  assert.equal(state.dialog.type,"prompt");
  assert.equal(state.dialog.message,dialog.message);
  assert.equal(state.interrupted,true);
  assert.equal(state.complete,false);
  assert.equal(state.retryable,false);
  assert.match(state.recovery,/dismiss.*empty/i);
  assert.ok(!result.output.includes(dialog.defaultPrompt));
  f.u.set(21,{type:"alert",message:"Next message"});
  assert.equal(JSON.parse(f.kiDialogResult(error).output).dialog.open,false,"Do not claim an old prompt is still open");
});
test("dialog reminders include only current conversation tabs and never interpolate page text",()=>{
  const f=fixture();
  f.u.set(1,{type:"confirm",message:"Choose OK",defaultPrompt:"not part of a reminder"});
  f.u.set(2,{type:"alert",message:"another tab"});
  const snapshot={currentTab:{id:1},sessionTabs:[{id:1},{id:3}]};
  assert.deepEqual(JSON.parse(JSON.stringify(f.kiDialogList("club",snapshot))),[{type:"confirm",tabId:1}]);
  assert.equal(f.kiDialogList("other",snapshot).length,0);
  f.u.delete(1);
  assert.equal(f.kiDialogList("club",snapshot).length,0);
});
test("an early dialog check or response points to status without replaying the page action",async()=>{
  const f=fixture();
  f.subscribe=()=>({promise:new Promise(()=>{}),cancel(){}});
  for(const note of ["No dialog open","Nothing was done"]){
    const result=await f.kiChatDialogFeedback({open:false,note},7);
    assert.equal(result.open,false);
    assert.equal(result.note,note);
    assert.equal(result.retryable,false);
    assert.match(result.recovery,/dialog.*status/i);
    assert.match(result.recovery,/do not repeat/i);
  }
});
test("idle status returns without starting a wait or subscribing to events",async()=>{
  const f=fixture();
  f.subscribe=()=>assert.fail("an idle status check must not wait");
  const reply=await f.kiChatDialogFeedback({open:false},7,"status",undefined,{});
  assert.equal(reply.open,false);
});
test("an interrupted click can't be repeated blindly or authorized by a same-batch result",()=>{
  const f=fixture(),view=new Map(),dialog={type:"confirm",message:"Reserve?"};
  f.u.set(7,dialog);
  const args={selector:"#join",snapshot:true};
  const state=f.kiDialogTabState(view,7);
  f.kiRecordInterruption(state,"click",args,{dialog,interrupted:true});
  assert.equal(state.expected,undefined);
  f.kiDialogStep(view);
  assert.equal(state.expected,dialog);
  f.u.delete(7);
  assert.equal(f.kiRepeatedClick(state,"click",{selector:"#join"}),true);
  f.kiDialogPageResult(state,"snapshot",{interactive:true},{tree:[]});
  assert.equal(f.kiRepeatedClick(state,"click",{selector:"#join"}),true);
  f.kiDialogPageResult(state,"read_page",{},{text:"Membership active"});
  assert.equal(f.kiRepeatedClick(state,"click",{selector:"#join"}),false);
  assert.equal(f.kiRepeatedClick(state,"click",{selector:"#other"}),false);
  assert.equal(f.kiRepeatedClick(f.kiDialogTabState(view,8),"click",args),false);
  assert.equal(f.kiRepeatedClick(f.kiDialogTabState(new Map(),7),"click",args),false);
});
test("a delayed dialog seen through status protects the last click just like an immediate dialog",()=>{
  const f=fixture(),state={};
  f.kiDialogPageResult(state,"click",{selector:"#reserve"},{success:true});
  f.kiDialogPageResult(state,"dialog",{action:"status"},{open:true});
  assert.equal(f.kiRepeatedClick(state,"click",{selector:"#reserve"}),true);
  const done=f.kiDialogOutcome({success:true,type:"prompt",action:"accept"},{text:""});
  assert.match(done.detailHint,/empty string/);
  assert.match(done.detailHint,/read_page/);
});
test("a late opening can interrupt an ordinary final reply once, only on the relevant tab",async()=>{
  const f=fixture(), view=new Map(), state=f.kiDialogTabState(view,7);
  const turn={conversationId:"club"}, messages=[];
  const history=[{role:"assistant",toolCalls:[]}];
  const chat={history,appendSystemReminder:text=>messages.push(text)};
  const stop=()=>f.kiLateDialog(view,turn,chat,{stopReason:"end_turn",signal:{aborted:false}});
  f.tabs=async()=>({dialogs:[{tabId:7,type:"alert"},{tabId:8,type:"prompt"}]});
  f.u.set(8,{type:"prompt",message:"Other tab"});
  assert.equal(await stop(),undefined);
  f.kiDialogPageResult(state,"click",{selector:"#join"},{success:true});
  f.u.set(7,{type:"alert",message:"Private text"});
  assert.equal((await stop()).continue,true);
  assert.equal(await stop(),undefined);
  assert.equal(messages.length,1);
  assert.match(messages[0],/alert in tab 7/);
  assert.doesNotMatch(messages[0],/Private text|tab 8/);
  assert.equal(f.kiRepeatedClick(state,"click",{selector:"#join"}),true);
  f.u.set(7,{type:"alert",message:"New message"});
  history[0].role="tool";
  assert.equal(await stop(),undefined);
  history[0].role="assistant";
  f.tabs=async()=>{f.u.delete(7);return {dialogs:[{tabId:7,type:"alert"}]}};
  assert.equal(await stop(),undefined);
});
test("a response identifies the next native dialog in the same tab without answering it",async()=>{
  const f=fixture(),done={success:true,type:"alert",action:"accept"};
  const prompt={type:"prompt",message:"Name the club",defaultPrompt:"Private draft"};
  f.u.set(8,prompt);
  const pending=Promise.withResolvers();
  let canceled=0;
  f.subscribe=tab=>{assert.equal(tab,7);return {promise:pending.promise,cancel(){canceled++}}};
  const receipt=f.kiChatDialogFeedback(done,7,"accept");
  f.u.set(7,prompt);
  pending.resolve(prompt);
  const result=await receipt;
  assert.equal(canceled,1);
  assert.equal(result.success,true);
  assert.equal(result.type,"alert");
  assert.deepEqual(JSON.parse(JSON.stringify(result.nextDialog)),{open:true,type:"prompt",message:prompt.message});
  assert.equal(f.u.get(7),prompt);
  const status={open:true,type:"prompt",message:prompt.message};
  assert.equal(await f.kiChatDialogFeedback(status,7,"status"),status);
  const late=await f.kiChatDialogFeedback({open:false},7,"accept");
  assert.equal(late.open,true);
  assert.equal(late.type,"prompt");
  assert.equal(late.responseApplied,false);
  assert.equal(f.u.get(7),prompt);
});
test("canceling a dialog check releases the Chrome listener immediately",async()=>{
  const f=fixture(), controller=new AbortController();
  let canceled=0;
  f.subscribe=()=>({promise:new Promise(()=>{}),cancel(){canceled++}});
  const receipt=f.kiChatDialogFeedback({open:false},7,"status",controller.signal,{clickedAt:Date.now()});
  controller.abort();
  await receipt;
  assert.equal(canceled,1);
});
test("a blocked command keeps its typed dialog receipt when another article opens in the same turn",()=>{
  const f=fixture(), dialog={type:"alert",message:"Waiting for OK."};
  f.u.set(7,dialog);
  const receipt=f.kiDialogResult(f.kiDialogError(Error("paused"),7,dialog,false));
  const value=JSON.parse(kiSeparatePage(receipt,7).output);
  assert.equal(value.status,"waiting_for_browser_dialog");
  assert.equal(value.interrupted,false);
  assert.equal(value.dialog.open,true);
  f.u.clear();
  assert.equal(f.kiDialogList("club",{currentTab:{id:7},sessionTabs:[]}).length,0);
});

test("changing click method cannot repeat a dialog action before the result is read",()=>{
  const f=fixture(),event={dialog:{type:"alert",message:"Weekend hours"},interrupted:true};
  for(const [initial,repeat] of [["click","mouse_click"],["mouse_click","click"],["mouse_click","mouse_click"]]) {
    const state={};
    f.kiRecordInterruption(state,initial,{selector:"@e1"},event);
    assert.equal(f.kiRepeatedClick(state,repeat,{selector:"@e1"}),true,initial+" to "+repeat);
    assert.equal(f.kiRepeatedClick(state,repeat,{selector:"@e2"}),false);
    assert.equal(f.kiRepeatedClick(state,repeat,{ref:"@e1"}),true);
    assert.equal(f.kiRepeatedClick(state,"hover",{selector:"@e1"}),false);
    f.kiDialogPageResult(state,"read_page",{},{text:"Saturday hours"});
    assert.equal(f.kiRepeatedClick(state,repeat,{selector:"@e1"}),false);
    const delayed={};
    f.kiDialogPageResult(delayed,initial,{selector:"#hours"},{success:true});
    f.kiDialogPageResult(delayed,"dialog",{action:"status"},{open:true});
    assert.equal(f.kiRepeatedClick(delayed,repeat,{selector:"#hours"}),true);
  }
});
