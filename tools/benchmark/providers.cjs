// The model comes through a provider preset, as in the panel's picker. The GLM Coding
// Plan is the default: a subscription with a five-hour and a weekly credit allowance,
// so a refusal that persists means the allowance is spent until it resets.
const PROVIDERS = {
  zai: { label: "Z.ai", presetId: "zai", host: "https://api.z.ai/api/coding/paas/v4", key: "ZAI_API_KEY", model: "glm-5.4" },
  openrouter: { label: "OpenRouter", presetId: "openrouter", host: "https://openrouter.ai/api/v1", key: "OPENROUTER_API_KEY", model: "xiaomi/mimo-v2.6-pro" },
};
// A challenge that was not run is not scored; it never counts against the agent. A panel
// that died under a hunt is the harness's, not the agent's.
function unscored(result) { return /^(launch|quota|config|harness):/.test(result.error || ""); }

// An allowance is spent when ten requests in a row were refused. The count is taken against
// answers, not a Retry button: a panel that offers Retry had its button clicked before this
// was checked, and sixteen hunts spent their boxes on refused requests (2027-01-01).
function allowanceSpent({ refusals, answered }) { return refusals >= 10 && (answered === 0 || refusals >= answered * 10); }
module.exports = { PROVIDERS, unscored, allowanceSpent };
