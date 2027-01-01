// A CDP command that times out (src/worker/connection.js): an evaluate's error says what
// keeps running in the tab and how to stop it, because the timed-out script is not cancelled.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const code = fs.readFileSync(path.join(__dirname, "../../../src/worker/connection.js"), "utf8");
const TIMEOUT_MS = 3e5;

// The sender's timer is held and fired by the test, so no test waits out the real ceiling.
function fixture() {
  const timers = new Map(); let next = 1;
  const scope = vm.createContext({ console,
    setTimeout: (fn, ms) => { timers.set(next, { fn, ms }); return next++; }, clearTimeout: id => timers.delete(id),
    kiDialogError: (error, tabId, dialog, openedByAction) => Object.assign(error, { tabId, dialog, openedByAction }),
    kiBrowserChrome: { debugger: { sendCommand: () => new Promise(() => {}), onDetach: { addListener() {} } } }, chrome: { tabs: { onRemoved: { addListener() {} } } },
    g: () => null, _: () => ({ promise: new Promise(() => {}), cancel() {} }),
  });
  vm.runInContext(code, scope);
  return { scope, fire: () => { const [id, timer] = [...timers].find(([, t]) => t.ms === TIMEOUT_MS); assert.ok(timer, "the sender armed its ceiling"); timers.delete(id); timer.fn(); } };
}

test("an evaluate that times out says its script keeps running and names the reload that stops it", async () => {
  const f = fixture(), pending = f.scope.E(7, "Runtime.evaluate", { expression: "1" });
  f.fire();
  await assert.rejects(pending, error => {
    assert.match(error.message, /^Runtime\.evaluate timed out after 300s/);
    assert.match(error.message, /script from an earlier evaluate/);
    assert.match(error.message, /reload it \(navigate\)/);
    assert.match(error.message, /security_replay_request/);
    return true;
  });
});

test("any other command keeps the general timeout, which names no script", async () => {
  const f = fixture(), pending = f.scope.E(7, "Page.navigate", { url: "https://example.test/" });
  f.fire();
  await assert.rejects(pending, error => error.message === "Page.navigate timed out after 300s — the tab may be closed, crashed, or the debugger detached. Re-check the tab (list_tabs / navigate) before retrying.");
});
