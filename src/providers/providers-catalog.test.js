const assert = require("node:assert/strict");
const {
  baseHost,
  hostForStorage,
  modelsUrl,
  normalizeDiscoveredModels,
  parseModelIds,
  presetById,
  validateDraft,
} = require("./providers-catalog.mjs");

const claude = { id: "anthropic", route: "messages", discovery: "anthropic-models", defaultHost: "https://api.anthropic.com", keyOptional: false };
const openai = { id: "openai", route: "chat-completions", discovery: "openai-models", defaultHost: "https://api.openai.com/v1", keyOptional: false };
const local = { id: "local", route: "chat-completions", discovery: "openai-models", defaultHost: "http://127.0.0.1:11434/v1", keyOptional: true };

assert.equal(baseHost(claude, "https://api.anthropic.com/v1/"), "https://api.anthropic.com");
assert.equal(modelsUrl(claude, "https://api.anthropic.com"), "https://api.anthropic.com/v1/models");
assert.equal(modelsUrl(openai, "https://api.openai.com/v1"), "https://api.openai.com/v1/models");
assert.equal(modelsUrl(local, ""), "http://127.0.0.1:11434/v1/models");
assert.equal(hostForStorage(openai, "https://api.openai.com/v1"), undefined);
assert.equal(hostForStorage(local, "http://127.0.0.1:1234/v1"), "http://127.0.0.1:1234/v1");

assert.deepEqual(parseModelIds(" a \n a, b "), ["a", "b"]);

const noisy = normalizeDiscoveredModels({
  data: [
    { id: "whisper-1" },
    { id: "gpt-4.1", context_length: 128000 },
    { id: "text-embedding-3-small" },
  ],
}, openai, "Work", []);
assert.deepEqual(noisy.map((model) => model.modelId), ["gpt-4.1"]);
assert.equal(noisy[0].label, "Work · gpt-4.1");
assert.equal(noisy[0].route, "chat-completions");

const pinned = normalizeDiscoveredModels({
  data: [{ id: "claude-sonnet", display_name: "Sonnet" }, { id: "claude-haiku" }],
}, claude, "Claude", ["claude-haiku", "missing"]);
assert.deepEqual(pinned.map((model) => model.modelId), ["claude-haiku", "missing"]);
assert.equal(pinned[0].label, "Claude · claude-haiku");

assert.deepEqual(validateDraft({ presetId: "local", host: "http://127.0.0.1:11434/v1", apiKey: "", keepSavedKey: false }), {});
assert.ok(validateDraft({ presetId: "openai", host: "https://api.openai.com/v1", apiKey: "  ", keepSavedKey: false }).apiKey);
assert.ok(validateDraft({ presetId: "custom", host: "ftp://zebbern.com", apiKey: "", keepSavedKey: false }).host);

// Z.ai as the live API answered on 2026-12-31 (tools/security/evidence/zai-api).
const zai = presetById("zai");
const zaiStandard = presetById("zai-standard");
for (const preset of [zai, zaiStandard]) {
  assert.equal(preset.route, "chat-completions");
  assert.deepEqual(validateDraft({ presetId: preset.id, host: "", apiKey: "", keepSavedKey: false }), { apiKey: "Enter an API key." });
  assert.deepEqual(validateDraft({ presetId: preset.id, host: "", apiKey: "key", keepSavedKey: false }), {});
}
// The Coding Plan endpoint is the default. The plan answers every other model
// name with one of these three, so that preset names them instead of listing /models.
assert.equal(zai.defaultHost, "https://api.z.ai/api/coding/paas/v4");
assert.deepEqual(zai.modelIds, ["glm-5.4", "glm-5.3-flash", "glm-5.3"]);
assert.equal(zaiStandard.modelIds, undefined, "the standard endpoint lists its models live");
assert.equal(zaiStandard.label, "Z.ai (standard API)");
assert.equal(modelsUrl(zai, ""), "https://api.z.ai/api/coding/paas/v4/models");
assert.equal(modelsUrl(zaiStandard, ""), "https://api.z.ai/api/paas/v4/models");
assert.equal(hostForStorage(zai, "https://api.z.ai/api/coding/paas/v4/"), undefined);
assert.equal(hostForStorage(zaiStandard, "https://api.z.ai/api/paas/v4"), undefined);
assert.equal(hostForStorage(zai, "https://api.z.ai/api/paas/v4"), "https://api.z.ai/api/paas/v4");
const plan = normalizeDiscoveredModels(null, zai, "Z.ai", zai.modelIds);
assert.deepEqual(plan.map(model => model.modelId), zai.modelIds);

console.log("providers-catalog ok");
