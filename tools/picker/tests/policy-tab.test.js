// The per-tab queue in kiPolicyWrap: calls on one tab take turns, calls on
// different tabs or with no tab overlap, a call aborted while it waits leaves
// the queue at once, and a failing call does not block the next.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const code = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-permissions.js"), "utf8");
const scope = vm.createContext({ console, crypto: { randomUUID: () => "id", subtle: {} }, chrome: { storage: { onChanged: { addListener() {} } }, runtime: { id: "test", getURL: file => "chrome-extension://test/" + file, onMessage: { addListener() {} } } } });
vm.runInContext(code, scope);
const tab = scope.kiPolicyTab;
const tick = () => new Promise(resolve => setTimeout(resolve, 20));

test("calls on one tab take turns and the next one starts when the one before it settles", async () => {
  let release; const gate = new Promise(resolve => { release = resolve; }), order = [];
  const first = tab(7, async () => { order.push("first"); await gate; order.push("first done"); });
  const second = tab(7, async () => { order.push("second"); });
  await tick(); assert.deepEqual(order, ["first"]);
  release(); await Promise.all([first, second]);
  assert.deepEqual(order, ["first", "first done", "second"]);
});

test("calls on different tabs, or with no tab, overlap", async () => {
  let release; const gate = new Promise(resolve => { release = resolve; }), order = [];
  const held = tab(7, async () => { await gate; }), otherTab = tab(8, async () => { order.push("8"); }), noTab = tab(null, async () => { order.push("none"); });
  await Promise.all([otherTab, noTab]); await tick();
  assert.deepEqual(order.sort(), ["8", "none"], "neither waited for the held call on tab 7"); release(); await held;
});

test("a call aborted while it waits on a tab leaves the queue and does not block the one after it", async () => {
  let release; const gate = new Promise(resolve => { release = resolve; });
  const held = tab(7, () => gate), waiting = new AbortController(), order = [];
  const second = tab(7, async () => { order.push("second"); }, waiting.signal), rejected = assert.rejects(second, error => error.name === "AbortError");
  waiting.abort(new DOMException("Turn stopped", "AbortError")); await rejected; await tick();
  const third = tab(7, async () => { order.push("third"); });
  await tick(); assert.deepEqual(order, []); release();
  await Promise.all([held, third]); assert.deepEqual(order, ["third"]);
});

test("a failing call releases the next one and returns its own result", async () => {
  const failure = tab(9, async () => { throw Error("tool failed"); }), after = tab(9, async () => "result");
  await assert.rejects(failure, /tool failed/); assert.equal(await after, "result");
});
