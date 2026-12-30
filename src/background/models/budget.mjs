// Older, manually configured connections may lack model metadata. Preserve
// their existing 32k reservation only for requests that require a token limit.
export const fallbackOutputTokens = 32000;

export function modelCapability(maxContextTokens, capabilities) {
  return Object.freeze({...capabilities, max_context_tokens:maxContextTokens ?? 0});
}

export function completionBudget({maxOutputSize, reservedContextSize} = {}) {
  if (maxOutputSize > 0) return {hardCap: maxOutputSize};
  return {fallback: reservedContextSize > 0 ? reservedContextSize : fallbackOutputTokens};
}

export function withBudget({provider, budget, capability, usedContextTokens}) {
  if (!budget || !provider.withMaxCompletionTokens) return provider;
  const maxContextTokens = capability?.max_context_tokens;
  const limit = budget.hardCap ?? (maxContextTokens > 0 ? maxContextTokens : budget.fallback);
  const output = Math.min(limit, capability?.maxOutputTokens ?? Infinity);
  return provider.withMaxCompletionTokens(Math.max(1, output), {usedContextTokens, maxContextTokens});
}
