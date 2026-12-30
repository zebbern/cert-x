import {isAbort, errorMessage} from "../chat/errors.mjs";

// Preserve the worker's existing retry cadence. Short interruptions get a
// fast first retry. A provider's explicit Retry-After takes precedence.
export function retryDelay(attempt, error) {
  if (error?.retryAfterMs != null) return error.retryAfterMs;
  const delay = Math.min(500 * 2 ** (attempt - 1), 32_000);
  return delay * (1 + Math.random() * 0.25);
}

export function waitToRetry(delay, signal) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    function stop() {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, delay);
    signal?.addEventListener("abort", stop, {once: true});
  });
}

// One owner for prompt and summary transport retries. Two additional tries
// cover short gateway failures without multiplying SDK and application loops.
export const providerAttempts = 3;

export async function requestReply(options) {
  const {llm, params, turnId, currentStep, stepUuid, dispatchEvent, log} = options;
  const maxAttempts = llm.isRetryableError ? Math.max(1, options.maxAttempts ?? providerAttempts) : 1;
  // Once the reader has seen text, a retry would replace it and may
  // generate a different answer. Let the reader decide whether to resume.
  let delivered = false;
  const request = {...params, onTextDelta(text) {
    if (text.trim()) delivered = true;
    params.onTextDelta?.(text);
  }};
  for (let attempt = 1; ; attempt++) {
    try {
      params.signal?.throwIfAborted();
      return await llm.chat(request);
    } catch (error) {
      if (delivered || params.signal?.aborted || isAbort(error)) throw error;
      const failure = {
        errorName: error instanceof Error ? error.name : typeof error,
        errorMessage: errorMessage(error),
        statusCode: typeof error?.statusCode === "number" ? error.statusCode : undefined,
      };
      if (attempt >= maxAttempts || !llm.isRetryableError(error)) {
        log?.warn("llm request failed", {
          turnStep: turnId + "." + currentStep, attempt: attempt + "/" + maxAttempts,
          model: llm.modelName, ...failure,
        });
        throw error;
      }
      const delayMs = retryDelay(attempt, error);
      dispatchEvent({
        type: "step.retrying", turnId, step: currentStep, stepUuid,
        failedAttempt: attempt, nextAttempt: attempt + 1, maxAttempts, delayMs, ...failure,
      });
      await waitToRetry(delayMs, params.signal);
    }
  }
}
