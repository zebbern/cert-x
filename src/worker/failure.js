function failureNoticeId(turnId) {
  return "failed-" + turnId;
}

function stoppedReplyNotice(turnId, partial) {
  return {
    id:failureNoticeId(turnId),level:"info",variant:"status",text:k(A(),"run.stopped"),
    ...(partial && {action:"continueReply"}),
  };
}

function classifyFailure(error) {
  let duringCompaction = false;
  let cause = error;
  for (let e = 0; e < 8 && cause != null; e += 1) {
    if (cause instanceof AttachmentUnavailable) return {cls:"attachment-unavailable", files:cause.files};
    if (cause instanceof TurnSetupError) return {cls:"connection-gone"};
    if (cause instanceof APIContextOverflowError)
      return {
        cls: "context-overflow",
        status: cause.statusCode,
      };
    if (cause instanceof APIRequestTooLargeError)
      return {
        cls: "request-too-large",
        status: cause.statusCode,
      };
    if (cause instanceof APIQuotaExhaustedError)
      return {
        cls: "quota-exhausted",
        status: cause.statusCode,
      };
    if (cause instanceof APIModelUnavailableError)
      return {
        cls: "model-unavailable",
        status: cause.statusCode,
        model: cause.kiModel,
        detail: providerMessage(cause.message).replace(/^\d{3} /, ""),
      };
    if (cause instanceof APIContentFilterError) {
      return {
        cls: "filtered",
        status: cause.statusCode,
      };
    }
    if (cause instanceof APIStatusError) {
      const e = cause.statusCode;
      if (e === 401 || e === 402 || e === 403) return {cls: "auth", status: e};
      if (e === 429) {
        const t = cause.retryAfterMs;
        const n = typeof t == "number" && t > 0 ? Math.ceil(t / 1e3) : undefined;
        return {
          cls: "rate-limited",
          status: e,
          ...(n === undefined
            ? {}
            : {
                retryAfter: n,
              }),
        };
      }
      return e >= 500
        ? {
            cls: "provider-error",
            status: e,
          }
        : {
            cls: "request-rejected",
            status: e,
          };
    }
    if (cause instanceof APITimeoutError)
      return {
        cls: "timeout",
      };
    if (cause instanceof APIConnectionError)
      return {
        cls: "network",
      };
    if (cause instanceof APIEmptyResponseError)
      return {
        cls: cause.finishReason === "filtered" ? "filtered" : "empty-response",
      };
    if (cause instanceof ChatError) {
      if (cause.code === ErrorCode.PROVIDER_AUTH_ERROR)
        return {
          cls: "auth",
        };
      if (isStepLimit(cause)) {
        const e = cause.details?.maxSteps;
        return {
          cls: "max-steps",
          ...(typeof e == "number"
            ? {
                maxSteps: e,
              }
            : {}),
        };
      }
      if (cause.code === ErrorCode.COMPACTION_FAILED) {
        duringCompaction = true;
      }
      cause = cause.cause;
      continue;
    }
    if (cause instanceof ChatProviderError)
      return {
        cls: "provider-generic",
      };
    cause = cause instanceof Error ? cause.cause : undefined;
  }
  return {
    cls: duringCompaction ? "compaction-failed" : "unexpected",
  };
}
function rejectedKeyMessage(connection, resend) {
  const n = A();
  const r = k(n, "bg.keyRejectedRemedyManual");
  return k(n, resend ? "bg.keyRejectedResend" : "bg.keyRejectedLater", {
    label: connection.label,
    status: connection.status ?? "?",
    remedy: r,
  });
}
var failureLabels = {
  "attachment-unavailable": "bg.failAttachment",
  "partial-reply": "bg.failPartialReply",
  auth: null,
  "connection-gone": "bg.failConnectionGone",
  "rate-limited": "bg.failRateLimited",
  "quota-exhausted": "bg.failQuotaExhausted",
  "model-unavailable": "bg.failModelUnavailable",
  "context-overflow": "bg.failContextOverflow",
  "request-too-large": "bg.failRequestTooLarge",
  "provider-error": "bg.failProviderError",
  "request-rejected": "bg.failRequestRejected",
  "provider-generic": "bg.failProviderGeneric",
  "client-config": "bg.failClientConfig",
  network: "bg.failNetwork",
  timeout: "bg.failTimeout",
  filtered: "bg.failFiltered",
  "empty-response": "bg.failEmptyResponse",
  "max-steps": "bg.failMaxSteps",
  "compaction-failed": "bg.failCompaction",
  unexpected: "bg.failUnexpected",
};
var failureActions = {
  "attachment-unavailable": "editTurn",
  "partial-reply": "continueReply",
  auth: "retryConfigured",
  "connection-gone": "retryConfigured",
  "rate-limited": "retry",
  "model-unavailable": "retry",
  "context-overflow": "compact",
  "request-too-large": undefined,
  "provider-error": "retry",
  "request-rejected": "retry",
  "provider-generic": "retry",
  "client-config": undefined,
  network: "retry",
  timeout: "retry",
  filtered: "editTurn",
  "empty-response": "retry",
  "max-steps": "retry",
  "compaction-failed": "retry",
  unexpected: "retry",
};
var failureReasons = {
  auth: "bg.reasonAuth",
  "connection-gone": "bg.reasonConnectionGone",
  "rate-limited": "bg.reasonRateLimited",
  "quota-exhausted": "bg.reasonQuotaExhausted",
  "model-unavailable": "bg.reasonModelUnavailable",
  "context-overflow": "bg.reasonContextOverflow",
  "request-too-large": "bg.reasonRequestTooLarge",
  "provider-error": "bg.reasonProviderError",
  "request-rejected": "bg.reasonRequestRejected",
  "provider-generic": "bg.reasonProviderGeneric",
  "client-config": "bg.reasonClientConfig",
  network: "bg.reasonNetwork",
  timeout: "bg.reasonTimeout",
  filtered: "bg.reasonFiltered",
  "empty-response": "bg.reasonEmptyResponse",
  "max-steps": "bg.reasonMaxSteps",
  "compaction-failed": "bg.reasonCompaction",
  unexpected: "bg.reasonUnexpected",
};
function failureNotice(failure, connection) {
  const language = A();
  const values = {};
  if (failure.files) values.files = failure.files;
  if (failure.maxSteps !== undefined) {
    values.maxSteps = failure.maxSteps;
  }
  if (failure.cls === `rate-limited` && failure.retryAfter !== void 0)
    return (
      (values.seconds = failure.retryAfter),
      {
        text: k(language, `bg.failRateLimitedRetryAfter`, values),
        action: `retry`,
      }
    );
  if (failure.cls === "filtered" && failure.hadToolResult === true)
    return {
      text: k(language, "bg.failFilteredTool"),
      action: "editTurn",
    };
  if (failure.status !== undefined) {
    values.status = failure.status;
  }
  if (failure.cls === `auth`)
    return {
      text: rejectedKeyMessage(
        {
          label: connection?.label ?? `?`,
          status: failure.status,
        },
        !0
      ),
      action: `retryConfigured`,
    };
  if (failure.cls === "model-unavailable" && failure.model)
    return {
      text: kiModelUnavailableText(failure),
      action: "retry",
    };
  const i = failureLabels[failure.cls];
  const a = failureActions[failure.cls];
  return {
    text: k(language, i ?? "bg.failUnexpected", values),
    ...(a === undefined
      ? {}
      : {
          action: a,
        }),
  };
}
function failureReason(error) {
  const failure = classifyFailure(error);
  const values = {};
  if (failure.cls === "model-unavailable" && failure.model) return kiModelUnavailableText(failure);
  if (failure.status !== undefined) {
    values.status = failure.status;
  }
  if (failure.maxSteps !== undefined) {
    values.maxSteps = failure.maxSteps;
  }
  const i = failureReasons[failure.cls];
  return k(A(), i, values);
}
