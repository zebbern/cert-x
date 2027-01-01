// A failed tab reference (src/worker/tools.js) carries the tabs this conversation can still
// use, so the model picks one instead of spending a turn on list_tabs.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const code = fs.readFileSync(path.join(__dirname, "../../../src/worker/tools.js"), "utf8");

function fixture({ session, grouped = [], owned = [], borrowed = [], live = {} }) {
  const scope = vm.createContext({ console, mP: { read_page: {} }, kiAdditionalTabTools: [], wP: () => ({}), EP: () => ({}), TP: async () => null, KI_POLICY_CONTEXT: Symbol("policy"),
    Tt: () => session, groupedTabs: async () => grouped, gP: new Map([["chat", owned]]), _P: new Map([["chat", borrowed]]),
    hP: async () => { try { return await scope.chrome.tabs.get(session.primaryTabId); } catch { return null; } },
    chrome: { tabs: { get: async id => { if (!live[id]) throw Error("No tab with id: " + id + "."); return live[id]; } } },
  });
  vm.runInContext(code, scope);
  // As in dispatch: the arguments go to resolveExecution, the call's signal and policy context to execute.
  const run = args => scope.kP("read_page", {}, "chat", false, null).resolveExecution(args).execute({ signal: new AbortController().signal, [scope.KI_POLICY_CONTEXT]: {} });
  const failed = async args => { const result = await run(args); assert.equal(result.isError, true); return JSON.parse(result.output); };
  return { failed };
}
const tab = (id, url, lastAccessed) => ({ id, url, title: "Tab " + id, lastAccessed });

test("a tab outside the session lists the session's tabs, the working tab first and then the most recently used", async () => {
  const f = fixture({ session: { sessionName: "s", primaryTabId: 7 }, grouped: [7, 9], borrowed: [5], live: { 5: tab(5, "https://c.test/", 9), 7: tab(7, "https://a.test/", 1), 9: tab(9, "https://b.test/", 5) } });
  const result = await f.failed({ tab: 99 });
  assert.match(result.recovery, /^Tool read_page failed: tab 99 is not part of this session\. .*list_tabs\.$/);
  assert.equal(result.success, false); assert.equal(result.retryable, false);
  assert.deepEqual(result.tabs.map(entry => entry.tabId), [7, 5, 9]);
  assert.deepEqual(result.tabs[0], { tabId: 7, url: "https://a.test/", title: "Tab 7" });
});

test("a tab that closed lists what is left", async () => {
  const f = fixture({ session: { sessionName: "s", primaryTabId: 7 }, grouped: [7, 9], live: { 7: tab(7, "https://a.test/", 1) } });
  const result = await f.failed({ tab: 9 });
  assert.match(result.recovery, /^Tool read_page failed: tab 9 is no longer available\. .*list_tabs\.$/);
  assert.deepEqual(result.tabs.map(entry => entry.tabId), [7]);
});

test("no working tab names attach_tab while the conversation still has a tab, and navigate once it has none", async () => {
  const attached = await fixture({ session: { sessionName: "s", primaryTabId: 7 }, grouped: [9], live: { 9: tab(9, "https://b.test/", 1) } }).failed({});
  assert.match(attached.recovery, /^Tool read_page failed: no active tab found\. Call attach_tab .*tabId/);
  assert.deepEqual(attached.tabs.map(entry => entry.tabId), [9]);
  const navigated = await fixture({ session: { sessionName: "s", primaryTabId: 7 }, live: {} }).failed({});
  assert.match(navigated.recovery, /^Tool read_page failed: no active tab found\. Call navigate with the target URL/);
  assert.equal(Object.hasOwn(navigated, "tabs"), false);
});

test("the list is bounded to ten tabs", async () => {
  const ids = Array.from({ length: 12 }, (_, index) => 20 + index);
  const f = fixture({ session: { sessionName: "s", primaryTabId: 7 }, grouped: ids, live: Object.fromEntries(ids.map((id, index) => [id, tab(id, "https://t" + id + ".test/", index)])) });
  const result = await f.failed({ tab: 99 });
  assert.equal(result.tabs.length, 10); assert.deepEqual([20, 21].filter(id => result.tabs.some(entry => entry.tabId === id)), [], "the two least recently used fall off");
});
