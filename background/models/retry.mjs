import {isAbort, errorMessage} from "../chat/errors.mjs";

// Preserve the worker's existing retry cadence. Short interruptions get a
// fast first retry. A provider's explicit Retry-After takes precedence.
export function retryDelay(attempt) {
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

export async function requestReply(options) {
  const {llm, params, turnId, currentStep, stepUuid, dispatchEvent, log} = options;
  // Two retries cover a broken connection or transient gateway failure
  // without leaving a turn stuck on a persistently unavailable provider.
  const maxAttempts = llm.isRetryableError ? Math.max(1, options.maxAttempts ?? 3) : 1;
  for (let attempt = 1; ; attempt++) {
    try {
      return await llm.chat(params);
    } catch (error) {
      if (params.signal.aborted || isAbort(error)) throw error;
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
      const delayMs = error.retryAfterMs > 0 ? error.retryAfterMs : retryDelay(attempt);
      dispatchEvent({
        type: "step.retrying", turnId, step: currentStep, stepUuid,
        failedAttempt: attempt, nextAttempt: attempt + 1, maxAttempts, delayMs, ...failure,
      });
      await waitToRetry(delayMs, params.signal);
    }
  }
}
