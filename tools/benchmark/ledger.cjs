// The tool ledger of one hunt, read from the model requests the browser makes. Each
// request carries the whole conversation so far: every tool call with its arguments
// and its result. One entry per call id, in first-seen order, so a later request
// adds results without repeating the calls.
// 2000 characters of an argument or a result is where a diagnosis stops: the error
// output is at the start, and a whole page snapshot helps nobody in a ledger.
// calledAt and returnedAt are seconds after the hunt's first model request: a stall
// is a long gap before a call returns (a slow tool) or after one (a slow response).
const LEDGER_TEXT = 2000;
const textOf = content => typeof content === "string" ? content : Array.isArray(content) ? content.map(part => part?.text || "").join("") : "";
function toolLedger(body, ledger = new Map(), elapsed = 0) {
  for (const message of body?.messages || []) {
    for (const call of message.tool_calls || []) {
      if (ledger.has(call.id)) continue;
      ledger.set(call.id, { name: call.function?.name, arguments: String(call.function?.arguments ?? "").slice(0, LEDGER_TEXT), calledAt: elapsed });
    }
    const entry = message.role === "tool" && ledger.get(message.tool_call_id);
    if (entry && entry.result === undefined) { entry.result = textOf(message.content).slice(0, LEDGER_TEXT); entry.returnedAt = elapsed; }
  }
  return [...ledger.values()];
}
module.exports = { toolLedger, LEDGER_TEXT };
