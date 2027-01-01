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
  constructor(message, requestId, model, status = 404) {
    super(status, message, requestId);
    this.name = "APIModelUnavailableError";
    this.kiModel = model;
  }
}

// The account has no credit for this request. Z.ai reports it as 429
// "Insufficient balance or no resource package" and OpenAI as insufficient_quota.
export class APIQuotaExhaustedError extends APIStatusError {
  constructor(status, message, requestId, retryMs) {
    super(status, message, requestId, retryMs);
    this.name = "APIQuotaExhaustedError";
  }
}

function isRetryableError(error, canRetry = () => false) {
  if (error?.retryDenied) return false;
  return error instanceof APIConnectionError ||
    error instanceof APITimeoutError ||
    error instanceof APIEmptyResponseError
    ? true
    : error instanceof APIStatusError
      ? [408, 409, 429, 500, 502, 503, 504, 529].includes(error.statusCode) &&
        !(error instanceof APIQuotaExhaustedError) && !(error instanceof APIModelUnavailableError)
      : error instanceof ChatProviderError && !isMediaError(error) && canRetry(error);
}
var mediaFailures = [/unsupported media type for base64 image/, /invalid data url for image/];
var imageFailures = [
  /(?:unsupported|invalid|rejected|cannot decode|could not process) (?:input[ _])?(?:audio|video|pdf|document|file[_ ]data)\b/,
  /(?:image|audio|video|file|pdf)[ _](?:url|input|data|format).{0,45}not supported/,
  /unsupported image (?:url|format|type)/,
  /does not represent a valid image/,
  /could not (?:process|decode) (?:the |input )?image/,
  /unable to process (?:the |input )?image/,
  /failed to decode (?:the )?image/,
  /invalid image(?: data| type| format)?/,
];
var mimeMentioned = /(?:media|mime)_?type/;
// Decoding failures, payload limits and transport errors can be temporary.
// Only an explicit unsupported format can change later requests.
export function unsupportedMediaType(error) {
  if (!(error instanceof APIStatusError) || ![400,415,422].includes(error.statusCode) ||
      error instanceof APIContextOverflowError || error instanceof APIRequestTooLargeError ||
      error instanceof APIContentFilterError) return;
  const text = error.message.toLowerCase().replaceAll("_"," ");
  const match = /\bunsupported (?:input )?(image|audio|video|pdf|document|file) (?:format|type)\b/.exec(text) ??
    /\b(image|audio|video|pdf|document|file) (?:format|type) (?:is )?not supported\b/.exec(text);
  if (match) return ["document","file","pdf"].includes(match[1]) ? "file" : match[1]+"_url";
}
function isMediaError(error) {
  if (error instanceof APIStatusError) {
    if (
      error instanceof APIContextOverflowError ||
      error instanceof APIRequestTooLargeError ||
      error instanceof APIContentFilterError ||
      ![400, 415, 422].includes(error.statusCode)
    )
      return false;
    let t = error.message.toLowerCase();
    return !!unsupportedMediaType(error) || imageFailures.some((e) => e.test(t)) || (mimeMentioned.test(t) && t.includes("image"));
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
// A 429 that another request cannot change: Z.ai's code 1113, read on
// 2026-12-31, is OpenAI's insufficient_quota.
var quotaFailures = [
  /insufficient[ _-]?(?:quota|balance)/,
  /exceeded your current quota/,
  /credit balance is too low/,
];
// A model that does not exist (Z.ai answers 400) or that the key's plan
// excludes (Z.ai answers 429).
var missingModel = /does not (?:yet )?include access to|unknown model/;
function httpError(status, detail, requestId, headers) {
  const retryMs = retryAfter(headers);
  const text = detail.toLowerCase();
  const error = status === 404 || ((status === 400 || status === 429) && missingModel.test(text))
    ? new APIModelUnavailableError(detail, requestId, undefined, status)
    : status === 429 && quotaFailures.some((e) => e.test(text))
      ? new APIQuotaExhaustedError(status, detail, requestId, retryMs)
      : status === 429
        ? new APIRateLimitError(detail, requestId, retryMs)
        : exceedsContext(status, detail)
          ? new APIContextOverflowError(status, detail, requestId, retryMs)
          : tooLarge(status, detail)
            ? new APIRequestTooLargeError(status, detail, requestId, retryMs)
            : new APIStatusError(status, detail, requestId, retryMs);
  if (headers?.get?.("x-should-retry")?.toLowerCase() === "false") error.retryDenied = true;
  return error;
}
export function retryAfter(headers, now = Date.now()) {
  if (!headers?.get) return null;
  const ms = headers.get("retry-after-ms")?.trim();
  const seconds = headers.get("retry-after")?.trim();
  const isDuration = value => /^\d+(?:\.\d+)?$/.test(value) && Number.isFinite(Number(value));
  if (isDuration(ms)) return Math.ceil(Number(ms));
  if (isDuration(seconds)) return Math.ceil(Number(seconds) * 1000);
  if (!seconds || !/[A-Za-z]/.test(seconds)) return null;
  const until = Date.parse(seconds);
  return Number.isFinite(until) ? Math.max(0, until - now) : null;
}
function exceedsContext(status, detail) {
  if (status !== 400 && status !== 413 && status !== 422) return false;
  let n = detail.toLowerCase();
  return contextFailures.some((e) => e.test(n));
}
function tooLarge(status, detail) {
  if (status === 413) return true;
  if (status !== 400 && status !== 422) return false;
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

export { ChatProviderError, APIConnectionError, APIIncompleteResponseError, APITimeoutError, APIStatusError, APIContextOverflowError, APIRequestTooLargeError, APIContentFilterError, APIRateLimitError, APIEmptyResponseError, isRetryableError, isMediaError, httpError, invalidTranscript };
