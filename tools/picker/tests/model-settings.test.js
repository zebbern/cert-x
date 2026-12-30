const {test} = require("node:test");
const assert = require("node:assert/strict");
const {createModelDiscovery} = require("../../../providers/model-directory.mjs");
const {createModelSettings} = require("../../../providers/model-settings.mjs");

function fixture(data={}) {
  const events=new Set();
  const storage={
    local:{
      async get(k){ return {[k]:structuredClone(data[k])}; },
      async set(patch){
        const changes=Object.fromEntries(Object.entries(patch).map(([key,newValue])=>[key,{newValue,oldValue:data[key]}]));
        Object.assign(data,structuredClone(patch));
        for(const listener of events) listener(changes,"local");
      }
    },
    onChanged:{addListener:fn=>events.add(fn),removeListener:fn=>events.delete(fn)}
  };
  return {settings:createModelSettings(storage),data,storage};
}
const old={connectionId:"first",modelId:"text"};
const next={connectionId:"other",modelId:"text"};

test("discovery preserves a newer default and cleanup preserves a sibling legacy chat",async()=>{
  const connection={id:"first",label:"Books",presetId:"local",apiKey:""};
  const {settings,data,storage}=fixture({
    sidepanel_connections:[connection],sidepanel_last_model_v2:old,sidepanel_session_models:{one:next,two:old},
  });
  const gate=Promise.withResolvers();
  const discover=createModelDiscovery({read:()=>gate.promise,store:settings.store,cached:settings.cached});
  const pending=discover([connection]);
  const seen=[];
  const off=settings.onDefaultChange(value=>seen.push(value));
  assert.deepEqual(await settings.preferred(),old);
  await storage.local.set({sidepanel_last_model_v2:next});
  assert.deepEqual(data.sidepanel_session_models,{one:next,two:old});
  gate.resolve([{modelId:"text",label:"Text",route:"chat-completions"}]);
  assert.equal((await pending).models[0].connectionId,old.connectionId);
  assert.deepEqual(await settings.preferred(),next);
  assert.deepEqual(data.sidepanel_session_models.one,next,"stale discovery cannot overwrite a later user choice");
  off();
  await storage.local.set({sidepanel_last_model_v2:old});
  await settings.forget("two");
  assert.deepEqual(seen,[next]);
  assert.deepEqual(data.sidepanel_session_models,{one:next});
});

test("cache and effort preferences retain their existing schema and stay separate by connection",async()=>{
  const {settings,data}=fixture({sidepanel_thinking_prefs:{other:"high",unknown:"obsolete"}});
  const row={modelId:"book",label:"Library",route:"chat-completions",maxContextTokens:128000};
  const first={id:"a",label:"First",presetId:"local",apiKey:""}, second={...first,id:"b",label:"Second"};
  data.sidepanel_connections=[first,second];
  await Promise.all([settings.store(first,[row]),settings.store(second,[{...row,label:"Second"}])]);
  await settings.store(first,[]);
  assert.deepEqual((await settings.cached(first)).models,[row]);
  assert.equal((await settings.cached(second)).models[0].label,"Second");
  assert.deepEqual(Object.keys(data.sidepanel_catalog_cache).sort(),["a","b"]);
  const book={...row,connectionId:first.id,reasoningEffortOptions:[{effort:"low"},{effort:"medium"}]};
  await settings.setThinking(book,"medium");
  assert.deepEqual(data.sidepanel_thinking_prefs,{other:"high",[JSON.stringify(["a","book"])]:"medium"});
  await settings.setThinking(book,"invalid");
  assert.equal((await settings.resolve([book],book)).thinkingLevel,"medium");
});

