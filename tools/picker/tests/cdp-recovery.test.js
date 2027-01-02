// A cdp call for a body Chrome never saw on the tab (src/worker/browser.js) names the
// network tool as the way to a body, and a tool error that carries a recovery is returned
// with it (src/worker/tools.js).
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = file => fs.readFileSync(path.join(__dirname, "../../../src/worker", file), "utf8");

// browser.js only declares at the top level; the tab, attach and send helpers are replaced here.
function cdpTool(send) {
  const scope = vm.createContext({ console });
  vm.runInContext(source("browser.js"), scope);
  Object.assign(scope, { D: async tabId => ({ id: tabId }), T: async () => {}, E: send });
  return new scope.ri();
}
const bodyCall = { _tabId: 7, method: "Network.getResponseBody", params: { requestId: "72848.10" } };
// Chrome 161's own answers, read from a debugger session.
const REFUSED = '{"code":-32000,"message":"No resource with given identifier found"}', REFUSED_ID = '{"code":-32000,"message":"No resource with given id was found"}';
const INVALID = '{"code":-32602,"message":"Invalid parameters"}';

test("a body or a post data Chrome refuses for a request it has not seen on the tab carries the network tool as the way to it", async () => {
  for (const [call, message, method] of [
    [bodyCall, REFUSED, "Network.getResponseBody"],
    [{ ...bodyCall, method: "Network.getRequestPostData" }, REFUSED_ID, "Network.getRequestPostData"],
  ]) {
    const tool = cdpTool(async () => { throw Error(message); });
    await assert.rejects(tool.execute(call), error => {
      assert.equal(error.message, `cdp: ${method} knows no request "72848.10" on this tab. A requestId belongs to the tab and the capture that saw it.`);
      assert.equal(error.recovery, 'network with cmd "start" on this tab before the request is made, cmd "list" for its requestId, cmd "detail" for its body.');
      return true;
    });
  }
});

test("any other refusal of a command is returned as Chrome gave it", async () => {
  for (const call of [{ ...bodyCall, params: {} }, { ...bodyCall, method: "Network.getRequestPostData", params: {} }]) {
    const refused = Error(INVALID);
    const tool = cdpTool(async () => { throw refused; });
    await assert.rejects(tool.execute(call), error => error === refused && error.recovery === undefined);
  }
});

test("a command that succeeds is returned as before", async () => {
  const tool = cdpTool(async () => ({ body: "aGVsbG8=", base64Encoded: true }));
  assert.deepEqual(await tool.execute(bodyCall), { body: "aGVsbG8=", base64Encoded: true });
});

// As in dispatch: the arguments go to resolveExecution, the call's signal and policy context to
// execute. The failure shape and the dialog helpers are the modules' own; the attach and
// policy helpers are stubs. The executor is built with the context's own Error, so its errors
// are of the wrapper's realm, as in the worker.
const dialogs = require("../../../src/background/browser/dialogs.mjs"), { kiReadFailure } = require("../../../src/background/browser/reading.mjs");
function run(toolFor, args) {
  const scope = vm.createContext({ console, ...dialogs, kiReadFailure, kiAdditionalTabTools: [], wP: () => ({}), EP: () => ({}), TP: async () => null, KI_POLICY_CONTEXT: Symbol("policy"),
    kiPolicyRecheck: async () => {}, kiBrowserAgentResult: async (name, args, result) => result,
    // The workspace map's plumbing lives in the security adapter, outside this executor.
    kiMapClaim: async () => {}, kiMapFeed: async () => null, kiMapHintFor: async () => null,
    Tt: () => ({ sessionName: "s", primaryTabId: 7 }), groupedTabs: async () => [7], gP: new Map([["chat", [7]]]), _P: new Map([["chat", []]]),
    hP: async () => scope.chrome.tabs.get(7), HN: () => false, SP: () => true, ensureTabGroup: async () => {}, T: async () => {}, Da: async () => {}, iP: 1e4,
    chrome: { tabs: { get: async id => ({ id, url: "https://a.test/", title: "Tab " + id }) } } });
  scope.mP = { read_page: toolFor(vm.runInContext("Error", scope)) };
  vm.runInContext(source("tools.js"), scope);
  return scope.kP("read_page", {}, "chat", false, null).resolveExecution(args).execute({ signal: new AbortController().signal, [scope.KI_POLICY_CONTEXT]: {} });
}

test("a tool error that carries a recovery is returned with it, and one without it as its message", async () => {
  const withRecovery = await run(Error => ({ async execute() { throw Object.assign(new Error("find failed: invalid CSS selector. No page action was taken."), { recovery: "Use the matching ref from the latest snapshot or find result, or supply standard CSS." }); } }), { tab: 7 });
  assert.equal(withRecovery.isError, true);
  assert.deepEqual(JSON.parse(withRecovery.output), { error: "find failed: invalid CSS selector. No page action was taken.", recovery: "Use the matching ref from the latest snapshot or find result, or supply standard CSS.", retryable: false });
  const plain = await run(Error => ({ async execute() { throw new Error("find failed: no such element"); } }), { tab: 7 });
  assert.equal(plain.output, "read_page failed: find failed: no such element");
  assert.equal(plain.isError, true);
});
