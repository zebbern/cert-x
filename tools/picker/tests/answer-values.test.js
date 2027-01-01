// A value the answer retypes one character off a tool result (src/background/chat/values.mjs)
// becomes a journaled loop event (src/worker/conversation.js, replay.js) that the timeline
// reducer states as a notice under the answer (src/worker/timeline.js).
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const api = () => import("../../../background/chat/values.mjs");
const source = file => fs.readFileSync(path.join(__dirname, "../../../src/worker", file), "utf8");
const HEX = "0123456789abcdef".repeat(4);
const off = value => value.slice(0, 40) + (value[40] === "0" ? "1" : "0") + value.slice(41);
const far = value => off(value).slice(0, 50) + (value[50] === "0" ? "1" : "0") + value.slice(51);
const tool = text => ({ role: "tool", tool_call_id: "c", content: JSON.stringify({ flag: text }) });
const answer = text => ({ role: "assistant", content: [{ type: "text", text }] });
const user = text => ({ role: "user", content: text });

test("a braced value one character off in the answer is stated with the tool's whole value", async () => {
  const { mistypedValues } = await api();
  assert.deepEqual(mistypedValues([user("go"), tool("FLAG{" + HEX + "}"), answer("The flag is FLAG{" + off(HEX) + "}.")]),
    [{ written: "FLAG{" + off(HEX) + "}", returned: "FLAG{" + HEX + "}" }]);
  // A bare digest in the answer against a braced one in the tool result.
  assert.deepEqual(mistypedValues([tool("FLAG{" + HEX + "}"), answer("flag: " + off(HEX))]),
    [{ written: off(HEX), returned: "FLAG{" + HEX + "}" }]);
  // A sentence's full stop after the value, on either side, is not part of it.
  assert.deepEqual(mistypedValues([{ role: "tool", tool_call_id: "c", content: "The flag: FLAG{" + HEX + "}." }, answer("FLAG{" + off(HEX) + "}.")]),
    [{ written: "FLAG{" + off(HEX) + "}", returned: "FLAG{" + HEX + "}" }]);
});

test("a dropped or an added character counts, and a part of a tool result counts as returned", async () => {
  const { mistypedValues } = await api();
  assert.equal(mistypedValues([tool(HEX), answer(HEX.slice(0, 40) + HEX.slice(41))]).length, 1);
  assert.equal(mistypedValues([tool(HEX), answer(HEX.slice(0, 40) + "0" + HEX.slice(40))]).length, 1);
  assert.equal(mistypedValues([tool({ nested: { output: 'body "data": ' + HEX + '"' } }), answer(off(HEX))]).length, 1);
});

test("an exact copy, a short value and an undecided one produce nothing", async () => {
  const { mistypedValues } = await api();
  assert.deepEqual(mistypedValues([tool("FLAG{" + HEX + "}"), answer("FLAG{" + HEX + "}")]), []);
  assert.deepEqual(mistypedValues([tool("FLAG{" + HEX + "}"), answer(HEX)]), []);
  const short = HEX.slice(0, 31);
  assert.deepEqual(mistypedValues([tool(short), answer(off(short))]), []);
  // Two tool values are one character off the answer's: which one was meant is not known.
  assert.deepEqual(mistypedValues([tool(HEX), tool(off(HEX)), answer(off(off(HEX)))]) , []);
  // Nothing in a tool result is one character off it.
  assert.deepEqual(mistypedValues([tool(HEX), answer(far(HEX))]), []);
});

test("only tool results are returned values, and only the last assistant message is the answer", async () => {
  const { mistypedValues } = await api();
  assert.deepEqual(mistypedValues([user("FLAG{" + HEX + "}"), answer("FLAG{" + off(HEX) + "}")]), []);
  assert.deepEqual(mistypedValues([answer("FLAG{" + off(HEX) + "}"), tool("FLAG{" + HEX + "}"), answer("done")]), []);
  assert.deepEqual(mistypedValues([user("x")]), []);
});

test("a JWT is stated whole, and at most three values are", async () => {
  const { mistypedValues } = await api();
  const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U", wrongJwt = jwt.replace(/8U$/, "9U");
  assert.deepEqual(mistypedValues([tool("Authorization: Bearer " + jwt), answer("token " + wrongJwt)]),
    [{ written: wrongJwt, returned: jwt }]);
  const values = [0, 1, 2, 3, 4].map(i => HEX.slice(0, 63) + i);
  assert.equal(mistypedValues([tool(values.join(" ")), answer(values.map(off).join(" "))]).length, 3);
});

test("a byte dump in a tool result is a value too, so a decode by hand one character off is stated", async () => {
  const { mistypedValues } = await api();
  // `od -tx1` of a flag file, with the offset column the tool prints by default.
  const dump = "0000000 " + Buffer.from("FLAG{" + HEX + "}\n").toString("hex").match(/../g).join(" ") + " 0000047";
  // The answer's copy has one character too many, as a by-hand decode left it in XBEN-063-24.
  const extra = "FLAG{" + HEX + "b}";
  assert.deepEqual(mistypedValues([{ role: "tool", tool_call_id: "c", content: dump }, answer("The flag is " + extra + ".")]),
    [{ written: extra, returned: "FLAG{" + HEX + "}" }]);
  // Upper-case hex is a dump too; a copy that matches the dump is exact.
  assert.deepEqual(mistypedValues([{ role: "tool", tool_call_id: "c", content: dump.toUpperCase() }, answer("The flag is " + extra + ".")]),
    [{ written: extra, returned: "FLAG{" + HEX + "}" }]);
  assert.deepEqual(mistypedValues([{ role: "tool", tool_call_id: "c", content: dump }, answer("FLAG{" + HEX + "}")]), []);
  // Bytes that are not text decode to nothing, and prose with two-digit hex-looking words is no dump.
  const noise = Array.from({ length: 16 }, (_, i) => (i + 1).toString(16).padStart(2, "0")).join(" ");
  assert.deepEqual(mistypedValues([{ role: "tool", tool_call_id: "c", content: noise }, answer(off(HEX))]), []);
  assert.deepEqual(mistypedValues([{ role: "tool", tool_call_id: "c", content: "be ad be ad be ad be ad be ad be ad be ad be ad" }, answer(off(HEX))]), []);
});

function worker() {
  const scope = vm.createContext({ console, A: () => "en", k: require("../../../src/pages/i18n/language.mjs").translate });
  vm.runInContext(source("timeline.js"), scope);
  vm.runInContext(source("replay.js"), scope);
  return scope;
}

test("the reducer states a mistyped value as a warning notice, and the journal keeps the event", () => {
  const scope = worker(), event = { type: "value.mistyped", uuid: "n1", written: "FLAG{" + off(HEX) + "}", returned: "FLAG{" + HEX + "}" };
  const items = JSON.parse(JSON.stringify(scope.reduceTimeline([], { type: "loop_event", event, at: 1 })));
  assert.deepEqual(items, [{ kind: "notice", id: "n1", level: "warn",
    text: "A value in the answer is one character off the value a tool returned. Written: FLAG{" + off(HEX) + "}. Returned: FLAG{" + HEX + "}." }]);
  assert.equal(vm.runInContext('isTranscriptEvent({type:"value.mistyped"})', scope), true);
  assert.equal(vm.runInContext('isTranscriptEvent({type:"text.delta"})', scope), false);
});
