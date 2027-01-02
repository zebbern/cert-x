// Whether a response has fallen into repeating itself: its last words are a short cycle said
// over and over. One hunt wrote "Go. Call. Execute. Now." for seventeen minutes, until the
// response reached the output limit with a Continue button nobody pressed.
// The last words are a cycle of at most eight words filling at least twenty-four: prose does
// not end with the same eight words three times running, and a wide table row of one value
// costs one stopped response, against seventeen minutes.
export const REPEAT_WORDS = 24, REPEAT_CYCLE = 8;
const WINDOW = REPEAT_CYCLE * 4, LOOKBACK = 4000;
export function repeatedTail(text) {
  const words = String(text ?? "").slice(-LOOKBACK).match(/\S+/g) ?? [];
  if (words.length < REPEAT_WORDS) return null;
  const recent = words.slice(-WINDOW);
  for (let size = 1; size <= REPEAT_CYCLE; size++) {
    const span = Math.floor(recent.length / size) * size;
    if (span < REPEAT_WORDS) continue;
    const block = recent.slice(-size), start = recent.length - span;
    let repeated = true;
    for (let at = start; at < recent.length; at++) if (recent[at] !== block[(at - start) % size]) { repeated = false; break; }
    // A cycle of punctuation alone is a separator row, not a response that lost its way.
    if (repeated && block.some(word => /[A-Za-z0-9]/.test(word))) return { cycle: size, words: span };
  }
  return null;
}
