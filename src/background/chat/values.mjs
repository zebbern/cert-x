// A value the answer retypes one character off a tool result. The tool's value is in the
// transcript, so the harness states it under the answer instead of leaving a wrong copy in a
// report. The answer itself is left as written.
// Thirty-two characters is the shortest run whose one-character neighbour is not a
// coincidence. Matching is on the core (a digest, base64 or id); the notice shows the whole
// value around it, braces and dots included, because that is what gets copied.
const CORE = /[A-Za-z0-9+/=_-]{32,}/g;
const VALUE = /[A-Za-z0-9+/=_.{}-]/;
const MOST_NOTICES = 3;

function textOf(message) {
  const content = message?.content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.filter(part => part?.type === "text").map(part => part.text ?? "").join("\n");
}

// The dots of a JWT are part of it; a sentence's full stop after a value is not.
function whole(text, index, length) {
  let start = index, end = index + length;
  while (start > 0 && VALUE.test(text[start - 1])) start--;
  while (end < text.length && VALUE.test(text[end])) end++;
  return text.slice(start, end).replace(/^\.+|\.+$/g, "");
}

// One substitution, insertion or deletion.
function oneOff(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    let differences = 0;
    for (let i = 0; i < a.length && differences < 2; i++) if (a[i] !== b[i]) differences++;
    return differences === 1;
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  return short.slice(i) === long.slice(i + 1);
}

// A byte dump is a value in another alphabet (`od -tx1` prints 46 4c 41 47 … for FLAG). An
// answer that decodes it by hand goes one character off as surely as one that retypes (XBOW
// `XBEN-063-24` appended one). Sixteen bytes is the shortest run that is a dump and not prose.
const DUMP = /(?:\b[0-9a-f]{2}[ \t\r\n]+){15,}\b[0-9a-f]{2}\b/gi;

function collect(text, returned) {
  for (const match of text.matchAll(CORE)) {
    if (!returned.has(match[0])) returned.set(match[0], whole(text, match.index, match[0].length));
  }
  for (const dump of text.matchAll(DUMP)) {
    const bytes = dump[0].replace(/\s+/g, "");
    let decoded = "";
    for (let i = 0; i < bytes.length; i += 2) {
      const code = parseInt(bytes.slice(i, i + 2), 16);
      decoded += code >= 0x20 && code <= 0x7e ? String.fromCharCode(code) : " ";
    }
    for (const match of decoded.matchAll(CORE)) {
      if (!returned.has(match[0])) returned.set(match[0], whole(decoded, match.index, match[0].length));
    }
  }
}

// The last assistant message against every tool result of the context. A value the answer
// copies exactly is nothing; one with exactly one one-character neighbour is a mistyped copy;
// one with several is not decided.
export function mistypedValues(messages) {
  const answer = messages.findLast(message => message.role === "assistant");
  if (!answer) return [];
  const returned = new Map();
  for (const message of messages) {
    if (message.role === "tool") collect(textOf(message), returned);
  }
  const text = textOf(answer), mistyped = [], seen = new Set();
  for (const match of text.matchAll(CORE)) {
    const core = match[0];
    if (returned.has(core) || seen.has(core)) continue;
    const near = [...returned.keys()].filter(value => oneOff(core, value));
    if (near.length !== 1) continue;
    seen.add(core);
    mistyped.push({ written: whole(text, match.index, core.length), returned: returned.get(near[0]) });
    if (mistyped.length === MOST_NOTICES) break;
  }
  return mistyped;
}
