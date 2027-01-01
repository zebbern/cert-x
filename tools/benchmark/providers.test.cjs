const test = require("node:test"), assert = require("node:assert/strict");
const { PROVIDERS, unscored, allowanceSpent } = require("./providers.cjs");

test("each provider names a preset, an https host the runner can match a request URL against, a key variable and a default model", () => {
  assert.deepEqual(Object.keys(PROVIDERS).sort(), ["openrouter", "zai"]);
  for (const [id, provider] of Object.entries(PROVIDERS)) {
    assert.equal(provider.presetId, id, id);
    assert.ok(provider.label && provider.key === provider.key.toUpperCase(), id);
    assert.equal(new URL(provider.host).protocol, "https:", id);
    assert.ok(!provider.host.endsWith("/"), id + ": the runner matches request URLs from the host's start");
    assert.ok(provider.model, id);
  }
});

test("only a launch failure, a provider refusal, a misconfiguration or a lost side panel leaves a challenge unscored", () => {
  assert.equal(unscored({ error: "launch: no published service answered" }), true);
  assert.equal(unscored({ error: "quota: Z.ai refused 10 requests in a row" }), true);
  assert.equal(unscored({ error: "config: reasoning: the request carried no reasoning control" }), true);
  assert.equal(unscored({ error: "harness: the side panel was lost 2.1 min in: pageerror: Uncaught TypeError: x is not a function" }), true);
  assert.equal(unscored({ error: "hunt: Workspace setup failed" }), false);
  assert.equal(unscored({ passed: false, ended: "time box" }), false);
});

test("an allowance is spent by ten refusals and no answer, or by ten times the answers; a burst limit is not", () => {
  // The weekly limit of 2027-01-01: the first refused hunt and the ones after it.
  assert.equal(allowanceSpent({ refusals: 447, answered: 4 }), true);
  assert.equal(allowanceSpent({ refusals: 453, answered: 0 }), true);
  assert.equal(allowanceSpent({ refusals: 10, answered: 0 }), true);
  // Nine refusals with no answer is not yet the limit, whatever the panel shows.
  assert.equal(allowanceSpent({ refusals: 9, answered: 0 }), false);
  // A burst limit around a working hunt: refusals under ten times the answers.
  assert.equal(allowanceSpent({ refusals: 12, answered: 5 }), false);
  assert.equal(allowanceSpent({ refusals: 12, answered: 1 }), true);
});
