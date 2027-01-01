// The worker turns a provider error into a failure class, a notice and a reason.
// The errors here are the real types; the notice is read through the i18n key
// it selects, and the keys must exist in every language.
const {test} = require("node:test");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");

async function load() {
  const errors = await import("../../../background/models/errors.mjs");
  const context = vm.createContext({...errors,
    AttachmentUnavailable: class extends Error {}, TurnSetupError: class extends Error {}, ChatError: class extends Error {},
    ErrorCode: {}, isStepLimit: () => false, providerMessage: text => String(text),
    A: () => "en", k: (language, key, values) => key + (values && Object.keys(values).length ? " " + JSON.stringify(values) : ""),
    kiModelUnavailableText: failure => `Model ${failure.model} is not available: ${failure.detail}`,
  });
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, "../../../src/worker/failure.js"), "utf8"), context);
  return context;
}
// Results come from another realm; compare their content, as the fallback test does.
const plain = value => JSON.parse(JSON.stringify(value));

// Z.ai's answers of 2026-12-31 (tools/security/evidence/zai-api).
test("an empty balance is out of credit, an unusable model names the model, and neither is a rate limit", async () => {
  const env = await load();
  const quota = new env.APIQuotaExhaustedError(429, "Insufficient balance or no resource package. Please recharge.", "req-1", null);
  assert.deepEqual(plain(env.classifyFailure(quota)), {cls: "quota-exhausted", status: 429});
  assert.deepEqual(plain(env.failureNotice(env.classifyFailure(quota), {label: "Z.ai"})), {text: 'bg.failQuotaExhausted {"status":429}'},
    "nothing to retry: the user must top up or switch");
  assert.equal(env.failureReason(quota), 'bg.reasonQuotaExhausted {"status":429}');
  const excluded = new env.APIModelUnavailableError("429 Your current subscription plan does not yet include access to GLM-5.3-FlashX",
    "req-2", "glm-5.3-flashx", 429);
  const failure = env.classifyFailure(excluded);
  assert.deepEqual(plain(failure), {cls: "model-unavailable", status: 429, model: "glm-5.3-flashx",
    detail: "Your current subscription plan does not yet include access to GLM-5.3-FlashX"});
  assert.deepEqual(plain(env.failureNotice(failure, {label: "Z.ai"})), {
    text: "Model glm-5.3-flashx is not available: Your current subscription plan does not yet include access to GLM-5.3-FlashX", action: "retry"});
  assert.deepEqual(plain(env.classifyFailure(env.httpError(429, "Requests rate limit exceeded"))), {cls: "rate-limited", status: 429},
    "an ordinary 429 stays a rate limit");
  for (const language of ["en", "zh-CN"]) {
    const messages = fs.readFileSync(path.resolve(__dirname, `../../../src/pages/i18n/${language}.mjs`), "utf8");
    assert.match(messages, /"bg\.failQuotaExhausted": ".+\{status\}/, language);
    assert.match(messages, /"bg\.reasonQuotaExhausted": ".+\{status\}/, language);
  }
});
