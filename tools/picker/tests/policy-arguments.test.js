// The argument check in kiPolicyWrap. The bundle has no schema validation, so
// the wrapper checks each call: it fixes what is unambiguous, and answers the
// rest with the expected shape and the model's own call corrected.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const code = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-permissions.js"), "utf8");
const tabs = [{ tabId: 11, url: "https://github.com/a/repo/pull/4", title: "PR #4" }, { tabId: 12, url: "https://github.com/a/other", title: "other" }, { tabId: 13, url: "https://example.test/app", title: "App" }];
const scope = vm.createContext({ console, crypto: { randomUUID: () => "id", subtle: {} }, kiOpenTabs: async () => tabs,
  chrome: { storage: { local: { get: async () => ({ sidepanel_approval_mode: "full_access" }), set: async () => {} }, onChanged: { addListener() {} } }, runtime: { id: "test", getURL: file => "chrome-extension://test/" + file, onMessage: { addListener() {} } } } });
vm.runInContext(code, scope);
const check = (parameters, supplied) => scope.kiPolicyArguments("tool", parameters, supplied);
const click = { type: "object", properties: { selector: { type: "string" }, tab: { type: "integer" }, snapshot: { type: "boolean" } } };
const evaluate = { type: "object", properties: { code: { type: "string" }, tab: { type: "integer" } }, required: ["code"] };

test("a valid call runs unchanged", async () => {
  const checked = await check(evaluate, { code: "1 + 1", tab: 12 });
  assert.deepEqual(JSON.parse(JSON.stringify(checked)), { args: { code: "1 + 1", tab: 12 }, changed: false });
});

test("a missing required argument comes back with the expected shape and a corrected example", async () => {
  const checked = await check(evaluate, { tab: 12 });
  assert.deepEqual(JSON.parse(JSON.stringify(checked)), { problems: ["code is required"], expected: { code: "a string" }, example: { tab: 12, code: "<value>" } });
});

test("one unknown argument beside one missing one is a misnaming: the example shows it renamed", async () => {
  const checked = await check(evaluate, { expression: "1 + 1" });
  assert.equal(checked.problems[0], "code is required; expression is not an argument of tool");
  assert.deepEqual(JSON.parse(JSON.stringify(checked.example)), { code: "1 + 1" });
});

test("a numeric string is a number, and a number is a string, when the schema says so", async () => {
  const fixed = await check(click, { selector: 42, tab: "12" });
  assert.deepEqual(JSON.parse(JSON.stringify(fixed)), { args: { selector: "42", tab: 12 }, changed: true });
});

test("a wrong type that cannot be read another way is refused", async () => {
  const checked = await check(click, { selector: { deep: true } });
  assert.deepEqual([...checked.problems], ["selector must be a string"]);
  const enum_ = await check({ type: "object", properties: { encoding: { type: "string", enum: ["text", "base64"] } } }, { encoding: "hex" });
  assert.deepEqual([...enum_.problems], ["encoding must be one of text, base64"]); assert.equal(enum_.expected.encoding, "one of text, base64"); assert.equal(enum_.example.encoding, "text");
});

test("a tab named by one unique piece of URL or exact title is that tab", async () => {
  const byUrl = await check(click, { selector: "a", tab: "pull/4" }), byTitle = await check(click, { selector: "a", tab: "app" });
  assert.equal(byUrl.args.tab, 11); assert.equal(byUrl.changed, true); assert.equal(byTitle.args.tab, 13);
});

test("an ambiguous tab name is refused with the tabs that match, an unknown one with the open tabs", async () => {
  const many = await check(click, { selector: "a", tab: "github" }), none = await check(click, { selector: "a", tab: "no such tab" });
  assert.equal(many.problems[0], 'tab "github" names more than one open tab');
  assert.deepEqual(JSON.parse(JSON.stringify(many.expected.tabs)), tabs.slice(0, 2));
  assert.equal(none.problems[0], 'tab "no such tab" names no open tab'); assert.deepEqual(JSON.parse(JSON.stringify(none.expected.tabs)), tabs);
});

test("a required free-form object left out is the empty object; misnamed, or declared, it is not guessed", async () => {
  const recipe = { type: "object", properties: { name: { type: "string" }, args: { type: "object", additionalProperties: true } }, required: ["name", "args"] };
  const empty = await check(recipe, { name: "login" }), misnamed = await check(recipe, { name: "login", arguments: { user: "a" } });
  assert.deepEqual(JSON.parse(JSON.stringify(empty)), { args: { name: "login", args: {} }, changed: true });
  assert.equal(misnamed.problems[0], "args is required; arguments is not an argument of tool"); assert.deepEqual(JSON.parse(JSON.stringify(misnamed.example)), { name: "login", args: { user: "a" } });
  const drag = { type: "object", properties: { from: { type: "object", properties: { x: { type: "number" }, y: { type: "number" } } } }, required: ["from"] };
  assert.deepEqual([...(await check(drag, {})).problems], ["from is required"]);
  // Two missing arguments and one unknown: which one it names is a guess, so nothing is renamed or defaulted.
  const two = await check(recipe, { arguments: { user: "a" } });
  assert.deepEqual([...two.problems], ["name is required", "args is required"]);
  // An unknown argument whose value does not fit is not a misnaming either.
  const beside = await check(recipe, { name: "login", extra: 1 });
  assert.deepEqual([...beside.problems], ["args is required"]); assert.deepEqual(JSON.parse(JSON.stringify(beside.example)), { name: "login", extra: 1, args: {} });
});

test("through the wrapper: a refused call answers with the correction and never reaches the tool; a fixed one runs with the fixed arguments", async () => {
  const ran = [];
  const tool = { name: "evaluate", parameters: evaluate, resolveExecution: args => ({ approvalRule: "allow", execute: async () => { ran.push(args); return { output: "ran " + JSON.stringify(args) }; } }) };
  const wrapped = scope.kiPolicyWrap(tool, "chat"), context = { signal: new AbortController().signal, toolCallId: "call" };
  const refused = await wrapped.resolveExecution({ expression: "1 + 1" }).execute(context);
  assert.equal(refused.isError, true); assert.deepEqual(ran, []);
  const payload = JSON.parse(refused.output);
  assert.equal(payload.error, 'Invalid arguments for "evaluate".'); assert.deepEqual(payload.example, { code: "1 + 1" }); assert.equal(payload.recovery, "Call evaluate again with the corrected arguments.");
  const fixed = await wrapped.resolveExecution({ code: "1 + 1", tab: "pull/4" }).execute(context);
  assert.equal(fixed.output, 'ran {"code":"1 + 1","tab":11}');
});