test("offline discovery reuses only the catalog for the current provider, including after a same-ID edit",async()=>{
  const original={id:"main",label:"Books",presetId:"anthropic",apiKey:"private-test-key"};
  const row={modelId:"books",label:"Library",route:"messages"};
  const {settings,data}=fixture({sidepanel_connections:[original]});
  const lookup = read => createModelDiscovery({read,store:settings.store,cached:settings.cached});
  await lookup(async()=>[row])([original]);
  const offline=lookup(async()=>{throw Error("offline");});
  const unchanged=await offline([{...original}]);
  assert.equal(unchanged.models[0].modelId,"books");
  assert.deepEqual(unchanged.failures,[]);
  const changes=[
    {presetId:"openai"},
    {hostOverride:"https://catalog.invalid"},
    {modelIds:["new"]},
    {apiKey:"changed-test-key",catalogRevision:"new-key"},
  ];
  for (const patch of changes) {
    const current={...original,...patch};
    data.sidepanel_connections=[current];
    const result=await offline([current]);
    assert.deepEqual(result.models,[],Object.keys(patch).join(","));
    assert.equal(result.failures[0]?.kind,"network");
  }
  assert.doesNotMatch(JSON.stringify(data.sidepanel_catalog_cache),/private-test-key|changed-test-key/);
});

test("a worker finishing after a panel edit cannot evict the edited provider's offline catalog",async()=>{
  const original={id:"main",label:"Books",presetId:"anthropic",apiKey:"test"};
  const edited={...original,presetId:"openai",catalogRevision:"second"};
  const {settings,data}=fixture({sidepanel_connections:[original]});
  // Each extension context has its own in-flight requests and shares local storage.
  const lookup=read=>createModelDiscovery({read,store:settings.store,cached:settings.cached});
  const gate=Promise.withResolvers();
  const pending=lookup(()=>gate.promise)([original]);
  data.sidepanel_connections=[edited];
  const current={modelId:"book",label:"New library",route:"chat-completions"};
  await lookup(async()=>[current])([edited]);
  gate.resolve([{...current,label:"Old library",route:"messages"}]);
  await pending;
  const offline=await lookup(async()=>{throw Error("offline");})([edited]);
  assert.deepEqual(offline.models,[{...current,connectionId:"main",catalogRevision:edited.catalogRevision}]);
  assert.deepEqual(offline.failures,[]);
});

test("panel and worker resolve a preference only on its provider and wait for catalog priority",async()=>{
  const {settings}=fixture({sidepanel_thinking_prefs:{text:"high"}});
  const one={...old,route:"messages",label:"First"};
  const two={...next,route:"chat-completions",catalogRevision:"v2",reasoningEffortOptions:[{effort:"high"}]};
  assert.equal(await settings.resolve([two],old),null);
  assert.equal(await settings.resolve([two],null,false),null);
  assert.deepEqual(await settings.resolve([one,two],null),{...old,route:"messages"});
  assert.deepEqual(await settings.resolve([one,two],next,false),{
    ...next,route:"chat-completions",catalogRevision:"v2",thinkingLevel:"high",
  });
});

test("automatic effort has no wire override, and two connections can tune the same ID independently",async()=>{
  const {settings,storage}=fixture();
  const model={...old,route:"chat-completions",reasoningFormat:"openrouter",defaultThinkingLevel:"high",
    reasoningEffortOptions:["off","low","high"].map(effort=>({effort}))};
  const sibling={...model,...next};
  const catalog=[model,sibling];
  assert.equal((await settings.resolve(catalog,old)).thinkingLevel,undefined);
  await Promise.all([settings.setThinking(model,"high"),settings.setThinking(sibling,"low")]);
  const worker=createModelSettings(storage);
  assert.equal((await worker.resolve(catalog,old)).thinkingLevel,"high");
  const resolved=await worker.resolve(catalog,next);
  assert.equal(resolved.thinkingLevel,"low");
  assert.equal(resolved.reasoningFormat,"openrouter");
  const changed={...model,reasoningEffortOptions:[{effort:"off"},{effort:"on"}]};
  assert.equal((await worker.resolve([changed],old)).thinkingLevel,undefined);
  await settings.setThinking(model,"auto");
  assert.equal((await worker.resolve(catalog,old)).thinkingLevel,undefined);
  assert.equal((await worker.resolve(catalog,next)).thinkingLevel,"low");
});

