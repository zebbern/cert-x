var uN = () => crypto.randomUUID();
async function dN(e) {
  let {
    turnId: t,
    signal: n,
    buildMessages: r,
    buildMessagesStrict: i,
    buildMessagesMediaDegraded: a,
    buildMessagesMediaStripped: o,
    dispatchEvent: s,
    llm: c,
    tools: l,
    buildTools: u,
    describeMissingTool: d,
    hooks: f,
    log: p,
    currentStep: m,
    maxRetryAttempts: h,
    recordUsage: g,
  } = e;
  if (f?.beforeStep !== void 0) {
    let e = await f.beforeStep({
      turnId: t,
      stepNumber: m,
      signal: n,
      llm: c,
    });
    if (e?.block === !0) throw Error(e.reason ?? `Step ${String(m)} was blocked`);
  }
  n.throwIfAborted();
  let _ = u === void 0 ? l : u(),
    v = await r();
  n.throwIfAborted();
  let y = uN(),
    b = {
      tools: _,
      describeMissingTool: d,
      hooks: f,
      log: p,
      dispatchEvent: s,
      llm: c,
      signal: n,
      turnId: t,
      currentStep: m,
      stepUuid: y,
    };
  await s({
    type: `step.begin`,
    uuid: y,
    turnId: t,
    step: m,
  });
  let x = {
      messages: v,
      tools: _ ?? [],
      signal: n,
      ...hN({
        dispatchEvent: s,
        turnId: t,
        currentStep: m,
        stepUuid: y,
      }),
    },
    S = {
      llm: c,
      dispatchEvent: s,
      turnId: t,
      currentStep: m,
      stepUuid: y,
      maxAttempts: h,
      log: p,
    },
    C,
    ee = !1,
    w = !1;
  try {
    C = await requestReply({
      ...S,
      params: x,
    });
  } catch (e) {
    const sizeError = e instanceof APIRequestTooLargeError;
    const fallback = sizeError ? a : isMediaError(e) ? o : undefined;
    if (fallback) {
      n.throwIfAborted();
      const messages = await fallback();
      const current = [], omitted = new Set(), removed = [];
      for (const [i, message] of v.entries()) {
        for (const [j, part] of message.content.entries()) {
          if (part.currentAttachment) current.push(part.attachmentName);
          if (part.type !== "text" && messages[i]?.content[j]?.type === "text") {
            omitted.add(part.attachmentName || part.type.split("_")[0]);
            removed.push(part);
          }
        }
      }
      if (!omitted.size) {
        if (current.length) throw new AttachmentUnavailable(current);
        throw e;
      }
      n.throwIfAborted();
      const notice = {type:"media.omitted",uuid:uN(),files:[...omitted].join(", ")};
      try {
        C = await requestReply({...S,params:{...x,messages}});
      } catch (failure) {
        await s(notice);
        if (current.length && (isMediaError(failure) || failure instanceof APIRequestTooLargeError))
          throw new AttachmentUnavailable(current);
        throw failure;
      }
      if (!current.length && removed.length === 1 && removed[0].mediaKey &&
          removed[0].type === unsupportedMediaType(e)) notice.mediaKey = removed[0].mediaKey;
      await s(notice);
      ee = sizeError;
      w = !sizeError;
    } else if (i !== void 0 && invalidTranscript(e)) {
      (n.throwIfAborted(),
        p?.warn(`provider rejected request structure; resending with strict projection`, {
          turnStep: `${t}.${String(m)}`,
          model: c.modelName,
        }));
      let r = await i();
      n.throwIfAborted();
      try {
        C = await requestReply({
          ...S,
          params: {
            ...x,
            messages: r,
          },
        });
      } catch (n) {
        throw (
          p?.error(`strict resend still rejected by provider; request remains wire-invalid`, {
            turnStep: `${t}.${String(m)}`,
            model: c.modelName,
            originalError: errorMessage(e),
            strictError: errorMessage(n),
          }),
          n
        );
      }
      p?.info(`recovered after strict resend`, {
        turnStep: `${t}.${String(m)}`,
      });
    } else throw e;
  }
  let te = C.usage;
  g(te);
  let ne = pN(C),
    re = ne;
  if (
    (ne === `tool_use` && (await UM(b, C)).stopTurn && (re = `end_turn`),
    n.throwIfAborted(),
    await s({
      type: `step.end`,
      uuid: y,
      turnId: t,
      step: m,
      usage: te,
      requestedModel: c.modelName,
      responseModel: C.responseModel,
      ...(C.continuation && {continuation:C.continuation}),
      finishReason: re,
      llmFirstTokenLatencyMs: C.streamTiming?.firstTokenLatencyMs,
      llmStreamDurationMs: C.streamTiming?.streamDurationMs,
      llmRequestBuildMs: C.streamTiming?.requestBuildMs,
      llmServerFirstTokenMs: C.streamTiming?.serverFirstTokenMs,
      llmServerDecodeMs: C.streamTiming?.serverDecodeMs,
      llmClientConsumeMs: C.streamTiming?.clientConsumeMs,
      messageId: C.messageId,
      ...mN(C, re),
    }),
    fN(p, t, m, C),
    f?.afterStep !== void 0)
  )
    try {
      await f.afterStep({
        turnId: t,
        stepNumber: m,
        usage: te,
        stopReason: re,
        signal: n,
        llm: c,
      });
    } catch {}
  return {
    usage: te,
    stopReason: re,
    mediaDegradedResendUsed: ee,
    mediaStrippedResendUsed: w,
  };
}
function fN(e, t, n, r) {
  if (e === void 0) return;
  let i = r.streamTiming;
  i !== void 0 &&
    e.info(`llm response`, {
      turnStep: `${t}/${String(n)}`,
      ttftMs: i.firstTokenLatencyMs,
      ...(i.requestBuildMs === void 0
        ? {}
        : {
            requestBuildMs: i.requestBuildMs,
          }),
      ...(i.serverFirstTokenMs === void 0
        ? {}
        : {
            serverFirstTokenMs: i.serverFirstTokenMs,
          }),
      streamDurationMs: i.streamDurationMs,
      ...(i.serverDecodeMs === void 0
        ? {}
        : {
            serverDecodeMs: i.serverDecodeMs,
          }),
      ...(i.clientConsumeMs === void 0
        ? {}
        : {
            clientConsumeMs: i.clientConsumeMs,
          }),
      outputTokens: r.usage.output,
    });
}
function pN(e) {
  switch (e.providerFinishReason) {
    case `truncated`:
      return `max_tokens`;
    case `filtered`:
      return `filtered`;
    case `paused`:
      return `paused`;
    case `other`:
      return `unknown`;
    case `completed`:
    case void 0:
      return e.toolCalls.length > 0 ? `tool_use` : `end_turn`;
    case `tool_calls`:
      return e.toolCalls.length > 0 ? `tool_use` : `unknown`;
    default:
      return e.providerFinishReason;
  }
}
function mN(e, t) {
  let n = e.providerFinishReason;
  return (n === `completed` && t === `end_turn`) || (n === `tool_calls` && t === `tool_use`)
    ? {}
    : {
        ...(n === void 0
          ? {}
          : {
              providerFinishReason: n,
            }),
        ...(e.rawFinishReason === void 0
          ? {}
          : {
              rawFinishReason: e.rawFinishReason,
            }),
      };
}
function hN(e) {
  let { dispatchEvent: t, turnId: n, currentStep: r, stepUuid: i } = e;
  return {
    onUnfinishedUsage: usage => t({type:"provider.usage",category:"interrupted",usage}),
    onTextDelta: (e) => {
      t({
        type: `text.delta`,
        delta: e,
      });
    },
    onThinkDelta: (e) => {
      t({
        type: `thinking.delta`,
        delta: e,
      });
    },
    onToolCallDelta: (e) => {
      t({
        type: `tool.call.delta`,
        toolCallId: e.toolCallId,
        name: e.name,
        argumentsPart: e.argumentsPart,
      });
    },
    onTextPart: async (e) => {
      await t({
        type: `content.part`,
        uuid: uN(),
        turnId: n,
        step: r,
        stepUuid: i,
        part: e,
      });
    },
    onThinkPart: async (e) => {
      await t({
        type: `content.part`,
        uuid: uN(),
        turnId: n,
        step: r,
        stepUuid: i,
        part: e,
      });
    },
  };
}
var gN = 1e3;
