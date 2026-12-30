var ChatProviderError = class extends Error {
  constructor(e) {
    super(e);
    this.name = "ChatProviderError";
  }
};
var APIConnectionError = class extends ChatProviderError {
  constructor(e) {
    super(e);
    this.name = "APIConnectionError";
  }
};
var APIIncompleteResponseError = class extends APIConnectionError {
  constructor(e) {
    super(e);
    this.name = "APIIncompleteResponseError";
  }
};
var APITimeoutError = class extends ChatProviderError {
  constructor(e) {
    super(e);
    this.name = "APITimeoutError";
  }
};
var APIStatusError = class extends ChatProviderError {
  statusCode;
  requestId;
  retryAfterMs;
  constructor(e, t, n, r) {
    super(t);
    this.name = "APIStatusError";
    this.statusCode = e;
    this.requestId = n ?? null;
    this.retryAfterMs = r ?? null;
  }
};
var APIContextOverflowError = class extends APIStatusError {
  constructor(e, t, n, r) {
    super(e, t, n, r);
    this.name = "APIContextOverflowError";
  }
};
var APIRequestTooLargeError = class extends APIStatusError {
  constructor(e, t, n, r) {
    super(e, t, n, r);
    this.name = "APIRequestTooLargeError";
  }
};
var APIContentFilterError = class extends APIStatusError {
  constructor(e, t, n, r) {
    super(e, t, n, r);
    this.name = "APIContentFilterError";
  }
};
var APIRateLimitError = class extends APIStatusError {
  constructor(e, t, n) {
    super(429, e, t, n);
    this.name = "APIProviderRateLimitError";
  }
};
var APIEmptyResponseError = class extends ChatProviderError {
  finishReason;
  rawFinishReason;
  constructor(e, t = {}) {
    super(e);
    this.name = "APIEmptyResponseError";
    this.finishReason = t.finishReason ?? null;
    this.rawFinishReason = t.rawFinishReason ?? null;
  }
};
export class APIModelUnavailableError extends APIStatusError {
  constructor(message, requestId, model) {
    super(404, message, requestId);
    this.name = "APIModelUnavailableError";
    this.kiModel = model;
  }
}

function isRetryableError(error, canRetry = () => false) {
  return error instanceof APIConnectionError ||
    error instanceof APITimeoutError ||
    error instanceof APIEmptyResponseError
    ? true
    : error instanceof APIStatusError
      ? [408, 409, 429, 500, 502, 503, 504, 529].includes(error.statusCode)
      : error instanceof ChatProviderError && !isMediaError(error) && canRetry(error);
}
var mediaFailures = [/unsupported media type for base64 image/, /invalid data url for image/];
var imageFailures = [
  /unsupported image (?:url|format|type)/,
  /does not represent a valid image/,
  /could not (?:process|decode) (?:the |input )?image/,
  /unable to process (?:the |input )?image/,
  /failed to decode (?:the )?image/,
  /invalid image(?: data| type| format)?/,
];
var mimeMentioned = /(?:media|mime)_?type/;
function isMediaError(error) {
  if (error instanceof APIStatusError) {
    if (
      error instanceof APIContextOverflowError ||
      error instanceof APIRequestTooLargeError ||
      error instanceof APIContentFilterError ||
      error.statusCode !== 400
    )
      return false;
    let t = error.message.toLowerCase();
    return imageFailures.some((e) => e.test(t)) || (mimeMentioned.test(t) && t.includes("image"));
  }
  if (error instanceof ChatProviderError) {
    let t = error.message.toLowerCase();
    return mediaFailures.some((e) => e.test(t));
  }
  return false;
}
var contextFailures = [
  /context[ _-]?length/,
  /(?:context[ _-]?window.*exceed|exceed.*context[ _-]?window)/,
  /maximum context/,
  /exceed(?:ed|s|ing)?\s+(?:the\s+)?max(?:imum)?\s+tokens?/,
  /(?:too many tokens.*(?:prompt|input|context)|(?:prompt|input|context).*too many tokens)/,
  /prompt is too long.*maximum/,
  /input token count.*exceeds?.*maximum number of tokens/,
  /request.*exceed(?:ed|s|ing)?.*model token limit/,
];
var sizeFailures = [
  /request exceeds the maximum size/,
  /request entity too large/,
  /request_too_large/,
  /exceeds? the maximum allowed number of bytes/,
  /payload too large/,
  /content too large/,
  /request (?:body )?too large/,
];
function httpError(status, detail, requestId, retryMs) {
  return status === 429
    ? new APIRateLimitError(detail, requestId, retryMs)
    : exceedsContext(status, detail)
      ? new APIContextOverflowError(status, detail, requestId, retryMs)
      : tooLarge(status, detail)
        ? new APIRequestTooLargeError(status, detail, requestId, retryMs)
        : new APIStatusError(status, detail, requestId, retryMs);
}
function retryAfter(headers) {
  let t =
    typeof headers == "object" && headers && typeof headers.get == "function"
      ? headers.get("retry-after")
      : null;
  if (t == null) return null;
  let n = Number.parseInt(t, 10);
  return !Number.isFinite(n) || n < 0 ? null : n * 1e3;
}
function exceedsContext(status, detail) {
  if (status !== 400 && status !== 413 && status !== 422) return false;
  let n = detail.toLowerCase();
  return contextFailures.some((e) => e.test(n));
}
function tooLarge(status, detail) {
  if (status !== 413) return false;
  let n = detail.toLowerCase();
  return sizeFailures.some((e) => e.test(n));
}
var toolPairFailures = [
  /tool_use[\s\S]*tool_result/,
  /tool_result[\s\S]*tool_use/,
  /unexpected\s+`?tool_result/,
  /tool_call_id[\s\S]*not found/,
  /role\s+['"`]?tool['"`]?\s+must be a response to a preceding message/,
  /assistant message with\s+['"`]?tool_calls['"`]?\s+must be followed by tool messages/,
  /tool_call_ids? did not have response messages/,
  /insufficient tool messages following/,
];
function invalidToolPair(error) {
  if (
    !(error instanceof APIStatusError) ||
    error instanceof APIContextOverflowError ||
    (error.statusCode !== 400 && error.statusCode !== 422)
  )
    return false;
  let t = error.message.toLowerCase();
  return toolPairFailures.some((e) => e.test(t));
}
var transcriptFailures = [
  /text content blocks must be non-empty/,
  /text content blocks must contain non-whitespace/,
  /first message must use the .*user.* role/,
  /roles must alternate/,
  /multiple .*(?:user|assistant).* roles in a row/,
  /tool_use[\s\S]*ids must be unique/,
];
function invalidTranscript(error) {
  if (invalidToolPair(error)) return true;
  if (
    !(error instanceof APIStatusError) ||
    error instanceof APIContextOverflowError ||
    (error.statusCode !== 400 && error.statusCode !== 422)
  )
    return false;
  let t = error.message.toLowerCase();
  return transcriptFailures.some((e) => e.test(t));
}

export { ChatProviderError, APIConnectionError, APIIncompleteResponseError, APITimeoutError, APIStatusError, APIContextOverflowError, APIRequestTooLargeError, APIContentFilterError, APIRateLimitError, APIEmptyResponseError, isRetryableError, isMediaError, httpError, retryAfter, invalidTranscript };
