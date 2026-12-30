const { test } = require("node:test");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-history-worker.js"), "utf8");
const week = 7 * 24 * 60 * 60 * 1000;

// A synthetic clock advances the real worker code to the exact deletion boundary.
async function fixture(stored = {}) {
  const state = { now: 100, saved: { ...stored }, active: new Set(), deleted: [], errors: [] };
  const scope = vm.createContext({
    Date: { now: () => state.now },
    setTimeout(fn, ms) { state.fire = () => { state.now += ms; return fn(); }; return 1; },
    clearTimeout() { state.fire = null; },
    chrome: {
      alarms: {
        create: (name, options) => { state.alarm = { name, ...options }; },
        clear: () => { state.alarm = null; },
        onAlarm: { addListener: fn => { state.wake = async () => {
          const { name, when } = state.alarm;
          state.now = when;
          fn({ name });
          await vm.runInContext("kiHistoryWrites", scope);
        }; } },
      },
      runtime: { sendMessage: async msg => state.errors.push(msg.error) },
      storage: { local: {
        get: async () => ({ ki_history_removals: { ...state.saved } }),
        set: async data => {
          if (state.failWrite) throw Error("Storage unavailable");
          state.saved = { ...data.ki_history_removals };
        },
      } },
    },
    activeHistoryChats: async () => state.active,
    XL: async id => { if (state.failDelete) throw Error("Write failed"); state.deleted.push(id); },
  });
  vm.runInContext(source, scope);
  await vm.runInContext("kiHistoryWrites", scope);
  state.act = scope.kiChangeHistoryRemoval;
  return state;
}

test("each deletion has its own deadline and Undo cancels just the selected record", async () => {
  const s = await fixture();
  await Promise.all(["first", "second"].map(id => s.act(id, "delay")));
  assert.deepEqual(s.saved, { first: 10100, second: 10100 });
  s.now += 3000;
  await s.act("second", "delay");
  assert.equal(s.saved.second, 10100, "Repeated clicks must not stretch the original deadline");
  assert.ok((await s.act("first", "undo")).success);
  assert.deepEqual(s.deleted, []);
  await s.fire();
  assert.equal(s.now, 10100);
  assert.equal(s.saved.second.expiresAt, 10100 + week);
  assert.deepEqual(s.deleted, []);
  assert.equal((await s.act("second", "undo")).error, "expired");
  await s.wake();
  assert.deepEqual(s.deleted, ["second"]);
  assert.deepEqual(s.saved, {});
  assert.equal((await s.act("second", "undo")).error, "expired");
  assert.equal(s.fire, null);
});

test("worker restart finishes overdue removals, schedules later ones and honors Delete now", async () => {
  const s = await fixture({ older: {expiresAt:90}, newer: 6000 });
  assert.deepEqual(s.deleted, ["older"]);
  assert.equal(typeof s.fire, "function");
  assert.ok((await s.act("newer", "now")).success);
  assert.deepEqual(s.deleted, ["older", "newer"]);
  assert.deepEqual(s.saved, {});
  assert.equal(s.fire, null);
});

test("restore selected or all recently deleted chats without restoring pending or expired ones", async () => {
  const s = await fixture({ one: 55, two: 70, three: 95, newer: 6000 });
  assert.equal(s.saved.one.expiresAt, 55 + week);
  assert.equal((await s.act("newer","restore")).error, "expired");
  assert.equal((await s.act("one","restore")).success, true);
  assert.equal(s.saved.one, undefined);
  assert.equal(s.alarm.when, 70 + week);
  s.failWrite = true;
  await assert.rejects(s.act("two", "restore", ["two","three"]), /Storage unavailable/);
  assert.equal(s.saved.two.expiresAt, 70 + week);
  s.failWrite = false;
  assert.equal((await s.act("two", "restore", ["two","three"])).success, true);
  assert.deepEqual(s.saved,{newer:6000});
  assert.equal(s.alarm.when, 6000 + week);
  s.now = s.alarm.when;
  assert.equal((await s.act("newer","restore")).error, "expired");
  await s.wake();
  assert.deepEqual(s.deleted, ["newer"]);
  assert.equal(s.alarm, null);
});

test("a conversation made active during Undo survives, and a rejected write does not hide it", async () => {
  const s = await fixture();
  await s.act("open", "delay");
  s.active.add("open");
  await s.fire();
  assert.equal((await s.act("open", "now")).error, "active");
  s.failDelete = true;
  await s.act("unwritable", "delay");
  await s.fire();
  await s.wake();
  assert.deepEqual(s.deleted, []);
  assert.deepEqual(s.saved, {});
  assert.deepEqual(s.errors, ["active", "delete"]);
});

test("a failed storage write cannot acknowledge an Undo or lose its schedule", async () => {
  const s = await fixture();
  await s.act("first", "delay");
  s.failWrite = true;
  await assert.rejects(s.act("first", "undo"), /Storage unavailable/);
  assert.equal(typeof s.fire, "function");
  s.failWrite = false;
  assert.ok((await s.act("first", "undo")).success);
  assert.deepEqual(s.deleted, []);
  assert.equal(s.fire, null);
});
