const {createModelSettings}=require("../../../providers/model-settings.mjs");
const test=require("node:test"), assert=require("node:assert/strict");
const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const {createModelDiscovery, sameConnection, removeObsoleteProvider, discoverModels, readConnections} = require("../../../providers/model-directory.mjs");
function fixture(overrides={}) {
  return createModelDiscovery({
    read: async c=>[{modelId:c.id}], store:async()=>{}, cached:async()=>null,
    classify:e=>e, ...overrides
  });
}
const tick=()=>new Promise(r=>setImmediate(r));
const a={id:"first",label:"one"},b={id:"second",label:"two"};
test("install cleanup cannot overwrite a newly saved first provider with an obsolete empty result",async()=>{
  let stored, writes=0;
  const local={
    async get() {
      const snapshot=stored;
      if(!stored)stored=[b];
      return {sidepanel_connections:snapshot};
    },
    async set(data){writes++;stored=data.sidepanel_connections;}
  };
  await removeObsoleteProvider(local);
  assert.deepEqual(stored,[b]);
  await removeObsoleteProvider(local);
  assert.equal(writes,0);
  stored=[a,{presetId:"zebbern-code"},b];
  await removeObsoleteProvider(local);
  assert.deepEqual(stored,[a,b]);
  assert.equal(writes,1);
});
test("a pending refresh immediately drops removed and reconfigured connections",()=>{
  const env=vm.createContext({sameConnection});
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,"../../../src/adapters/ki-context-ui.js"),"utf8"),env);
  const previous={connections:[a,b,{id:"third"}],models:[{connectionId:"first"},{connectionId:"second"},{connectionId:"third"}]};
  const pending=env.kiRefreshingModels(previous,[{...b},{...a,host:"changed"}]);
  assert.deepEqual(pending.models,[{connectionId:"second"}]);
  assert.equal(pending.done,false);
  assert.equal(pending.firstKnown,false);
});
test("a slower previous configuration cannot overwrite the current model catalog",async()=>{
  const gate=Promise.withResolvers(),saved=[];
  const catalog=fixture({read:c=>c.host==="before"?gate.promise:[{modelId:"current"}],
    store:async(connection,models)=>{saved.push(models[0].modelId);}});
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
    cached:async connection=>{cached.push(connection.id);return {models:[{modelId:"cache"}]};}});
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
  const first={modelId:"book",connectionId:"one",route:"messages"},second={...first,connectionId:"two"};
  let preference=null, fallback=null;
  const reads=[];
  const env=vm.createContext({URL,chrome:{runtime:{onMessage:{addListener(){}}}},
    chatModelCatalog:async options=>{reads.push(options);return {models:[first,second],failures:[]};},
    modelSettings:createModelSettings({local:{get:async()=>({sidepanel_last_model_v2:fallback})}}),
  });
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,"../../../src/adapters/ki-context.js"),"utf8"),env);
  env.kiContextPrepare=async()=>({model:preference});
  const choose=async()=> (await env.kiSelectTurnModel("club")).selection;
  assert.deepEqual(await choose(),first);
  fallback=second;
  assert.deepEqual(await choose(),second);
  preference=first;
  assert.deepEqual(await choose(),first);
  preference={connectionId:"one",modelId:"missing"};
  await assert.rejects(choose,/unavailable/);
  assert.deepEqual(reads.map(r=>r.connectionId),[undefined,"two","one","one"]);
});

test("only explicitly configured connections supply models, even with an old account in storage",async()=>{
  const local={get:async()=>({
    "agentgw.session":{userId:"previous"},
    sidepanel_connections:[
      {id:"legacy",presetId:"zebbern-code",apiKey:"old"},
      {id:"a",presetId:"local",host:"http://127.0.0.1:1234/v1/",apiKey:""},
      {id:"b",presetId:"anthropic-custom",hostOverride:"https://provider.invalid/v1",apiKey:"test"},
    ]
  })};
  const list=await readConnections(local);
  assert.deepEqual(list.map(c=>c.id),["a","b"]);
  const calls=[];
  const request=async(url,init)=>{
    calls.push({url,headers:init.headers});
    return Response.json({data:[{id:"novel",display_name:"Novel",context_length:64000}]});
  };
  const [chat,claude]=await Promise.all(list.map(c=>discoverModels(c,request)));
  assert.equal(chat[0].route,"chat-completions");
  assert.equal(claude[0].route,"messages");
  assert.equal(chat[0].maxContextTokens,64000);
  assert.deepEqual(calls.map(c=>c.url),["http://127.0.0.1:1234/v1/models","https://provider.invalid/v1/models"]);
  assert.equal(calls[0].headers.Authorization,undefined);
  assert.equal(calls[1].headers["x-api-key"],"test");
});

test("an unavailable catalog falls back to explicit model IDs in saved order",async()=>{
  const conn={id:"mine",label:"Local",presetId:"local",apiKey:"",modelIds:["story","poetry"]};
  const catalog=await discoverModels(conn,async()=>new Response(null,{status:404}));
  assert.deepEqual(catalog.map(m=>m.modelId),conn.modelIds);
  await assert.rejects(discoverModels({...conn,modelIds:[]},async()=>new Response(null,{status:403})),{kind:"auth",status:403});
});

