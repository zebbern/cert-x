// A subagent's model (src/worker/delegation.js): the chat's own, unless its workspace
// or profile names one; the chat's again, with a hint, when that one cannot be had.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const code = fs.readFileSync(path.join(__dirname, "../../../src/worker/delegation.js"), "utf8");

function fixture({ context = {}, selection = { connectionId: "p", modelId: "fast" }, failure = "" } = {}) {
  const runs = [], connected = [], parentLlm = { systemPrompt: "system" };
  const scope = vm.createContext({ console, AbortController, DOMException, crypto: { randomUUID: () => "child" },
    Ot() {}, kt() {}, Tt: () => ({ primaryTabId: 7 }), kiRetryable: () => false, classifyFailure: () => ({ cls: "unknown" }),
    kiContextFor: () => context,
    kiModelForContext: async () => { if (failure) throw Error(failure); return { selection, failures: [] }; },
    connectChatModel: async (...args) => { connected.push(args); return { llm: { modelName: "fast" } }; },
    runConversation: async request => { runs.push(request); return { result: { stopReason: "done" }, messages: [{ role: "assistant", content: [{ type: "text", text: "found" }] }] }; },
  });
  vm.runInContext(code, scope);
  return { runs, connected, parentLlm, start: (overrides = {}) => scope.oP({ prompt: "enumerate", parentConversationId: "chat", parentToolCallId: "call", llm: parentLlm, parentSignal: new AbortController().signal, ...overrides }) };
}

test("a subagent runs on the chat's model and connects nothing while no subagent model is set", async () => {
  const f = fixture({ context: { subagentModel: null } }), result = await f.start();
  assert.equal(f.runs.length, 1); assert.equal(f.runs[0].llm, f.parentLlm); assert.equal(f.connected.length, 0);
  // Plain text: the result is an object of another realm.
  assert.deepEqual(JSON.parse(JSON.stringify(result)), { text: "found", tabId: 7 });
});

test("a subagent model is connected with the chat's system prompt and is what the subagent runs on", async () => {
  const subagentModel = { connectionId: "p", modelId: "fast" }, f = fixture({ context: { subagentModel }, selection: { ...subagentModel, route: "chat-completions" } }), result = await f.start();
  assert.equal(f.runs[0].llm.modelName, "fast"); assert.notEqual(f.runs[0].llm, f.parentLlm);
  assert.deepEqual(f.connected, [[{ ...subagentModel, route: "chat-completions" }, "system"]]);
  assert.equal(result.detailHint, undefined);
});

test("a subagent model that cannot be had sends the subagent back on the chat's model, and its result says so", async () => {
  for (const options of [{ selection: null }, { failure: "catalog offline" }]) {
    const f = fixture({ context: { subagentModel: { connectionId: "p", modelId: "fast" } }, ...options }), result = await f.start();
    assert.equal(f.runs[0].llm, f.parentLlm, JSON.stringify(options));
    assert.match(result.detailHint, /fast/); assert.match(result.detailHint, /chat's model/);
  }
});

test("an abort while the subagent model is resolved stops the subagent instead of falling back", async () => {
  const f = fixture({ context: { subagentModel: { connectionId: "p", modelId: "fast" } }, failure: "aborted" });
  await assert.rejects(f.start({ parentSignal: AbortSignal.abort() }), /aborted/);
  assert.equal(f.runs.length, 0);
});
