const {test} = require("node:test");
const assert = require("node:assert/strict");
const {normalizeDiscoveredModels, presetById} = require("../../../providers/providers-catalog.mjs");

function catalog(data, provider = "openrouter", pinned = []) {
  const preset = presetById(provider);
  return normalizeDiscoveredModels({data}, preset, preset.label, pinned);
}
const levels = model => model.reasoningEffortOptions?.map(option => option.effort);

test("pinned OpenRouter models retain names, context and individual choices throughout a large catalog", () => {
  const models = [
    {id:"moonshotai/kimi-k3.2-flash", reasoning:{mandatory:true, default_enabled:true,
      supported_efforts:["max","xhigh","high","medium","low"], default_effort:"max"}},
    {id:"deepseek/deepseek-v4.1-flash-1214", reasoning:{mandatory:false, default_enabled:true,
      supported_efforts:["max","high","low","none"], default_effort:"high"}},
    ...Array.from({length: 80}, (_, i) => ({id:"model-" + i})),
    {id:"xiaomi/mimo-v2.6-pro", name:"Xiaomi: MiMo-V2.6-Pro", context_length:1048576,
      supported_parameters:["include_reasoning","reasoning"], reasoning:{mandatory:false}},
  ];
  const [mimo, deepseek, kimi] = catalog(models, "openrouter", [models.at(-1).id,models[1].id,models[0].id]);
  assert.equal(mimo.label, "OpenRouter · Xiaomi: MiMo-V2.6-Pro");
  assert.equal(mimo.maxContextTokens, 1048576);
  assert.deepEqual(levels(mimo), ["off","on"]);
  assert.deepEqual(levels(deepseek), ["off","low","high","max"]);
  assert.equal(deepseek.defaultThinkingLevel, "high");
  assert.deepEqual(levels(kimi), ["low","medium","high","xhigh","max"]);
  assert.equal(kimi.defaultThinkingLevel, "max");
});

test("OpenRouter distinguishes all efforts, switches, mandatory reasoning and absent metadata", () => {
  const [all, required, fixed, router, plain, limited, malformed] = catalog([
    {id:"all", reasoning:{mandatory:false, supported_efforts:null, default_enabled:false, default_effort:"medium"}},
    {id:"required", reasoning:{mandatory:true, supported_efforts:["none","minimal","low","low","future"], default_effort:"none"}},
    {id:"fixed", reasoning:{mandatory:true}},
    {id:"openrouter/auto", supported_parameters:["reasoning","reasoning_effort"]},
    {id:"plain"},
    {id:"limited", reasoning:{supported_efforts:["medium","high"], default_effort:"none", mandatory:false}},
    {id:"malformed", reasoning:{supported_efforts:"high"}},
  ]);
  assert.deepEqual(levels(all), ["off","minimal","low","medium","high","xhigh","max"]);
  assert.equal(all.defaultThinkingLevel, "off");
  assert.deepEqual(levels(required), ["minimal","low"]);
  assert.equal(required.defaultThinkingLevel, undefined);
  for (const model of [fixed,router,plain,malformed]) assert.equal(levels(model), undefined);
  assert.deepEqual(levels(limited), ["off","medium","high"]);
  assert.equal(limited.defaultThinkingLevel, "off");
});

test("explicit provider metadata wins over name matches, including a negative capability", () => {
  const [custom, plain] = catalog([
    {id:"writing", reasoning_efforts:["high","low","none"]}, {id:"gpt-5.2"},
  ], "custom");
  assert.deepEqual(levels(custom), ["off","low","high"]);
  assert.equal(levels(plain),undefined);
  const [limited, disabled] = catalog([
    {id:"gpt-5.2",reasoning_efforts:["minimal","low"]}, {id:"gpt-5.4",reasoning_efforts:[]},
  ], "openai");
  assert.deepEqual(levels(limited), ["minimal","low"]);
  assert.equal(levels(disabled),undefined);
  assert.equal(levels(catalog([{id:"openai/gpt-5.4"}])[0]),undefined);
  assert.equal(levels(catalog([{id:"gpt-5.4",supported_parameters:["tools","temperature"]}],"openai")[0]),undefined);
});

