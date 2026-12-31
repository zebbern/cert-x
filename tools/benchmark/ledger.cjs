// The tool ledger of one hunt, read from the model requests the browser makes. Each
// request carries the whole conversation so far: every tool call with its arguments
// and its result. One entry per call id, in first-seen order, so a later request
// adds results without repeating the calls.
// 2000 characters of an argument or a result is where a diagnosis stops: the error
// output is at the start, and a whole page snapshot helps nobody in a ledger.
const LEDGER_TEXT = 2000;
const textOf = content => typeof content === "string" ? content : Array.isArray(content) ? content.map(part => part?.text || "").join("") : "";
function toolLedger(body, ledger = new Map()) {
  for (const message of body?.messages || []) {
    for (const call of message.tool_calls || []) {
      const entry = ledger.get(call.id) || {};
      entry.name = call.function?.name;
      entry.arguments = String(call.function?.arguments ?? "").slice(0, LEDGER_TEXT);
      ledger.set(call.id, entry);
    }
    if (message.role === "tool" && ledger.has(message.tool_call_id)) ledger.get(message.tool_call_id).result = textOf(message.content).slice(0, LEDGER_TEXT);
  }
  return [...ledger.values()];
}
module.exports = { toolLedger, LEDGER_TEXT };
