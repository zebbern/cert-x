const test=require("node:test"), assert=require("node:assert/strict");
const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const src=path.resolve(__dirname,"../src/ki-model-discovery.js");
function fixture(overrides={}) {
  const env=vm.createContext({});
  if(fs.existsSync(src)) vm.runInContext(fs.readFileSync(src,"utf8"),env);
  return env.kiModelDiscovery({
    read: async c=>[{modelId:c.id}], store:async()=>{}, cached:async()=>null,
    classify:e=>e, report:async()=>{}, ...overrides
  });
}
const tick=()=>new Promise(r=>setImmediate(r));
const a={id:"first",label:"one"},b={id:"second",label:"two"};
test("install cleanup cannot overwrite a newly saved first provider with an obsolete empty result",async()=>{
  const source=fs.readFileSync(path.resolve(__dirname,"../../../background/background.js"),"utf8");
  const start=source.indexOf("async function Mc(){"), end=source.indexOf("var Nc=",start);
  assert.ok(start>0 && end>start);
  let stored, writes=0;
  const env=vm.createContext({Ac:"sidepanel_connections",kc:rows=>rows||[],
    async Ye(area,key,{merge}){
      const snapshot=stored;
      if(!stored)stored=[b]; // the user's settings save wins during installation
      const cleaned=await merge(snapshot);
      if(cleaned!==undefined){writes++;stored=cleaned;}
    }});
  vm.runInContext(source.slice(start,end),env);
  await env.Mc();
  assert.deepEqual(stored,[b]);
  await env.Mc();
  assert.equal(writes,0);
  stored=[a,{presetId:"zebbern-code"},b];
  await env.Mc();
  assert.deepEqual(stored,[a,b]);
  assert.equal(writes,1);
});
test("a pending refresh immediately drops removed and reconfigured connections",()=>{
  const env=vm.createContext({});
  vm.runInContext(fs.readFileSync(src,"utf8"),env);
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,"../src/ki-context-ui.js"),"utf8"),env);
  const previous={connections:[a,b,{id:"third"}],models:[{connectionId:"first"},{connectionId:"second"},{connectionId:"third"}]};
  const pending=env.kiRefreshingModels(previous,[{...b},{...a,host:"changed"}]);
  assert.deepEqual(pending.models,[{connectionId:"second"}]);
  assert.equal(pending.done,false);
  assert.equal(pending.firstKnown,false);
});
test("a slower previous configuration cannot overwrite the current model catalog",async()=>{
  const gate=Promise.withResolvers(),saved=[];
  const catalog=fixture({read:c=>c.host==="before"?gate.promise:[{modelId:"current"}],
    store:async(id,models)=>{saved.push(models[0].modelId);}});
  const first=catalog([{...a,host:"before"}]);
  await catalog([{...a,host:"after"}]);
  gate.resolve([{modelId:"previous"}]);await first;
  assert.deepEqual(saved,["current"]);
});
test("ready providers publish before blocked peers and preserve configured priority",async()=>{
  const slow=Promise.withResolvers(), calls=[], frames=[];
  const catalog=fixture({read:c=>{calls.push(c.id);return c===a?slow.promise:[{modelId:"ready"}];}});
  const result=catalog([a,b],{progress:value=>frames.push(value)});
  await tick();
  assert.deepEqual(calls,["first","second"]);
  assert.equal(frames[0].models[0].connectionId,"second");
  assert.equal(frames[0].firstKnown,false);
  assert.equal(frames[0].done,false);
  slow.resolve([{modelId:"preferred"}]);
  assert.deepEqual(Array.from((await result).models,m=>m.modelId),["preferred","ready"]);
  assert.ok(frames.at(-1).done && frames.at(-1).firstKnown);
});
test("duplicate lookups share in-flight discovery but a changed connection or a later refresh does not",async()=>{
  const gate=Promise.withResolvers(), seen=[];
  const catalog=fixture({read:c=>{seen.push(c.host);return gate.promise;}});
  const first=catalog([{...a,host:"old"}]), same=catalog([{...a,host:"old"}]), next=catalog([{...a,host:"new"}]);
  await tick();
  assert.deepEqual(seen,["old","new"]);
  gate.resolve([{modelId:"ok"}]);
  await Promise.all([first,same,next]);
  await catalog([{...a,host:"new"}]);
  assert.deepEqual(seen,["old","new","new"]);
});
test("one failed provider cannot suppress another and cache fallback stays limited to transient errors",async()=>{
  const cached=[];
  const catalog=fixture({read:async c=>{if(c!==b)throw {kind:c.kind,status:401};return [{modelId:"ok"}];},
    cached:async id=>{cached.push(id);return {models:[{modelId:"cache"}]};}});
  const result=await catalog([{...a,kind:"auth"},{id:"down",kind:"network"},b]);
  assert.deepEqual(cached,["down"]);
  assert.deepEqual(Array.from(result.models,m=>m.modelId),["cache","ok"]);
  assert.deepEqual(Array.from(result.failures,f=>f.connectionId),["first"]);
});
test("an explicit provider skips unrelated discovery and an unset preference can use a settled prefix",async()=>{
  const gate=Promise.withResolvers(),seen=[];
  const catalog=fixture({read:c=>{seen.push(c.id);return c===b?gate.promise:[{modelId:"x"}];}});
  assert.equal((await catalog([a,b],{connectionId:a.id})).models[0].modelId,"x");
  assert.deepEqual(seen,[a.id]);
  assert.equal((await catalog([a,b],{connectionId:"gone"})).models.length,0);
  let done=false;
  const first=catalog([a,b],{firstOnly:true}).then(value=>{done=true;return value;});
  await tick();const early=done;
  gate.resolve([]);await first;
  assert.equal(early,true);
});

test("the turn uses the picker's preference, including after an explicit choice was cleared",async()=>{
  const first={modelId:"book",connectionId:"one"},second={modelId:"book",connectionId:"two"};
  let preference=null, fallback=null;
  const reads=[];
  const env=vm.createContext({URL,chrome:{runtime:{onMessage:{addListener(){}}}},
    pu:async options=>{reads.push(options);return {models:[first,second],failures:[]};},
    Vl:async()=>fallback,cu:model=>model,ou:()=>null,iu:async()=>({}),
    gu:async()=>({selection:second}) // legacy pin after choosing Use default model
  });
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,"../src/ki-context.js"),"utf8"),env);
  env.kiContextPrepare=async()=>({model:preference});
  const choose=async()=> (await env.kiSelectTurnModel("club")).choice.selection;
  assert.equal(await choose(),first);
  fallback=second;
  assert.equal(await choose(),second);
  preference=first;
  assert.equal(await choose(),first);
  preference={connectionId:"one",modelId:"missing"};
  await assert.rejects(choose,/unavailable/);
  assert.deepEqual(reads.map(r=>r.connectionId),[undefined,"two","one","one"]);
});
