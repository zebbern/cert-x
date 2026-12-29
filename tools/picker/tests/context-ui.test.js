const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
function settingsScope() {
  const scope = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../providers/settings-directory.js"), "utf8").replace("export const", "const"), scope);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/ki-settings.js"), "utf8"), scope);
  return scope;
}
test("empty workspace filters clear to all chats and focus the filter", () => {
  let focused = false;
  const scope = vm.createContext({ A: { jsx: (_, props) => props, jsxs: (_, props) => props },
    document: { querySelector: name => name === ".ki-history-filter" && { focus() { focused = true; } } } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/ki-context-ui.js"), "utf8"), scope);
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
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/ki-context-ui.js"), "utf8"), scope);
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
    Vl: async () => preferred, fu: async () => [{ id: "other" }, { id: "chosen" }],
    mu: async () => [other], cu: model => model,
    vl: async () => ({ models: [{ modelId: "old" }] }),
    uu: async connection => { assert.equal(connection.id, "chosen"); return [{ modelId: "different" }]; },
    yl: async () => {},
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/ki-selection-model.js"), "utf8"), scope);
  assert.equal(await scope.kiSelectionModel(), null);
  preferred = { connectionId: "chosen", modelId: "reader" };
  assert.equal(await scope.kiSelectionModel(), null);
  preferred = null;
  assert.equal(await scope.kiSelectionModel(), other, "First available model applies only before any default is saved");
});
test("model inheritance uses app default instead of stale per-chat automatic pins", async () => {
  let preference = null;
  const scope = vm.createContext({ chrome: { runtime: { sendMessage: async () => ({ ok: true, result: { model: preference } }) } },
    AA: async () => ({ connectionId: "mock", modelId: "current-default" }), VA: async () => ({}), Aj: () => undefined, Mj: async model => model,
    Hj: () => { throw Error("Must not consult stale session pins when inheriting."); } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/ki-context-ui.js"), "utf8"), scope);
  const models = [{ connectionId: "mock", modelId: "old-chat-model" }, { connectionId: "mock", modelId: "current-default" }];
  assert.equal((await scope.KiResolveChatModel("chat", models)).model.modelId, "current-default");
  preference = { connectionId: "mock", modelId: "old-chat-model" };
  assert.equal((await scope.KiResolveChatModel("chat", models)).model.modelId, "old-chat-model");
  preference = { connectionId: "mock", modelId: "missing" };
  const missing = await scope.KiResolveChatModel("chat", models);
  assert.equal(missing.model, null, "Missing explicit/preferred models must not silently fall back");
  assert.equal(missing.missing, preference);
  preference = null;
  scope.AA = async () => ({ connectionId: "removed", modelId: "current-default" });
  const otherProvider = await scope.KiResolveChatModel("chat", models);
  assert.equal(otherProvider.model, null, "A model ID alone cannot identify the saved default");
  assert.equal(otherProvider.missing.connectionId, "removed");
  scope.AA = async () => null;
  assert.equal((await scope.KiResolveChatModel("chat", models)).model, models[0], "An unset preference can use the first model");
});
test("workspace chats survive history retention without evicting unrelated user history", async () => {
  const source = fs.readFileSync(path.join(__dirname, "../../../background/background.js"), "utf8");
  const start = source.indexOf("async function Vk(e,t){"), end = source.indexOf("async function Hk(e,t){", start);
  assert.ok(start > 0 && end > start);
  const records = Array.from({ length: 15 }, (_, i) => ({ chatId: "project-" + i, user: "me", lastActiveAt: i }));
  const chats = Object.fromEntries(records.map(record => [record.chatId, { workspaceId: "project" }]));
  records.push(...Array.from({ length: 12 }, (_, i) => ({ chatId: "ordinary-" + i, user: "me", lastActiveAt: i + 20 })), { chatId: "other-account", user: "other", lastActiveAt: 1 });
  const deleted = [], scope = vm.createContext({ kiContextLoad: async () => ({ chats }), kiPendingHistory: async () => ({}), kiDocumentIndex: async () => new Map(), Ek: async () => records, Pk: record => record.user, xk: async id => deleted.push(id) });
  vm.runInContext(source.slice(start, end), scope);
  await scope.Vk("me", new Set(["ordinary-0"]));
  assert.deepEqual(deleted, ["ordinary-1", "ordinary-2"]);
});
test("former workspace chats, restored backups and pending Undo stay outside the ordinary history limit", async () => {
  const source = fs.readFileSync(path.join(__dirname, "../../../background/background.js"), "utf8");
  const script = source.slice(source.indexOf("async function Vk(e,t){"), source.indexOf("async function Hk(e,t){"));
  const records = ["kept", "backup", "undo", "writing", ...Array.from({length:11}, (_,i) => "other"+i)]
    .map((chatId,i)=>({chatId,lastActiveAt:i,user:"me",archived:chatId==="backup"}));
  const deleted = [];
  const scope = vm.createContext({
    kiContextLoad: async () => ({ chats: { kept: {workspaceId:null,kept:true} } }),
    kiPendingHistory: async () => ({undo:Date.now()+5000}),
    kiDocumentIndex: async () => new Map([["writing",["writing:first"]]]),
    Ek: async () => records, Pk: item => item.user, xk: async id => deleted.push(id),
  });
  vm.runInContext(script,scope);
  await scope.Vk("me",new Set());
  assert.deepEqual(deleted,["other0"]);
});
