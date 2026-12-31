const test = require("node:test"), assert = require("node:assert/strict");
const { toolLedger, LEDGER_TEXT } = require("./ledger.cjs");

const call = (id, name, args) => ({ id, type: "function", function: { name, arguments: JSON.stringify(args) } });
const result = (id, content) => ({ role: "tool", tool_call_id: id, content });

test("each request adds to one ledger per call, in first-seen order, with the result arriving later", () => {
  const ledger = new Map();
  const first = { messages: [{ role: "user", content: "find the flag" }, { role: "assistant", tool_calls: [call("a", "graph_write", { nodes: [{ label: "/jobs" }] }), call("b", "evaluate", { expression: "location.href" })] }, result("a", '{"counts":{"nodes":1}}')] };
  assert.deepEqual(toolLedger(first, ledger), [{ name: "graph_write", arguments: '{"nodes":[{"label":"/jobs"}]}', result: '{"counts":{"nodes":1}}' }, { name: "evaluate", arguments: '{"expression":"location.href"}' }]);
  const second = { messages: [...first.messages, result("b", [{ type: "text", text: "http://127.0.0.1" }, { type: "text", text: ":8000/" }]), { role: "assistant", tool_calls: [call("c", "click", { selector: "a" })] }] };
  assert.deepEqual(toolLedger(second, ledger), [
    { name: "graph_write", arguments: '{"nodes":[{"label":"/jobs"}]}', result: '{"counts":{"nodes":1}}' },
    { name: "evaluate", arguments: '{"expression":"location.href"}', result: "http://127.0.0.1:8000/" },
    { name: "click", arguments: '{"selector":"a"}' },
  ]);
});

test("a long result is cut to the ledger's bound, and a body Chromium did not expose changes nothing", () => {
  const long = toolLedger({ messages: [{ role: "assistant", tool_calls: [call("a", "read_page", {})] }, result("a", "x".repeat(LEDGER_TEXT * 3))] });
  assert.deepEqual(long.map(entry => [entry.name, entry.result.length]), [["read_page", LEDGER_TEXT]]);
  const ledger = new Map([["kept", { name: "navigate", arguments: "{}" }]]);
  assert.deepEqual(toolLedger(null, ledger), [{ name: "navigate", arguments: "{}" }]);
});
