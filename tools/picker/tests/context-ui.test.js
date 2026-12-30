const {createModelSettings} = require("../../../providers/model-settings.mjs");
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
function settingsScope() {
  const scope = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../providers/settings-directory.js"), "utf8").replace("export const", "const"), scope);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-settings.js"), "utf8"), scope);
  return scope;
}
test("empty workspace filters clear to all chats and focus the filter", () => {
  let focused = false;
  const scope = vm.createContext({ A: { jsx: (_, props) => props, jsxs: (_, props) => props },
    document: { querySelector: name => name === ".ki-history-filter" && { focus() { focused = true; } } } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-context-ui.js"), "utf8"), scope);
  const value = { filter: "example", setFilter(filter) { this.filter = filter; } };
  const [message, reset] = scope.KiEmptyHistory({ value, lang: "en" }).children;
  assert.equal(message.children, "No chats in this workspace.");
  assert.equal(reset.children, "Show all chats");
  reset.onClick();
  assert.equal(value.filter, "all");
  assert.ok(focused);
});
test("a missing preferred model offers a choice without changing the selection", () => {
  let chosen = false;
  const scope = vm.createContext({ A: { jsx: (_, props) => props, jsxs: (_, props) => props } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-context-ui.js"), "utf8"), scope);
  const props = { state: {}, missing: { connectionId: "mine", modelId: "missing" },
    models: [{ connectionId: "other", modelId: "missing" }], lang: "en", onChoose() { chosen = true; } };
  assert.equal(scope.KiModelNotice(props), null, "Wait until discovery finishes");
  const action = scope.KiModelNotice({ ...props, modelsReady: true }).children[1];
  assert.equal(action.children, "Choose model");
  assert.equal(chosen, false);
  action.onClick();
  assert.equal(chosen, true);
});
test("legacy settings links share the page title while the accounts view keeps its own", () => {
  const scope = settingsScope();
  for (const key of ["security", "ptk", "dast"]) assert.equal(scope.kiSettingsTitle(key, "en"), "Security testing");
  assert.equal(scope.kiSettingsTitle("authz", "en"), "Compare accounts");
});
test("every settings destination has a unique panel and localized labels, including links to old views", () => {
  const scope = settingsScope();
  const directory = vm.runInContext("kiSettingsDirectory", scope);
  const html = fs.readFileSync(path.join(__dirname, "../../../providers/providers.html"), "utf8");
  const ids = Array.from(directory.sections, item => item.id);
  assert.deepEqual(ids, ["models", "profiles", "workspaces", "tools", "security", "mcp", "local", "browser", "health"]);
  assert.equal(new Set(directory.sections.map(item => item.panel)).size, ids.length);
  for (const { id, panel } of directory.sections) {
    assert.ok(html.includes('id="' + panel + '"'), id);
    assert.equal(directory.find(id).id, id);
    assert.match(scope.kiSettingsTitle(id, "en"), /[A-Za-z]/);
    assert.match(scope.kiSettingsTitle(id, "zh-CN"), /\p{Script=Han}/u);
  }
  for (const id of ["ptk", "dast", "authz"]) {
    assert.equal(directory.find(id).id, "security");
    assert.match(scope.kiSettingsTitle(id, "zh-CN"), /\p{Script=Han}/u);
  }
  assert.equal(directory.find("constructor"), undefined);
});
test("a missing selection default never falls through to another provider or model", async () => {
  let preferred = { connectionId: "gone", modelId: "reader" };
  const other = { connectionId: "other", modelId: "reader" };
  const scope = vm.createContext({
    modelSettings: {
      preferred:async()=>preferred,
      selection:async model=>model,
      cached:async()=>({models:[{modelId:"old"}]}),
      store:async()=>{},
    },
    readConnections: async () => [{ id: "other" }, { id: "chosen" }],
    chatModelCatalog: async () => ({models:[other]}),
    discoverModels: async connection => { assert.equal(connection.id, "chosen"); return [{ modelId: "different" }]; },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-selection-model.js"), "utf8"), scope);
  assert.equal(await scope.kiSelectionModel(), null);
  preferred = { connectionId: "chosen", modelId: "reader" };
  assert.equal(await scope.kiSelectionModel(), null);
  preferred = null;
  assert.equal(await scope.kiSelectionModel(), other, "First available model applies only before any default is saved");
});
test("model inheritance uses app default instead of stale per-chat automatic pins", async () => {
  let preference = null;
  const scope = vm.createContext({ chrome: { runtime: { sendMessage: async () => ({ ok: true, result: { model: preference } }) } },
    modelSettings:createModelSettings({local:{get:async key=>{
      assert.notEqual(key,"sidepanel_session_models","stale automatic pins cannot override the default");
      return {sidepanel_last_model_v2:{connectionId:"mock",modelId:"current-default"}};
    }}}) });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-context-ui.js"), "utf8"), scope);
  const models = [{ connectionId: "mock", modelId: "old-chat-model", route:"messages" }, { connectionId: "mock", modelId: "current-default", route:"messages" }];
  assert.equal((await scope.KiResolveChatModel("chat", models)).model.modelId, "current-default");
  preference = { connectionId: "mock", modelId: "old-chat-model" };
  assert.equal((await scope.KiResolveChatModel("chat", models)).model.modelId, "old-chat-model");
  preference = { connectionId: "mock", modelId: "missing" };
  const missing = await scope.KiResolveChatModel("chat", models);
  assert.equal(missing.model, null, "Missing explicit/preferred models must not silently fall back");
  assert.equal(missing.missing, preference);
  preference = null;
  scope.modelSettings.preferred = async () => ({ connectionId: "removed", modelId: "current-default" });
  const otherProvider = await scope.KiResolveChatModel("chat", models);
  assert.equal(otherProvider.model, null, "A model ID alone cannot identify the saved default");
  assert.equal(otherProvider.missing.connectionId, "removed");
  scope.modelSettings.preferred = async () => null;
  assert.deepEqual((await scope.KiResolveChatModel("chat", models)).model, models[0], "An unset preference can use the first model");
});
test("workspace chats survive history retention without evicting unrelated user history", async () => {
  const { retentionCandidates } = await import("../../../background/chat/history.mjs");
  const records = Array.from({length:15},(_,i)=>({chatId:"project-"+i,userId:"me",lastActiveAt:i}));
  const chats = Object.fromEntries(records.map(record=>[record.chatId,{workspaceId:"project"}]));
  records.push(...Array.from({length:12},(_,i)=>({chatId:"ordinary-"+i,userId:"me",lastActiveAt:i+20})),
    {chatId:"other-account",userId:"other",lastActiveAt:1});
  const policy = {userId:"me",active:new Set(["ordinary-0"]),chats,pending:{},writing:new Map()};
  assert.deepEqual(retentionCandidates(records,policy),["ordinary-1","ordinary-2"]);
});

test("former workspace chats, restored backups and pending Undo stay outside the ordinary history limit", async () => {
  const { retentionCandidates } = await import("../../../background/chat/history.mjs");
  const records = ["kept","backup","undo","writing",...Array.from({length:11},(_,i)=>"other"+i)]
    .map((chatId,i)=>({chatId,lastActiveAt:i,userId:"me",archived:chatId==="backup"}));
  const policy = {userId:"me",active:new Set(),chats:{kept:{workspaceId:null,kept:true}},
    pending:{undo:Date.now()+5000},writing:new Map([["writing",["writing:first"]]])};
  assert.deepEqual(retentionCandidates(records,policy),["other0"]);
});
