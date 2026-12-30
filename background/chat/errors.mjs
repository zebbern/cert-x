import {
  ChatProviderError, APIConnectionError, APITimeoutError, APIStatusError, APIEmptyResponseError,
} from "../models/errors.mjs";

export const ErrorCode = Object.freeze({
  AUTH_LOGIN_REQUIRED: "auth.login_required",
  CONTEXT_OVERFLOW: "context.overflow",
  LOOP_MAX_STEPS_EXCEEDED: "loop.max_steps_exceeded",
  PROVIDER_API_ERROR: "provider.api_error",
  PROVIDER_FILTERED: "provider.filtered",
  PROVIDER_RATE_LIMIT: "provider.rate_limit",
  PROVIDER_AUTH_ERROR: "provider.auth_error",
  PROVIDER_CONNECTION_ERROR: "provider.connection_error",
  COMPACTION_FAILED: "compaction.failed",
  COMPACTION_UNABLE: "compaction.unable",
  REQUEST_INVALID: "request.invalid",
  INTERNAL: "internal",
});

const retryable = new Set([
  ErrorCode.CONTEXT_OVERFLOW, ErrorCode.PROVIDER_RATE_LIMIT, ErrorCode.PROVIDER_CONNECTION_ERROR,
]);

export class ChatError extends Error {
  constructor(code, message, {details, cause} = {}) {
    super(message, {cause});
    this.name = "ChatError";
    this.code = code;
    this.details = details;
  }
}

export class TurnSetupError extends Error {
  constructor(failure) {
    super(failure);
    this.name = "TurnSetupError";
    this.failure = failure;
  }
}

export function providerMessage(body) {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1]?.trim();
  return (title || body).replaceAll("\r", "");
}

export function chatError(error) {
  const name = error instanceof Error ? error.name : undefined;
  const message = name ? error.message : String(error);
  function result(code, extra) {
    return {code, message, ...(name && {name}), ...extra, retryable: retryable.has(code)};
  }
  if (error instanceof ChatError) return result(error.code, {details: error.details});
  if (error instanceof APIStatusError) {
    const {statusCode, requestId} = error;
    const code = statusCode === 429 ? ErrorCode.PROVIDER_RATE_LIMIT
      : statusCode === 401 ? ErrorCode.PROVIDER_AUTH_ERROR : ErrorCode.PROVIDER_API_ERROR;
    return result(code, {message: providerMessage(message), details: {statusCode, requestId}});
  }
  if (error instanceof APIConnectionError || error instanceof APITimeoutError) {
    return result(ErrorCode.PROVIDER_CONNECTION_ERROR);
  }
  if (error instanceof APIEmptyResponseError) {
    const {finishReason, rawFinishReason} = error;
    const code = finishReason === "filtered" ? ErrorCode.PROVIDER_FILTERED : ErrorCode.PROVIDER_API_ERROR;
    return result(code, {details: {finishReason, rawFinishReason}});
  }
  return result(error instanceof ChatProviderError ? ErrorCode.PROVIDER_API_ERROR : ErrorCode.INTERNAL);
}

export function stepLimitError(maxSteps, message) {
  return new ChatError(ErrorCode.LOOP_MAX_STEPS_EXCEEDED, message ?? "Turn exceeded maxSteps=" + maxSteps,
    {details: {maxSteps}});
}

export function isStepLimit(error) {
  return error instanceof ChatError && error.code === ErrorCode.LOOP_MAX_STEPS_EXCEEDED;
}

export function isAbort(error) {
  return error instanceof Error && error.name === "AbortError";
}

export function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
