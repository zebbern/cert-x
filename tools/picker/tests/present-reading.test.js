const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = ["ki-present-reading.js", "ki-passage-ui.js"]
  .map(file => fs.readFileSync(path.join(__dirname, "../../../src/adapters", file), "utf8")).join("\n");

const device = { name: "Offline English", lang: "en-US", voiceURI: "local", localService: true };
const remote = { name: "Other English", lang: "en-US", voiceURI: "other", localService: false };

function fixture() {
  const spoken = [], events = [];
  const synth = {
    voices: [remote, device],
    getVoices() { return this.voices.map(v => ({ ...v })); },
    speak(job) { spoken.push(job); job.onstart(); },
    cancel() { events.push("cancel"); },
    pause() { events.push("pause"); this.paused = true; },
    resume() { events.push("resume"); this.paused = false; },
  };
  const jsx = (tag, props) => ({ tag, ...props });
  const scope = vm.createContext({ ...require("../../../pages/documents/references.mjs"),
    URL, A: { jsx, jsxs: jsx }, speechSynthesis: synth,
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
  });
  vm.runInContext(source, scope);
  return { scope, spoken, events, synth };
}

test("citation claims remain paired with visible hosts, with unsafe targets rendered as plain text", () => {
  const { scope } = fixture();
  const title = "<b>Club rules</b>";
  const urls = ["https://club.example:8443/policies", "http://books.example/", "javascript:bad()", "data:text/plain,no", "https://example.org@wrong.example/", "/relative"];
  const data = { sources: urls.map((url, i) => ({ title, url, claim: "Claim " + i })) };
  const view = scope.KiReadingSources({ data, lang: "en" });
  assert.match(view.children[0].children, /haven’t been verified/);
  const rows = view.children[1].children;
  assert.equal(rows.length, urls.length);
  for (const [i, row] of rows.entries()) {
    const [claim, item] = row.children;
    assert.equal(claim.children, "Claim " + i);
    assert.equal(item.children[0].children, title);
    if (i < 2) {
      assert.equal(item.tag, "a");
      assert.equal(item.href, urls[i]);
      assert.equal(item.rel, "noopener noreferrer");
      assert.equal(item.target, "_blank");
      assert.equal(item.children[1].children, new URL(urls[i]).host);
    } else {
      assert.equal(item.tag, "span");
      assert.equal(item.href, undefined);
    }
  }
});

test("only a currently installed on-device voice may speak, including after the voice list changes", () => {
  const { scope, synth, spoken } = fixture();
  const phases = [], report = phase => phases.push(phase);
  assert.deepEqual(scope.kiReadingVoices(synth).map(v => v.name), [device.name]);
  scope.kiReadingPlay(synth, {}, "Hello", remote, 1, report);
  synth.voices = [remote];
  scope.kiReadingPlay(synth, {}, "Hello", device, 1, report);
  assert.equal(spoken.length, 0);
  assert.deepEqual(phases, ["unavailable", "unavailable"]);
  assert.equal(scope.kiReadingVoices(undefined).length, 0);
});

test("speech preserves all sentences and rate, and stops on a playback error", () => {
  const { scope, synth, spoken } = fixture();
  const input = "First sentence. Next sentence! 你好。";
  const report = [];
  scope.kiReadingPlay(synth, {}, input, device, 1.5, phase => report.push(phase));
  assert.equal(spoken.length, 1);
  for (const job of spoken) {
    assert.equal(job.voice.localService, true);
    assert.equal(job.lang, "en-US");
    assert.equal(job.rate, 1.5);
    job.onend();
  }
  assert.ok(spoken.length > 1);
  assert.equal(spoken.map(job => job.text).join(""), input);
  assert.equal(report.at(-1), "finished");
  scope.kiReadingPlay(synth, {}, input, device, 1, phase => report.push(phase));
  spoken.at(-1).onerror();
  spoken.at(-1).onend();
  assert.equal(report.at(-1), "failed");
});

test("a newer card takes playback, old callbacks and unmounts cannot interrupt it", () => {
  const { scope, synth, spoken, events } = fixture();
  const a = {}, b = {}, first = [], second = [];
  scope.kiReadingPlay(synth, a, "Hello. More.", device, 1, phase => first.push(phase));
  synth.pause();
  scope.kiReadingPlay(synth, b, "Other text", device, 1, phase => second.push(phase));
  assert.deepEqual(events, ["pause", "cancel", "resume"]);
  assert.equal(first.at(-1), "idle");
  scope.kiReadingStop(a, null);
  spoken[0].onerror(); spoken[0].onend();
  assert.equal(spoken.length, 2);
  assert.equal(events.length, 3);
  assert.equal(second.at(-1), "speaking");
  scope.kiReadingStop(b, null);
  assert.equal(events.at(-1), "cancel");
  spoken[1].onend();
  assert.equal(second.at(-1), "speaking", "Unmount must not update state");
});
