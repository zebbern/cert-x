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
        Object.assign(data,structuredClone(patch));
        const changes=Object.fromEntries(Object.entries(patch).map(([key,newValue])=>[key,{newValue}]));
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
  await settings.setThinking("book","medium");
  assert.deepEqual(data.sidepanel_thinking_prefs,{other:"high",book:"medium"});
  await settings.setThinking("book","invalid");
  assert.equal((await settings.thinking()).book,"medium");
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
