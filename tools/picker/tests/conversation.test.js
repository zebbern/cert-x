const test = require("node:test"), assert=require("node:assert/strict");
const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
function load(extra={}) {
  const env=vm.createContext({URL,Date,Headers, ...extra});
  for(const name of ["ki-chat-helpers","ki-prompt-store"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,"../src/"+name+".js"),"utf8"),env);
  }
  return env;
}
test("reported provider windows preserve reset time without guessing missing limits",()=>{
  const {kiRateSnapshot:read}=load(), now=Date.parse("2026-01-01T00:00Z");
  const window=read(new Headers({"x-ratelimit-remaining-requests":"0","x-ratelimit-limit-requests":"200","x-ratelimit-reset-requests":"1m10s"}),200,now);
  assert.equal(window.rows[0].remaining,0);
  assert.equal(window.rows[0].limit,200);
  assert.equal(window.rows[0].reset,now+70000);
  const other=read(new Headers({"retry-after":"20"}),429,now);
  assert.equal(other.waitUntil,now+20000);
  assert.equal(other.rows.length,0);
  assert.equal(read(new Headers({"x-ratelimit-remaining-tokens":"oops"}),200,now),null);
  const future = "2026-01-01T02:00:20Z";
  assert.equal(read(new Headers({"anthropic-ratelimit-tokens-remaining":"3","anthropic-ratelimit-tokens-reset":future}),200,now).rows[0].reset,Date.parse(future));
});
test("scheduled writing follows the next local occurrence with no catch-up loop",()=>{
  const {kiNextWriting:next}=load();
  const now = new Date(2026,5,4,12,30);
  assert.equal(next({frequency:"daily",time:"13:15"},now),new Date(2026,5,4,13,15).getTime());
  assert.equal(next({frequency:"daily",time:"12:30"},now),new Date(2026,5,5,12,30).getTime());
  assert.equal(next({frequency:"weekly",time:"10:00",weekday:now.getDay()},now),new Date(2026,5,11,10).getTime());
  assert.throws(()=>next({frequency:"daily",time:"25:00"},now));
  assert.throws(()=>next({frequency:"weekly",time:"11:00",weekday:7},now));
});
test("model retry preferences and contact-free shortcuts stay separate",()=>{
  const {kiFallbackModel,kiMenuReference}=load();
  const current={modelId:"a",connectionId:"p"};
  const same={modelId:"b",connectionId:"p"},other={modelId:"a",connectionId:"q"};
  assert.equal(kiFallbackModel([other,current,same],current),same);
  assert.equal(kiFallbackModel([other,current],current),other);
  assert.equal(kiFallbackModel([current],current),undefined);
  assert.equal(kiMenuReference({linkUrl:"https://example.org/a",selectionText:"Read now"}),"Read now\nhttps://example.org/a");
  assert.equal(kiMenuReference({linkUrl:"javascript:example()"}),"");
  assert.equal(kiMenuReference({selectionText:"a passage"}),"a passage");
  assert.equal(kiMenuReference({editable:true}),"");
});

test("a late scheduled reply cannot overwrite a newer prompt or revive a deleted one", async()=>{
  const data = {}, alarms=new Set();
  const mock = {
    crypto:require("node:crypto").webcrypto,
    navigator:{locks:{request:async(name,...params)=>params.at(-1)({name})}},
    chrome:{
      storage:{local:{
        get:async key=>({[key]:data[key]}),
        getKeys:async()=>Object.keys(data),
        set:async patch=>Object.assign(data,patch),
        remove:async key=>{delete data[key];},
      }},
      alarms:{create:async key=>alarms.add(key),clear:async key=>alarms.delete(key)},
    },
  };
  const env=load(mock);
  const item={id:mock.crypto.randomUUID(),title:"Design",text:"First draft",
    schedule:{frequency:"daily",time:"09:00",connectionId:"local",modelId:"sample"}};
  let stored=await env.kiPromptRequest({op:"save",item});
  const key="ki_prompt:"+item.id;
  assert.ok(alarms.has(key));
  for(const op of ["save","delete"]){
    let finish,started;
    const launch=new Promise(resolve=>{started=resolve;});
    env.kiGenerateWriting=()=>new Promise(resolve=>{finish=resolve;started();});
    const job=env.kiRunWriting(key,stored.version);
    await launch;
    const next=await env.kiPromptRequest({op,item:{...stored,text:"Revised"}});
    finish({text:"Old response"});
    await job;
    if(op==="save"){
      assert.equal(data[key].text,"Revised");
      assert.equal(data[key].output,undefined);
      await assert.rejects(env.kiPromptRequest({op,item:stored}),/changed/);
      stored=next;
    }
  }
  assert.equal(alarms.size,0);
  assert.deepEqual(Object.keys(data),[]);
});
