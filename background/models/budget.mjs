// Older, manually configured connections may lack model metadata. Preserve
// their existing 32k reservation only for requests that require a token limit.
export const fallbackOutputTokens = 32000;

export const unknownCapability = Object.freeze({
  image_in: false,
  video_in: false,
  audio_in: false,
  thinking: false,
  tool_use: false,
  max_context_tokens: 0,
  dynamically_loaded_tools: false,
});

export function modelCapability(maxContextTokens) {
  return maxContextTokens > 0
    ? Object.freeze({...unknownCapability, max_context_tokens: maxContextTokens})
    : unknownCapability;
}

export function completionBudget({maxOutputSize, reservedContextSize} = {}) {
  if (maxOutputSize > 0) return {hardCap: maxOutputSize};
  return {fallback: reservedContextSize > 0 ? reservedContextSize : fallbackOutputTokens};
}

export function withBudget({provider, budget, capability, usedContextTokens}) {
  if (!budget || !provider.withMaxCompletionTokens) return provider;
  const maxContextTokens = capability?.max_context_tokens;
  const limit = budget.hardCap ?? (maxContextTokens > 0 ? maxContextTokens : budget.fallback);
  return provider.withMaxCompletionTokens(Math.max(1, limit), {usedContextTokens, maxContextTokens});
}
