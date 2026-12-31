// The fallback chain a failed turn continues on, and a turn's model selection
// with a fallback preference. The chain builder is in ki-context.js.
const { test } = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const plain = value => JSON.parse(JSON.stringify(value));
const connections = [
  { id: "or", label: "OpenRouter", modelIds: ["a/one", "a/two", "a/three"] },
  { id: "local", label: "Local", modelIds: ["b/one"] },
];
function load() {
  const requested = [];
  const context = vm.createContext({ console, chrome: { runtime: { onMessage: { addListener() {} }, getURL: () => "" } }, readConnections: async () => connections,
    chatModelCatalog: async ({ connectionId, modelId }) => { requested.push(connectionId + "/" + modelId); return { models: [{ connectionId, modelId }] }; },
    modelSettings: { preferred: async () => ({ connectionId: "or", modelId: "a/one" }), resolve: async (models, preference) => models.find(model => model.modelId === preference?.modelId) || models[0] } });
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, "../../../src/adapters/ki-context.js"), "utf8"), context);
  return { context, requested };
}

test("a missing model tries its connection's other models first, then other connections, in picker order", async () => {
  const { context } = load();
  assert.deepEqual(plain(await context.kiModelFallback({ connectionId: "or", modelId: "a/two" }, "model-unavailable", new Set(["or/a/two"]))), { connectionId: "or", modelId: "a/one" });
  // A rejected key, a spent quota, a bad setting or a removed connection is the connection's own: only another connection continues.
  for (const cls of ["auth", "quota-exhausted", "connection-gone", "no-api-key", "client-config"]) {
    assert.deepEqual(plain(await context.kiModelFallback({ connectionId: "or", modelId: "a/one" }, cls, new Set())), { connectionId: "local", modelId: "b/one" }, cls);
  }
  // A tried model is never repeated; an exhausted chain ends the turn.
  assert.equal(await context.kiModelFallback({ connectionId: "or", modelId: "a/one" }, "auth", new Set(["or/a/one", "local/b/one"])), null);
  // A failure the same model may survive, a content filter and an empty selection do not switch models.
  for (const cls of ["rate-limited", "network", "timeout", "filtered", "partial-reply", "unexpected"]) assert.equal(await context.kiModelFallback({ connectionId: "or", modelId: "a/one" }, cls, new Set()), null, cls);
  assert.equal(await context.kiModelFallback(null, "auth", new Set()), null, "no model was selected");
});

test("a turn's model selection takes a fallback preference over the chat's own model", async () => {
  const { context, requested } = load();
  const chat = { model: { connectionId: "or", modelId: "a/one" } };
  const chosen = await context.kiModelForContext(chat, undefined, { connectionId: "local", modelId: "b/one" });
  assert.deepEqual(requested, ["local/b/one"]);
  assert.deepEqual(plain(chosen.selection), { connectionId: "local", modelId: "b/one" });
  await context.kiModelForContext(chat, undefined);
  assert.deepEqual(requested, ["local/b/one", "or/a/one"], "without a preference the chat's model is selected");
});
