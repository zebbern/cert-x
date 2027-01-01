// An evaluate that times out (src/worker/connection.js, src/worker/page-state.js): the error
// says its script keeps running, the tab refuses evaluate until it is reloaded, and a
// reload or a close lifts that.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = file => fs.readFileSync(path.join(__dirname, "../../../src/worker", file), "utf8");
const TIMEOUT_MS = 3e5;

// The sender's timer is held and fired by the test, so no test waits out the real ceiling.
function fixture() {
  const timers = new Map(), listeners = {}, released = []; let next = 1;
  const listen = (area, name) => ({ addListener: fn => { listeners[area + "." + name] = fn; } });
  const scope = vm.createContext({ console,
    setTimeout: (fn, ms) => { timers.set(next, { fn, ms }); return next++; }, clearTimeout: id => timers.delete(id),
    kiDialogError: (error, tabId, dialog, openedByAction) => Object.assign(error, { tabId, dialog, openedByAction }),
    kiBrowserChrome: { debugger: { sendCommand: () => new Promise(() => {}), onDetach: { addListener() {} }, release: (target, method) => { released.push([target.tabId, method]); } } },
    chrome: { tabs: { onRemoved: listen("tabs", "onRemoved") }, webNavigation: { onCommitted: listen("webNavigation", "onCommitted") } },
    g: () => null, _: () => ({ promise: new Promise(() => {}), cancel() {} }), ie: new Map(),
  });
  vm.runInContext(source("connection.js"), scope);
  vm.runInContext(source("page-state.js"), scope);
  return { scope, listeners, released, fire: () => { const [id, timer] = [...timers].find(([, t]) => t.ms === TIMEOUT_MS); assert.ok(timer, "the sender armed its ceiling"); timers.delete(id); timer.fn(); } };
}

test("an evaluate that times out says its script keeps running, refuses the tab and names the reload", async () => {
  const f = fixture(), pending = f.scope.E(7, "Runtime.evaluate", { expression: "1" });
  f.fire();
  await assert.rejects(pending, error => {
    assert.match(error.message, /^Runtime\.evaluate timed out after 300s\. Its script keeps running in the tab, so evaluate is refused there until the tab is reloaded \(navigate to its URL\), which stops the script\. For many requests, run them in parallel or in batches, or send them with security_replay_request\.$/);
    return true;
  });
  assert.equal(f.scope.kiHungScripts.has(7), true);
  // The command is still before Chrome and holds the tab's queue: the queue is let past it.
  assert.deepEqual(f.released, [[7, "Runtime.evaluate"]]);
});

test("a marked tab refuses evaluate before anything runs, and an unmarked one evaluates", async () => {
  const f = fixture(), tool = new f.scope.pn(), attached = [];
  // The evaluate tool resolves the tab, attaches and sends through these; here they only record.
  Object.assign(f.scope, { D: tabId => ({ id: tabId }), T: async tabId => { attached.push(tabId); }, E: async () => ({ result: { type: "number", value: 1 } }) });
  f.scope.kiHungScripts.add(7);
  await assert.rejects(tool.execute({ code: "1", _tabId: 7 }), error => error.message === "evaluate refused: the script of an earlier evaluate timed out and may still be running in this tab. Reload the tab (navigate to its URL), then evaluate again.");
  assert.deepEqual(attached, [], "nothing was attached in the marked tab");
  f.scope.kiHungScripts.delete(7);
  assert.deepEqual(JSON.parse(JSON.stringify(await tool.execute({ code: "1", _tabId: 7 }))), { type: "number", value: 1 });
  assert.deepEqual(attached, [7]);
});

test("a reload of the tab's main frame, or its close, lifts the refusal; a sub-frame does not", () => {
  const f = fixture(), hung = f.scope.kiHungScripts;
  hung.add(7); f.listeners["webNavigation.onCommitted"]({ frameId: 0, tabId: 7 }); assert.equal(hung.has(7), false);
  hung.add(7); f.listeners["webNavigation.onCommitted"]({ frameId: 3, tabId: 7 }); assert.equal(hung.has(7), true);
  f.listeners["tabs.onRemoved"](7); assert.equal(hung.has(7), false);
});

test("any other command keeps the general timeout and marks nothing", async () => {
  const f = fixture(), pending = f.scope.E(7, "Page.navigate", { url: "https://example.test/" });
  f.fire();
  await assert.rejects(pending, error => error.message === "Page.navigate timed out after 300s — the tab may be closed, crashed, or the debugger detached. Re-check the tab (list_tabs / navigate) before retrying.");
  assert.equal(f.scope.kiHungScripts.has(7), false);
  assert.deepEqual(f.released, [[7, "Page.navigate"]], "any timed-out command lets the tab's queue past it");
});

test("an evaluate that ran twenty seconds or more says so and points at sending requests together", async () => {
  const f = fixture(), tool = new f.scope.pn(); let clock = 1e12;
  f.scope.Date = class extends Date { static now() { return clock; } };
  Object.assign(f.scope, { D: tabId => ({ id: tabId }), T: async () => {}, E: async () => { clock += 25000; return { result: { type: "number", value: 1 } }; } });
  const slow = await tool.execute({ code: "1", _tabId: 7 });
  assert.equal(slow.detailHint, "This script ran 25 s. If it awaited requests one after another, send independent ones together (Promise.all) to finish in the time of the slowest.");
  assert.deepEqual(JSON.parse(JSON.stringify(slow)), { type: "number", value: 1, detailHint: slow.detailHint });
  Object.assign(f.scope, { E: async () => { clock += 19000; return { result: { type: "number", value: 1 } }; } });
  assert.deepEqual(JSON.parse(JSON.stringify(await tool.execute({ code: "1", _tabId: 7 }))), { type: "number", value: 1 });
});
