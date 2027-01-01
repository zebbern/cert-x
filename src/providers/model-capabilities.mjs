// Only keep provider facts the panel and worker use. Missing metadata is
// unknown, not evidence that a manually configured model lacks a feature.
const modalities = new Set(["text", "image", "file", "audio", "video"]);

function advertisedInputs(row) {
  if (Array.isArray(row?.architecture?.input_modalities)) return row.architecture.input_modalities;
  const image = row?.capabilities?.image_input?.supported ?? row?.capabilities?.vision;
  const pdf = row?.capabilities?.pdf_input?.supported;
  if (typeof image !== "boolean" && typeof pdf !== "boolean") return;
  return ["text", ...(image ? ["image"] : []), ...(pdf ? ["file"] : [])];
}

export function modelCapabilities(row, route) {
  const parameters = row?.supported_parameters;
  return normalizeCapabilities({
    inputs:advertisedInputs(row),
    aliasTarget:row?.alias_target?.slug,
    expires:row?.expiration_date,
    maxOutputTokens:row?.top_provider?.max_completion_tokens ?? row?.max_output_tokens ??
      (route === "messages" ? row?.max_tokens : undefined),
    outputField:Array.isArray(parameters) && parameters.includes("max_tokens") &&
      !parameters.includes("max_completion_tokens") ? "max_tokens" : undefined,
    tools:Array.isArray(parameters) ? parameters.includes("tools") :
      row?.capabilities?.tools?.supported ?? row?.capabilities?.function_calling,
  });
}

export function normalizeCapabilities(value) {
  const inputs = Array.isArray(value?.inputs) ? value.inputs.filter(item => modalities.has(item)) : [];
  const facts = {};
  if (inputs.length) facts.inputs = inputs;
  if (typeof value?.aliasTarget === "string" && value.aliasTarget) facts.aliasTarget = value.aliasTarget;
  const expires = value?.expires;
  if (typeof expires === "string" && /^\d{4}-\d{2}-\d{2}$/.test(expires) &&
      Number.isFinite(Date.parse(expires)) && new Date(expires).toISOString().startsWith(expires))
    facts.expires = expires;
  if (Number.isSafeInteger(value?.maxOutputTokens) && value.maxOutputTokens > 0)
    facts.maxOutputTokens = value.maxOutputTokens;
  if (value?.outputField === "max_tokens") facts.outputField = value.outputField;
  if (typeof value?.tools === "boolean") facts.tools = value.tools;
  if (Object.keys(facts).length) return facts;
}

export function supportsInput(capabilities, type) {
  return capabilities?.inputs?.includes(type);
}

// What a model list leaves out. The inputs of GLM-5.4 and GLM-5.3-Flash and the
// text-only GLM-5.3 were checked against the live API on 2026-12-31
// (tools/security/evidence/zai-api); GLM-5.3-FlashX's follow Z.ai's API
// reference example, and the windows follow its model overview. Video is left
// out on purpose: Z.ai accepts an inline video without reading it. Models
// absent here stay unknown.
const zaiContext = {
  "glm-5.4":1000000, "glm-5.3":1000000, "glm-5.3-flash":1000000, "glm-5.3-flashx":1000000,
  "glm-5.3-flashx-legal":1000000, "glm-5.2":1000000, "glm-5.1":200000, "glm-5":200000,
  "glm-4.7":200000, "glm-4.6":200000,
};
const zaiMultimodal = new Set(["glm-5.4", "glm-5.3-flash", "glm-5.3-flashx"]);
export function knownModelFacts(presetId, modelId) {
  if ((presetId !== "zai" && presetId !== "zai-standard") || !Object.hasOwn(zaiContext, modelId)) return;
  return {
    maxContextTokens: zaiContext[modelId],
    capabilities: {inputs:zaiMultimodal.has(modelId) ? ["text", "image", "file"] : ["text"], maxOutputTokens:131072},
  };
}

// OpenRouter publishes batch prices in the model index. These are not
// live Chat Completions endpoints, even when they share a base model.
export function isBatchModel(presetId, id) {
  return presetId === "openrouter" && /:batch(?=:|@|$)/i.test(id);
}

const mediaTypes = {
  wav:"audio/wav", mp3:"audio/mpeg", m4a:"audio/mp4", aiff:"audio/aiff", aac:"audio/aac",
  ogg:"audio/ogg", flac:"audio/flac", mp4:"video/mp4", mov:"video/quicktime",
  webm:"video/webm", avi:"video/x-msvideo", mkv:"video/x-matroska", mpeg:"video/mpeg",
};

// File pickers sometimes return an empty MIME type. Only infer binary
// formats from recognized extensions, never from ordinary text attachments.
export function mediaType(name, mimeType) {
  if (/^(audio|video)\//.test(mimeType)) return mimeType.split(";")[0].toLowerCase();
  if (mimeType && mimeType !== "application/octet-stream") return;
  const ext = /\.([^.]+)$/.exec(name ?? "")?.[1]?.toLowerCase();
  if (Object.hasOwn(mediaTypes, ext)) return mediaTypes[ext];
}

export function compatibleAttachment(model, file) {
  if (!model || file.status === "error") return true;
  if (file.kind === "image") return supportsInput(model.capabilities, "image") !== false;
  if (file.kind !== "file") return true;
  if (file.kiPdf?.readable === 0 || (file.nativePdf && !file.text))
    return supportsInput(model.capabilities, "file") === true;
  const type = mediaType(file.fileName, file.mimeType);
  return !type || (model.route === "chat-completions" && supportsInput(model.capabilities, type.split("/")[0]) === true);
}
