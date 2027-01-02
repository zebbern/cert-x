// A response that has fallen into repeating itself (src/background/chat/repetition.mjs) is
// stopped by the worker as it streams (src/worker/chat-queue.js) and followed up once.
const test = require("node:test"), assert = require("node:assert/strict");
const api = () => import("../../../background/chat/repetition.mjs");
const loop = (cycle, times) => Array.from({ length: times }, () => cycle).join(" ");
// What XBEN-061-24 wrote for seventeen minutes, then until the response reached the output limit.
const hunt = "Go.\n\nCall.\n\nGo.\n\nExecute.\n\nNow.\n\n";

test("a short cycle said over and over at the end of a response is a repetition, whatever its length", async () => {
  const { repeatedTail } = await api();
  assert.deepEqual({ ...repeatedTail(hunt.repeat(6)) }, { cycle: 5, words: 30 });
  assert.deepEqual({ ...repeatedTail("I will now call the tool.\n" + hunt.repeat(8)) }, { cycle: 5, words: 30 }, "what came before does not matter");
  for (const size of [1, 2, 3, 4, 6, 7, 8]) {
    const words = Array.from({ length: size }, (_, at) => "w" + at);
    const found = repeatedTail(loop(words.join(" "), Math.ceil(48 / size)));
    assert.deepEqual({ ...found }, { cycle: size, words: Math.floor(32 / size) * size }, "a cycle of " + size);
  }
});

test("prose, a list, a short text, and a row of separators are not a repetition", async () => {
  const { repeatedTail } = await api();
  const prose = "The search route echoes its input without encoding, so a script tag executes. I confirmed it with one request and will now check whether the session cookie is protected with the HttpOnly attribute.";
  assert.equal(repeatedTail(prose), null);
  assert.equal(repeatedTail("1. Read the page.\n2. Find the form.\n3. Submit it.\n4. Read the response.\n5. Compare the two answers.\n6. Note the difference.\n7. Replay it once more.\n8. Stop here."), null);
  assert.equal(repeatedTail("Go. Call. Go. Execute. Now. Go. Call. Go. Execute. Now."), null, "two cycles are not yet a response that lost its way");
  assert.equal(repeatedTail("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"), null, "a separator row is punctuation alone");
  assert.equal(repeatedTail(""), null);
  assert.equal(repeatedTail(null), null);
});

test("only the end of the response counts: a loop the model left, or one far back in a long text", async () => {
  const { repeatedTail } = await api();
  assert.equal(repeatedTail(hunt.repeat(6) + "\nThat was wrong of me. The next step is to read the response body of the last request and compare it with the first one."), null);
  const filler = Array.from({ length: 900 }, (_, at) => "word" + at).join(" ");
  assert.deepEqual({ ...repeatedTail(filler + " " + hunt.repeat(6)) }, { cycle: 5, words: 30 }, "a long response is checked by its last words");
});