test("Z.ai's Coding Plan names its three models; its standard endpoint lists its models newest first",async t=>{
  const urls=[];
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    urls.push(url+" "+init.headers.Authorization);
    // Six rows of what https://api.z.ai/api/paas/v4/models answered on 2026-12-31, oldest first.
    return Response.json({object:"list",data:[
      {id:"glm-4.5",object:"model",created:1753632000,owned_by:"z-ai"},
      {id:"glm-5",object:"model",created:1770739200,owned_by:"z-ai"},
      {id:"glm-5.3",object:"model",created:1786636800,owned_by:"z-ai"},
      {id:"glm-5.3-flash",object:"model",created:1786636800,owned_by:"z-ai"},
      {id:"glm-5.3-flashx",object:"model",created:1786636800,owned_by:"z-ai"},
      {id:"glm-5.4",object:"model",created:1795406400,owned_by:"z-ai"},
    ]});
  });
  const stored=[];
  const catalog=createModelDiscovery({store:async(c,rows)=>{stored.push(c.presetId+":"+rows.length);},cached:async()=>null});
  // The plan answers other model names with one of its three, so its list is known, not fetched.
  const plan=await catalog([{id:"plan",label:"Z.ai",presetId:"zai",apiKey:"fixture"}],{connectionId:"plan",firstOnly:true});
  assert.deepEqual(plan.failures,[]);
  assert.deepEqual(Array.from(plan.models,m=>m.modelId),["glm-5.4","glm-5.3-flash","glm-5.3"]);
  assert.deepEqual(urls,[],"nothing is fetched for a preset that names its models");
  const standard=await catalog([{id:"std",label:"Z.ai (standard API)",presetId:"zai-standard",apiKey:"fixture"}],{connectionId:"std",firstOnly:true});
  assert.deepEqual(urls,["https://api.z.ai/api/paas/v4/models Bearer fixture"]);
  assert.deepEqual(Array.from(standard.models,m=>m.modelId),["glm-5.4","glm-5.3","glm-5.3-flash","glm-5.3-flashx","glm-5","glm-4.5"],
    "the newest leads, and models that share a date keep the provider's order");
  assert.equal(standard.models[0].label,"Z.ai (standard API) · glm-5.4");
  assert.deepEqual(stored.sort(),["zai-standard:6","zai:3"],"each list is cached like any other catalog");
  // An ID the list lacks can still be typed, with the ordinary fallback.
  const typed={id:"glm",label:"Z.ai",presetId:"zai",apiKey:"fixture",modelIds:["glm-5.2"]};
  assert.deepEqual((await discoverModels(typed,async()=>new Response(null,{status:404}))).map(m=>m.modelId),["glm-5.2"]);
  await assert.rejects(discoverModels(typed,async()=>new Response(null,{status:401})),{kind:"auth",status:401});
});

test("official OpenRouter discovers the signed-in catalog and never replaces denied results with public models",async()=>{
  const connection={id:"user",label:"Reader",presetId:"openrouter",apiKey:"example"};
  const urls=[];
  const rows=await discoverModels(connection,async (url,init)=>{
    urls.push(url);
    assert.equal(init.headers.Authorization,"Bearer example");
    return Response.json({data:[{id:"available",reasoning:{mandatory:false}}]});
  });
  assert.deepEqual(urls,["https://openrouter.ai/api/v1/models/user"]);
  assert.deepEqual(rows.map(row=>row.modelId),["available"]);
  await assert.rejects(discoverModels({...connection,modelIds:["unlisted"]},async (url)=>{
    assert.equal(url,urls[0]);
    return new Response(null,{status:403});
  }),{kind:"auth",status:403});
  const gateway={...connection,hostOverride:"https://library.invalid/v1"};
  await discoverModels(gateway,async url=>{
    assert.equal(url,"https://library.invalid/v1/models");
    return Response.json({data:["available"]});
  });
});

test("stopping one catalog consumer never cancels a sibling, but the last one aborts the fetch",async t=>{
  const conn={id:"reader",label:"Books",presetId:"local",apiKey:""};
  const started=Promise.withResolvers(), response=Promise.withResolvers();
  let count=0, network;
  t.mock.method(globalThis,"fetch",(_,init)=>{
    count++; network=init.signal;
    network?.addEventListener("abort",()=>response.reject(network.reason),{once:true});
    started.resolve();
    return response.promise;
  });
  const lookup=createModelDiscovery({cached:async()=>null,store:async()=>{}});
  const first=new AbortController(),second=new AbortController();
  const one=lookup([conn],{signal:first.signal});
  const two=lookup([conn],{signal:second.signal});
  await started.promise;
  assert.ok(network,"the request must be cancellable");
  first.abort();
  await assert.rejects(one,{name:"AbortError"});
  assert.equal(network.aborted,false);
  second.abort();
  await assert.rejects(two,{name:"AbortError"});
  assert.equal(network.aborted,true);
  assert.equal(count,1);
});
