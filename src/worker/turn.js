async function runTurn(e) {
  let {
      turnId: t,
      signal: n,
      llm: r,
      buildMessages: i,
      buildMessagesStrict: a,
      buildMessagesMediaDegraded: o,
      buildMessagesMediaStripped: s,
      dispatchEvent: c,
      tools: l,
      buildTools: u,
      describeMissingTool: d,
      hooks: f,
      log: p,
      maxSteps: m = gN,
      maxRetryAttempts: h,
      kiBefore: kiB,
    } = e,
    g = emptyUsage(),
    _ = 0,
    v = `end_turn`,
    y,
    b = !1,
    x = !1,
    S = (e) => {
      g = mergeUsage(g, e);
    };
  try {
    for (;;) {
      if ((await kiB?.(), n.throwIfAborted(), _ >= m)) throw stepLimitError(m);
      ((_ += 1), (y = _));
      let e = await dN({
        turnId: t,
        signal: n,
        buildMessages: x && s !== void 0 ? s : b && o !== void 0 ? o : i,
        buildMessagesStrict: a,
        buildMessagesMediaDegraded: o,
        buildMessagesMediaStripped: s,
        dispatchEvent: c,
        llm: r,
        tools: l,
        buildTools: u,
        describeMissingTool: d,
        hooks: f,
        log: p,
        currentStep: _,
        maxRetryAttempts: h,
        recordUsage: S,
      });
      if (
        ((y = void 0),
        (b ||= e.mediaDegradedResendUsed === !0),
        (x ||= e.mediaStrippedResendUsed === !0),
        e.stopReason === `tool_use`)
      )
        continue;
      let g = e.stopReason;
      if (
        ((v = g),
        !(
          await f?.shouldContinueAfterStop?.({
            turnId: t,
            stepNumber: _,
            usage: e.usage,
            stopReason: g,
            signal: n,
            llm: r,
          })
        )?.continue)
      )
        break;
    }
  } catch (e) {
    if (isAbort(e) || n.aborted) {
      let t = isUserCancellation(n.reason) || isUserCancellation(e) ? `user_cancelled` : `aborted`;
      return (
        c(vN(`aborted`, _, y, void 0, t)),
        {
          stopReason: `aborted`,
          steps: _,
          usage: g,
        }
      );
    }
    throw (c(vN(isStepLimit(e) ? `max_steps` : `error`, _, y, errorMessage(e))), e);
  }
  return {
    stopReason: v,
    steps: _,
    usage: g,
  };
}
function vN(e, t, n, r, i = e) {
  return {
    type: `turn.interrupted`,
    reason: e,
    attemptedSteps: t,
    ...(n === void 0
      ? {}
      : {
          activeStep: n,
        }),
    ...(r === void 0
      ? {}
      : {
          message: r,
        }),
    interruptReason: i,
  };
}
