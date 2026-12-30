const {test} = require("node:test");
const assert = require("node:assert/strict");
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
  return {settings:createModelSettings(storage),data};
}
const old={connectionId:"first",modelId:"text"};
const next={connectionId:"other",modelId:"text"};

test("the panel and worker resolve the same saved model and changes never erase a sibling chat",async()=>{
  const {settings,data}=fixture({sidepanel_last_model_v2:old});
  const seen=[];
  const off=settings.onDefaultChange(value=>seen.push(value));
  assert.deepEqual(await settings.preferred(),old);
  await Promise.all([settings.choose("one",next),settings.pin("two",old)]);
  assert.deepEqual(await settings.preferred(),next);
  assert.deepEqual(await settings.selected("one"),next);
  assert.deepEqual(await settings.selected("two"),old);
  await settings.pin("one",old);
  assert.deepEqual(await settings.selected("one"),next,"stale discovery cannot overwrite a later user choice");
  off();
  await settings.choose("two",old);
  await settings.forget("two");
  assert.deepEqual(seen,[next]);
  assert.deepEqual(data.sidepanel_session_models,{one:next});
});

test("cache and effort preferences retain their existing schema and stay separate by connection",async()=>{
  const {settings,data}=fixture({sidepanel_thinking_prefs:{other:"high",unknown:"obsolete"}});
  const row={modelId:"book",label:"Library",route:"chat-completions",maxContextTokens:128000};
  await Promise.all([settings.store("a",[row]),settings.store("b",[{...row,label:"Second"}])]);
  await settings.store("a",[]);
  assert.deepEqual((await settings.cached("a")).models,[row]);
  assert.equal((await settings.cached("b")).models[0].label,"Second");
  await settings.setThinking("book","medium");
  assert.deepEqual(data.sidepanel_thinking_prefs,{other:"high",book:"medium"});
  await settings.setThinking("book","invalid");
  assert.equal((await settings.thinking()).book,"medium");
});