test("direct APIs without model capabilities only get known Chat Completions choices", () => {
  for (const [preset,id,expected,format] of [
    ["openai","gpt-5-mini",["minimal","low","medium","high"]],
    ["openai","gpt-5.1",["off","low","medium","high"]],
    ["openai","gpt-5.4-2026-03-05",["off","low","medium","high","xhigh"]],
    ["openai","o3-mini",["low","medium","high"]],
    ["openai","gpt-4.1-mini",undefined],
    ["openai","gpt-5-chat-latest",undefined],
    ["deepseek","deepseek-v4-pro",["off","low","high","max"],"thinking"],
    ["deepseek","deepseek-flash",["off","low","high","max"],"thinking"],
    ["kimi","kimi-k3.2-flash",["low","medium","high","xhigh","max"]],
    ["kimi","kimi-k3.1-pro",["low","high","max"]],
    ["kimi","kimi-k2.6",["off","on"],"thinking"],
    ["kimi","kimi-k2.7-code",undefined],
    ["gemini","gemini-3-flash-preview",["minimal","low","medium","high"]],
    ["groq","openai/gpt-oss-120b",["low","medium","high"]],
    ["local","gpt-oss:20b",["low","medium","high"]],
    ["local","gpt-5.2",undefined],
    ["zai","glm-5.4",["low","high","max"]],
    ["zai","glm-5.2",["off","high","max"],"thinking"],
    ["zai","glm-5",["off","on"],"thinking"],
    ["zai","glm-4.6",undefined],
  ]) {
    const [model] = catalog([],preset,[id]);
    assert.deepEqual(levels(model),expected,id);
    assert.equal(model.reasoningFormat,format,id);
  }
});

// https://docs.z.ai/api-reference/llm/chat-completion, read 2026-12-31: 5.4, 5.3
// and 5.3-Flash force thinking and take only low/high/max; 5.2 adds a switch and
// maps other efforts onto those; 5.1, 5 and 4.7 only switch; effort starts at 5.2.
test("Z.ai offers each GLM family only the thinking controls its API documents",()=>{
  const glm=id=>catalog([],"zai",[id])[0];
  for (const id of ["glm-5.4","glm-5.3","glm-5.3-flash"]) {
    assert.deepEqual(levels(glm(id)),["low","high","max"],id);
    assert.equal(glm(id).defaultThinkingLevel,"max",id);
    assert.equal(glm(id).reasoningFormat,undefined,id);
  }
  for (const id of ["glm-5.1","glm-4.7"]) assert.deepEqual(levels(glm(id)),["off","on"],id);
  for (const id of ["glm-5.3-flashx","glm-5.3-flashx-legal","glm-future"])
    assert.equal(levels(glm(id)),undefined,"undocumented IDs send nothing: "+id);
  // Both endpoints share the rules, and every listed model resolves through the
  // picker's own rows: the plan's three, and the thirteen /models listed on
  // 2026-12-31 in the provider's order.
  const rows=(preset,ids)=>catalog(ids.map(id=>({id})),preset);
  assert.deepEqual(rows("zai",presetById("zai").modelIds).map(levels),[["low","high","max"],["low","high","max"],["low","high","max"]]);
  const listed=["glm-4.5","glm-4.5-air","glm-4.6","glm-4.7","glm-5","glm-5-turbo","glm-5.1","glm-5.2","glm-5.3",
    "glm-5.3-flash","glm-5.3-flashx","glm-5.3-flashx-legal","glm-5.4"];
  assert.deepEqual(rows("zai-standard",listed).filter(m=>levels(m)).map(m=>m.modelId),
    ["glm-4.7","glm-5","glm-5.1","glm-5.2","glm-5.3","glm-5.3-flash","glm-5.4"]);
});

