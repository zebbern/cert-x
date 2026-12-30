// Exercise the actual command boundary, with controlled Chrome event ordering.
const {test}=require("node:test"), assert=require("node:assert/strict");
const { respondToDialog } = require("../../../background/browser/dialogs.mjs");

function simulate(original={type:"confirm",message:"Reserve this room?"}){
  const sent=[],answers=[],env={u:new Map([[7,original]])};
  const view=new Map([[7,{expected:original}]]);
  const adapter={
    current:tabId=>env.u.get(tabId),
    clear:tabId=>env.u.delete(tabId),
    respond:async(tabId,answer)=>{
      sent.push(env.u.get(tabId));
      answers.push(answer);
      env.u.delete(tabId);
      env.afterClose?.();
    }
  };
  const respond=(id,args)=>respondToDialog(adapter,id,view,{action:"accept",...args});
  return {env,original,sent,answers,respond};
}
test("accept preserves the prompt default when text is omitted and honors explicit empty text",async()=>{
  for(const [input,expected] of [[{},"Cedar"],[{text:""},""],[{text:"Willow"},"Willow"],[{action:"dismiss"},undefined]]){
    const {respond,answers}=simulate({type:"prompt",message:"Nickname?",defaultPrompt:"Cedar"});
    await respond(7,input);
    assert.equal(answers[0].promptText,expected);
  }
});
test("a prompt with no default cannot silently submit missing text",async()=>{
  const {respond,answers,env}=simulate({type:"prompt",message:"Display name?"});
  const incomplete=await respond(7);
  assert.equal(incomplete.responseApplied,false);
  assert.equal(incomplete.open,true);
  assert.match(incomplete.recovery,/text/);
  assert.equal(answers.length,0);
  assert.equal(env.u.has(7),true);
  assert.equal((await respond(7,{text:"Rowan Vale"})).success,true);
  assert.equal(answers[0].promptText,"Rowan Vale");
});
test("an answer cannot transfer to an identical replacement or another tab",async()=>{
  const {env,original,respond,sent}=simulate();
  env.u.set(7,{...original});
  env.u.set(9,{...original});
  for(const tab of [7,9]){
    const reply=await respond(tab);
    assert.equal(sent.length,0,"must not send a stale response to Chrome");
    assert.equal(reply.responseApplied,false);
    assert.equal(env.u.has(tab),true);
  }
});
test("a manual close does not leave a pending answer for the next dialog",async()=>{
  const {env,respond,sent}=simulate();
  env.u.delete(7);
  const reply=await respond(7);
  assert.equal(sent.length,0);
  assert.equal(reply.open,false);
  assert.equal(reply.responseApplied,false);
});
test("an opening before Chrome returns from an answer survives cleanup",async()=>{
  const {env,respond,original,sent}=simulate();
  const next={type:"prompt",message:"Name?"};
  env.afterClose=()=>env.u.set(7,next);
  assert.equal((await respond(7)).success,true);
  assert.deepEqual(sent,[original]);
  assert.equal(env.u.get(7),next);
});