test("a legacy model-wide effort is readable and resetting one account never affects another",async()=>{
  const {settings}=fixture({sidepanel_thinking_prefs:{text:"high"}});
  const one={...old,route:"chat-completions",reasoningEffortOptions:[{effort:"minimal"},{effort:"high"}]};
  const two={...one,...next};
  const catalog=[one,two];
  assert.equal((await settings.resolve(catalog,old)).thinkingLevel,"high");
  await settings.setThinking(one,"auto");
  assert.equal((await settings.resolve(catalog,old)).thinkingLevel,undefined);
  assert.equal((await settings.resolve(catalog,next)).thinkingLevel,"high");
});

test("temporary provider failures retain the previously discovered options for manual IDs",async t=>{
  const conn={id:"remote",presetId:"openrouter",apiKey:"fixture",label:"Remote",modelIds:["switch","levels"]};
  const {settings}=fixture({sidepanel_connections:[conn]});
  let offline=false;
  t.mock.method(Date,"now",()=> offline ? 2000 : 1000);
  t.mock.method(globalThis,"fetch",async()=>offline ? new Response(null,{status:503}) : Response.json({data:[
    {id:"switch",reasoning:{mandatory:false}},
    {id:"levels",reasoning:{mandatory:true,supported_efforts:["high","minimal"]}},
  ]}));
  const lookup=createModelDiscovery(settings);
  const original=await lookup([conn]);
  const committed=await settings.cached(conn);
  await settings.setThinking(original.models[0],"on");
  await settings.setThinking(original.models[1],"minimal");
  offline=true;
  const cached=await lookup([conn]);
  assert.deepEqual(cached,original);
  assert.deepEqual(await settings.cached(conn),committed,"a failed fetch must not refresh the saved snapshot");
  assert.equal((await settings.resolve(cached.models,original.models[0])).thinkingLevel,"on");
  assert.equal((await settings.resolve(cached.models,original.models[1])).thinkingLevel,"minimal");
});

test("a worker publishes changed model capabilities once and only to the matching connection", async () => {
  const provider={id:"router",presetId:"openrouter",label:"Router",apiKey:"fixture",catalogRevision:"one"};
  const {settings,storage,data}=fixture({sidepanel_connections:[provider]});
  const worker=createModelSettings(storage);
  const model={modelId:"new",label:"Novel",route:"chat-completions"};
  const change={...model,reasoningFormat:"openrouter",reasoningEffortOptions:[{effort:"on"},{effort:"off"}]};
  const updates=[];
  const unsubscribe=settings.onCatalogChange([provider],(connection,models)=>updates.push({connection,models}));
  await worker.store(provider,[model]);
  await worker.store(provider,[model]);
  await worker.store(provider,[change]);
  assert.equal(updates.length,2);
  assert.equal(updates[1].connection,provider);
  assert.deepEqual(updates[1].models,[{...change,connectionId:provider.id,catalogRevision:"one"}]);
  const edited={...provider,catalogRevision:"two"};
  data.sidepanel_connections=[edited];
  await worker.store(edited,[model]);
  assert.equal(updates.length,2,"a new endpoint cannot update a panel still showing the old connection");
  unsubscribe();
  data.sidepanel_connections=[provider];
  await worker.store(provider,[model]);
  assert.equal(updates.length,2);
});

test("background revalidation withdraws denied credentials without reviving the cached provider",async t=>{
  const provider={id:"reader",label:"Reader",apiKey:"fixture",presetId:"openrouter"};
  const {settings}=fixture({sidepanel_connections:[provider]});
  let denied=false,loads=0;
  t.mock.method(globalThis,"fetch",async ()=>{
    loads++;
    return denied ? new Response(null,{status:403}) : Response.json({data:[{id:"books"}]});
  });
  const catalog=createModelDiscovery(settings);
  const turn = () => catalog([provider],{preferCache:true,firstOnly:true,connectionId:"reader",modelId:"books"});
  await catalog([provider]);
  assert.equal((await turn()).models[0].modelId,"books");
  assert.equal(loads,1);
  denied=true;
  const failure=await catalog([provider],{previewCache:true});
  assert.equal(failure.failures[0]?.kind,"auth");
  assert.equal((await turn()).models.length,0,"a rejected key must evict the stale snapshot");
  assert.equal(loads,3);
});