test("Messages uses the model's own adaptive thinking and effort support for aliases",()=>{
  const yes = {supported:true}, no = {supported:false};
  const effort = {supported:true,low:yes,medium:no,high:yes,xhigh:yes,max:no};
  const [custom, mandatory, plain, effortOnly] = catalog([
    {id:"alias",capabilities:{effort,thinking:{supported:true,types:{adaptive:yes,disabled:yes}}}},
    {id:"mandatory",capabilities:{effort,thinking:{supported:true,types:{adaptive:yes,disabled:no}}}},
    {id:"claude-opus-4-7",capabilities:{effort:no,thinking:no}},
    {id:"writing",capabilities:{effort,thinking:no}},
  ],"anthropic-custom");
  assert.deepEqual(levels(custom),["off","low","high","xhigh"]);
  assert.equal(custom.reasoningFormat,"adaptive");
  assert.deepEqual(levels(mandatory),["low","high","xhigh"]);
  assert.equal(levels(plain),undefined);
  assert.deepEqual(levels(effortOnly),["low","high","xhigh"]);
  assert.equal(effortOnly.reasoningFormat,"effort");
});

test("automatic discovery and saved IDs expose the same OpenRouter choices beyond the first 40", async () => {
  const {readConnections,discoverModels} = require("../../../providers/model-directory.mjs");
  const data = Array.from({length: 65}, (_, index) => ({id:"library/title-" + index}));
  const last = {id:"unfamiliar/brand-new",name:"New model",context_length:60000,
    reasoning:{mandatory:true,supported_efforts:["xhigh","minimal"]}};
  data.push(last);
  const ids = data.map(row => row.id);
  const request = async () => Response.json({data});
  const provider = {id:"catalog",presetId:"openrouter",apiKey:"fixture"};
  const [automatic,manual] = await readConnections({get:async()=>({sidepanel_connections:[
    provider, {...provider,id:"pinned",modelIds:[...ids,ids[0]]},
  ]})});
  const all = await discoverModels(automatic,request);
  assert.deepEqual(all.map(row => row.modelId),ids);
  assert.deepEqual(levels(all.at(-1)),["minimal","xhigh"]);
  assert.equal(all.at(-1).maxContextTokens,60000);
  assert.deepEqual(manual.modelIds,ids);
  assert.deepEqual(await discoverModels(manual,request),all);
  const revised = {...last,reasoning:{mandatory:false,supported_efforts:["high","none"]}};
  const changed = await discoverModels(automatic,async()=>Response.json({data:[revised]}));
  assert.deepEqual(levels(changed[0]),["off","high"]);
  assert.equal(catalog(data,"openai").length,40,"other provider previews keep their existing limit");
});

test("OpenRouter follows advertised capabilities, including for unknown vendors and exact model variants", () => {
  const [base,variant,switchable,automatic] = catalog([
    {id:"new/vendor",reasoning:{mandatory:true,supported_efforts:["high","low"]}},
    {id:"new/vendor:free",reasoning:{mandatory:false,supported_efforts:["minimal","none"]}},
    {id:"new/vendor:fast",reasoning:{mandatory:false}},
    {id:"openrouter/auto",supported_parameters:["reasoning_effort","reasoning"]},
  ]);
  assert.deepEqual(levels(base),["low","high"]);
  assert.deepEqual(levels(variant),["off","minimal"]);
  assert.deepEqual(levels(switchable),["off","on"]);
  assert.equal(levels(automatic),undefined);
  assert.deepEqual(catalog([{id:"new/vendor",reasoning:{mandatory:false}}],"openrouter",["new/vendor:free"])
    .map(levels),[undefined],"no inference from a similar ID");
});

test("OpenRouter uses the per-model effort list even when another protocol has a different default", () => {
  const [listed,unknown,fixed,chat,...others] = catalog([
    {id:"openai/gpt-5.4",reasoning:{mandatory:false,supported_efforts:["high","low"]}},
    {id:"openai/gpt-5.4:custom",reasoning_efforts:["low","high"]},
    {id:"unlisted/one",reasoning:{mandatory:true,supported_efforts:["high"]}},
    {id:"studio/transcript-author",architecture:{output_modalities:["text"]},reasoning:{mandatory:false}},
    {id:"studio/render",architecture:{output_modalities:["image"]}},
  ]);
  assert.deepEqual(levels(listed),["low","high"]);
  assert.equal(levels(unknown),undefined);
  assert.equal(levels(fixed),undefined);
  assert.deepEqual(others,[]);
  assert.equal(chat.modelId,"studio/transcript-author");
  assert.deepEqual(levels(chat),["off","on"]);
});
