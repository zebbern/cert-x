// These are ordered for the picker. "auto" is a local preference to omit
// overrides, never a level to send to a model.
const strengths = ["minimal", "low", "medium", "high", "xhigh", "max"];
const levels = ["off", "on", ...strengths];
export const isThinkingLevel = value => levels.includes(value);

function options(allowed, format, suggested) {
  const choices = levels.filter(level => allowed.includes(level));
  if (choices.length < 2) return;
  return {
    reasoningEffortOptions: choices.map(effort => ({effort})),
    ...(format && {reasoningFormat:format}),
    ...(choices.includes(suggested) && {defaultThinkingLevel:suggested}),
  };
}

// https://openrouter.ai/docs/guides/best-practices/reasoning-tokens
// A null list accepts all strengths. An omitted list only permits toggling
// optional reasoning. A generic supported_parameters entry is insufficient.
function routerOptions(reasoning) {
  if (!reasoning || typeof reasoning !== "object") return;
  const {mandatory, supported_efforts: supported, default_enabled, default_effort} = reasoning;
  const off = default_enabled === false || default_effort === "none";
  if (supported === undefined) {
    if (mandatory !== false) return;
    return options(["off", "on"], "openrouter", off ? "off" : default_enabled ? "on" : undefined);
  }
  const allowed = supported === null ? strengths : supported;
  if (!Array.isArray(allowed)) return;
  const choices = strengths.filter(level => allowed.includes(level));
  if (mandatory !== true && (supported === null || allowed.includes("none") || off))
    choices.unshift("off");
  return options(choices, "openrouter", off ? "off" : default_effort);
}

const standard = ["low", "medium", "high"];
const extended = [...standard, "xhigh"];

// The Messages API advertises individual capabilities, even for model
// aliases. Effort can be supported independently of adaptive thinking.
function messagesOptions(capabilities) {
  const {effort, thinking} = capabilities;
  const types = thinking?.supported && thinking.types;
  const adaptive = types?.adaptive?.supported;
  const allowed = effort?.supported ? strengths.filter(level => effort[level]?.supported) : [];
  if (adaptive && !allowed.length) allowed.push("on");
  if (adaptive && types.disabled?.supported) allowed.unshift("off");
  return options(allowed, adaptive ? "adaptive" : "effort");
}

// Some direct /models APIs only list IDs. Restrict these fallbacks to the
// relevant preset and its documented Chat Completions or Messages models.
// Never infer an arbitrary gateway's protocol from a provider/model string.
function knownModel(provider, id) {
  switch (provider) {
    case "openai": {
      const name = id.replace(/-\d{4}-\d{2}-\d{2}$/, "");
      if (/^(o1|o3|o3-mini|o4-mini)$/.test(name)) return options(standard);
      if (/^gpt-5(-mini|-nano)?$/.test(name)) return options(["minimal", ...standard]);
      if (name === "gpt-5.1") return options(["off", ...standard], undefined, "off");
      if (/^gpt-5\.(2|4(-mini|-nano)?|5)$/.test(name))
        return options(["off", ...extended], undefined, name === "gpt-5.5" ? "medium" : "off");
      if (/^gpt-5\.6(-sol)?$/.test(name)) return options(["off", ...extended, "max"], undefined, "medium");
      if (/^gpt-6(\.[123])?-(astra|sol)$/.test(name)) return options(extended);
      return;
    }
    case "deepseek":
      if (/^deepseek-(flash|v4(\.1)?-(pro|flash)(-\d{4})?)$/.test(id))
        return options(["off", "low", "high", "max"], "thinking", "high");
      return;
    case "kimi":
      if (id === "kimi-k3.2-flash") return options([...extended, "max"], undefined, "max");
      if (/^kimi-k3(\.1-pro(-highspeed)?)?$/.test(id)) return options(["low", "high", "max"], undefined, "max");
      if (/^kimi-k2\.[56]$/.test(id)) return options(["off", "on"], "thinking", "on");
      return;
    case "gemini": {
      const name = id.replace(/^models\//, "").replace(/-preview$/, "");
      if (name === "gemini-2.5-pro") return options(standard);
      if (/^gemini-2\.5-flash(-lite)?$/.test(name)) return options(["off", ...standard]);
      if (/^gemini-(3-flash|3\.1-flash-lite)$/.test(name)) return options(["minimal", ...standard]);
      if (name === "gemini-helium") return options(["minimal", ...extended]);
      if (/^gemini-4-(neon|hydrogen)$/.test(name)) return options(extended);
      return;
    }
    // https://docs.z.ai/api-reference/llm/chat-completion (reasoning_effort, thinking).
    // 5.4, 5.3 and 5.3-Flash cannot turn thinking off; effort starts at 5.2.
    // The per-turn switch dates from 4.7, and the flashx IDs are undocumented.
    case "zai":
    case "zai-standard":
      if (/^glm-5\.(4|3|3-flash)$/.test(id)) return options(["low","high","max"], undefined, "max");
      if (id === "glm-5.2") return options(["off","high","max"], "thinking", "max");
      if (/^glm-(5\.1|5|4\.7)$/.test(id)) return options(["off","on"], "thinking", "on");
      return;
    case "groq":
      if (/^openai\/gpt-oss-(20|120)b$/.test(id)) return options(standard);
      if (id === "qwen/qwen3.8-27b") return options(["off", ...standard]);
      if (id === "meta-models/muse-spark-open") return options(extended, undefined, "xhigh");
      return;
    case "local":
      // Ollama's published GPT-OSS tags use the three named efforts.
      if (/^gpt-oss(:(20b|120b|latest))?$/.test(id)) return options(standard, undefined, "medium");
      return;
    case "anthropic":
      if (/^claude-(opus|sonnet)-4-6$/.test(id)) return options(["off", ...standard, "max"], "adaptive", "off");
      if (/^claude-opus-4-[78]$/.test(id)) return options(["off", ...extended, "max"], "adaptive", "off");
      return;
  }
}

export function modelReasoning(preset, modelId, row) {
  // The router's per-ID contract takes precedence over every direct API,
  // including for aliases, variants and models with no configurable effort.
  if (preset.id === "openrouter") return routerOptions(row?.reasoning);
  if (preset.route === "messages") {
    if (row?.capabilities?.effort || row?.capabilities?.thinking) return messagesOptions(row.capabilities);
  } else {
    if (row?.reasoning && typeof row.reasoning === "object") return routerOptions(row.reasoning);
    // Mistral and OpenAI-compatible catalogs can supply the precise wire values.
    if (Array.isArray(row?.reasoning_efforts)) {
      const allowed = row.reasoning_efforts.filter(level => strengths.includes(level));
      if (row.reasoning_efforts.includes("none")) allowed.push("off");
      return options(allowed);
    }
    if (Array.isArray(row?.supported_parameters) &&
        !row.supported_parameters.some(key => ["reasoning", "reasoning_effort", "thinking"].includes(key))) return;
  }
  return knownModel(preset.id, modelId);
}
