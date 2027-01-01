import { isBatchModel, knownModelFacts, modelCapabilities } from "./model-capabilities.mjs";
import { modelReasoning } from "./model-reasoning.mjs";

export const PRESETS = [
  {
    id: "anthropic",
    label: "Claude",
    defaultHost: "https://api.anthropic.com",
    discovery: "anthropic-models",
    route: "messages",
    keyOptional: false,
    keyHint: "Anthropic console API key. A claude.ai login is not a key.",
  },
  {
    id: "openai",
    label: "OpenAI / Codex",
    defaultHost: "https://api.openai.com/v1",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: false,
    keyHint: "OpenAI API key. Codex models show up when this key can use them. A ChatGPT login is not a key.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    defaultHost: "https://openrouter.ai/api/v1",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: false,
    keyHint: "One OpenRouter key can reach Claude, OpenAI, Kimi, and other models.",
  },
  {
    id: "kimi",
    label: "Kimi",
    defaultHost: "https://api.moonshot.ai/v1",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: false,
    hostHint: "https://api.moonshot.cn/v1",
    keyHint: "Moonshot API key. Use api.moonshot.cn if your account is on the China endpoint.",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    defaultHost: "https://api.deepseek.com/v1",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: false,
    keyHint: "DeepSeek API key.",
  },
  {
    id: "groq",
    label: "Groq",
    defaultHost: "https://api.groq.com/openai/v1",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: false,
    keyHint: "Groq API key.",
  },
  {
    id: "mistral",
    label: "Mistral",
    defaultHost: "https://api.mistral.ai/v1",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: false,
    keyHint: "Mistral API key.",
  },
  {
    id: "gemini",
    label: "Gemini",
    defaultHost: "https://generativelanguage.googleapis.com/v1beta/openai",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: false,
    keyHint: "Google AI Studio API key.",
  },
  {
    id: "zai",
    label: "Z.ai",
    defaultHost: "https://api.z.ai/api/coding/paas/v4",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: false,
    keyHint: "GLM Coding Plan API key. The plan serves GLM-5.4, GLM-5.3 and GLM-5.3-Flash.",
    // The plan answers every other model name with one of these three (checked
    // 2026-12-31), so this preset names its models instead of listing /models.
    modelIds: ["glm-5.4", "glm-5.3-flash", "glm-5.3"],
  },
  {
    id: "zai-standard",
    label: "Z.ai (standard API)",
    defaultHost: "https://api.z.ai/api/paas/v4",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: false,
    keyHint: "Standard Z.ai API key, billed pay-as-you-go or from a usage bundle.",
  },
  {
    id: "local",
    label: "Local server",
    defaultHost: "http://127.0.0.1:11434/v1",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: true,
    hostHint: "http://127.0.0.1:1234/v1",
    keyHint: "Leave blank for Ollama. Ollama uses port 11434. LM Studio is usually 1234.",
  },
  {
    id: "custom",
    label: "Other OpenAI-compatible",
    defaultHost: "",
    discovery: "openai-models",
    route: "chat-completions",
    keyOptional: true,
    hostHint: "https://example.com/v1",
    keyHint: "Optional. Any server that speaks the OpenAI chat API.",
  },
  {
    id: "anthropic-custom",
    label: "Other Claude-compatible",
    defaultHost: "",
    discovery: "anthropic-models",
    route: "messages",
    keyOptional: true,
    hostHint: "http://127.0.0.1:4000",
    keyHint: "Optional. Host should be the server root, without /v1.",
  },
];

const NOISE = /embed|whisper|tts|dall-e|moderation|transcri|realtime|sora|babbage|davinci|image-generation/i;

export function presetById(id) {
  return PRESETS.find((preset) => preset.id === id) ?? null;
}

export function baseHost(preset, host) {
  let value = (host || preset.defaultHost || "").trim().replace(/\/+$/, "");
  if (preset.route === "messages" && value.endsWith("/v1")) value = value.slice(0, -3);
  return value;
}

export function modelsUrl(preset, host) {
  const base = baseHost(preset, host);
  if (!base) return "";
  if (preset.discovery === "anthropic-models") return `${base}/v1/models`;
  // A custom gateway may only speak the standard OpenAI model-list API.
  if (preset.id === "openrouter" && base === preset.defaultHost) return `${base}/models/user`;
  return `${base}/models`;
}

export function hostForStorage(preset, host) {
  const value = baseHost(preset, host);
  if (!value || value === preset.defaultHost.replace(/\/+$/, "")) return undefined;
  return value;
}

// Keep the existing preview size for other providers. OpenRouter's
// catalog is also the source of per-model capabilities for the picker.
function catalogLimit(preset) {
  return preset?.id === "openrouter" ? Infinity : 40;
}

export function parseModelIds(text, preset) {
  const ids = new Set();
  const limit = catalogLimit(preset);
  for (const id of String(text ?? "").split(/[\s,]+/)) {
    if (id) ids.add(id);
    if (ids.size === limit) break;
  }
  return [...ids];
}

export function isNoisyModel(id) {
  return NOISE.test(id);
}

export function normalizeDiscoveredModels(payload, preset, connectionLabel, pinnedIds) {
  const rows = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload?.models) ? payload.models : [];
  const pinned = new Set(pinnedIds.filter(id => id && !isBatchModel(preset.id, id)));
  if (pinnedIds.length && !pinned.size) return [];
  const found = new Map();
  const limit = pinned.size || catalogLimit(preset);
  for (const item of rows) {
    const id = typeof item === "string" ? item : item?.id || item?.name;
    if (typeof id !== "string" || !id || found.has(id) || isBatchModel(preset.id,id)) continue;
    const outputs = item?.architecture?.output_modalities;
    const chat = preset.id === "openrouter" && Array.isArray(outputs)
      ? outputs.includes("text") : !isNoisyModel(id);
    if (pinned.size ? !pinned.has(id) : !chat) continue;
    found.set(id, item);
    if (found.size === limit) break;
  }
  return Array.from(pinned.size ? pinned : found.keys(), modelId => {
    const row = found.get(modelId);
    const name = [row?.display_name, row?.name].find(value => typeof value === "string" && value);
    const known = knownModelFacts(preset.id, modelId);
    const context = row?.context_length ?? row?.top_provider?.context_length ?? row?.max_input_tokens ?? row?.max_context_length ?? known?.maxContextTokens;
    const capabilities = modelCapabilities(row, preset.route) ?? known?.capabilities;
    return {
      modelId,
      label: `${connectionLabel} · ${name || modelId}`,
      route: preset.route,
      ...(Number.isFinite(context) && context >= 1 && {maxContextTokens:Math.floor(context)}),
      ...(capabilities && {capabilities}),
      ...modelReasoning(preset, modelId, row),
    };
  });
}

export function validateDraft(draft) {
  const errors = {};
  const preset = presetById(draft.presetId);
  if (!preset) errors.presetId = "Choose a provider.";
  const host = preset ? baseHost(preset, draft.host) : "";
  if (preset && !host) errors.host = "Enter the base URL.";
  else if (preset && host && !/^https?:\/\//i.test(host)) errors.host = "The URL needs to start with http:// or https://.";
  const key = (draft.apiKey ?? "").trim();
  if (preset && !preset.keyOptional && !key && !draft.keepSavedKey) errors.apiKey = "Enter an API key.";
  return errors;
}
