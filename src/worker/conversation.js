async function runConversation(e) {
  try {
    return await runConversationLoop(e);
  } finally {
    await ka(e.conversationId);
  }
}
// Setup can be shared by several tabs. Detach an interrupted turn without
// cancelling another chat's refresh or starting later work on its behalf.
async function prepareChatTools(chatId, signal) {
  for (const load of [() => kiMcpRefresh(chatId,signal), kiPtkLoad, kiDastLoad, kiAuthzLoad]) {
    signal.throwIfAborted();
    await untilAborted(load(),signal);
  }
}

async function runConversationLoop(e) {
  e.signal.throwIfAborted();
  const withoutTools = isTextOnlyProfile(e.turnProfile) || e.llm.capability?.tools === false;
  const kiView = (e.profile ?? "main") === "main" ? new Map() : null;
  let t = e.skills ?? createSkillRegistry(await untilAborted(readSavedSkills(),e.signal)),
    n = new Transcript(e.initialMessages,e.previousReceipt),
    r = messages => compatibleImages(omitOlderScreenshots(omitOlderSnapshots(messages)), e.llm.capability),
    i = () => r(n.messages),
    a = AM({
      appendTranscriptRecord: async (e) => {
        n.appendLoopEvent(e);
      },
      emitLiveEvent: (t) => {
        e.onEvent(t);
      },
    }),
    o = null;
  function s(e) {
    if (e.type === `turn.interrupted` && e.reason === `error`) {
      o = e;
      return;
    }
    return a(e);
  }
  let c = (e) => {
      if (o === null) return;
      const interrupted = o;
      o = null;
      // File failures already carry the specific remedy and edit action.
      if (!(e instanceof AttachmentUnavailable) && !isContentFilterFailure(e)) a(interrupted);
    },
    u = (n) => BP(e.conversationId, n, t, {kiView, onChildEvent:e.onChildEvent}, e.profile),
    d = withoutTools
      ? []
      : (kiContextTurns.has(kiContextOwner(e.conversationId)) || (await untilAborted(kiContextPrepare(e.conversationId,e.signal),e.signal)),
        await prepareChatTools(e.conversationId,e.signal),
        u(e.llm)),
    p = !e.chatProvider ? null : new ChatCompactor(n, {
      provider: e.chatProvider,
      model: e.llm.modelName,
      systemPrompt: e.llm.systemPrompt,
      capability: e.llm.capability,
      loopTools: d,
      canRetry: kiRetryable,
      onCompaction: e.onCompaction,
      onSummaryUsage: e.onSummaryUsage,
    });
  try {
    if (e.includeBrowserContext) await appendBrowserContext(e.conversationId, n, e.onContextMessage, e.signal);
  } catch (error) {
    e.signal.throwIfAborted();
    console.warn("[cert-x] Could not add browser context", error);
  }
  const m = e.turnId ?? crypto.randomUUID();
  // A failed turn still did work: its transcript reaches the caller before
  // the error does. It is read here, outside the catch, whose own n is a flag,
  // with any tool call left without its result closed as interrupted so the
  // transcript can be continued. A transcript that cannot be projected must
  // not replace the real error.
  const interrupted = () => { if (!e.onInterrupted) return; try { n.closePendingToolResults(); e.onInterrupted(n.messages); } catch {} };
  for (;;)
    try {
      const result = await runTurn({
        kiBefore: async () => {
          kiDialogStep(kiView);
          (await kiGate(e.conversationId, e.signal), kiDrainSteer(e.conversationId, n, e.onContextMessage));
        },
        turnId: m,
        signal: e.signal,
        llm: e.llm,
        buildMessages: i,
        buildMessagesStrict: () => r(n.strictMessages),
        buildMessagesMediaDegraded: () => r(n.mediaDegradedMessages),
        buildMessagesMediaStripped: () => r(n.mediaStrippedMessages),
        dispatchEvent: s,
        tools: d,
        ...(p === null
          ? {}
          : {
              hooks: {
                beforeStep: async ({ signal: e }) => {
                  await p?.beforeStep(e);
                },
                afterStep: async () => {
                  await p?.afterStep();
                },
                shouldContinueAfterStop: (stop) => kiLateDialog(kiView, e, n, stop),
              },
            }),
      });
      // A long value the answer retypes one character off a tool result is the harness's to
      // set right: the tool's value is stated under the answer, which is left as written.
      if (result.stopReason === "end_turn")
        for (const { written, returned } of mistypedValues(n.messages)) s({ type: "value.mistyped", uuid: uN(), written, returned });
      return { result, messages: n.messages };
    } catch (t) {
      if (p === null) throw (interrupted(), c(t), t);
      let n = t instanceof APIContextOverflowError || (t instanceof ChatError && t.code === ErrorCode.CONTEXT_OVERFLOW),
        r = n ? p.estimateCurrentRequestTokens() : void 0;
      if (n || p.shouldRecoverFromContextOverflow(t, r)) {
        (p.observeContextOverflow(r ?? p.estimateCurrentRequestTokens()),
          await p.handleOverflowError(e.signal, t),
          (o = null));
        continue;
      }
      throw (interrupted(), c(t), t);
    }
}
function isContentFilterFailure(e) {
  let t = e;
  for (let e = 0; e < 8 && t != null; e += 1) {
    if (t instanceof APIContentFilterError) return !0;
    t = t instanceof Error ? t.cause : void 0;
  }
  return !1;
}
