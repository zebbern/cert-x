async function runConversation(e) {
  try {
    return await runConversationLoop(e);
  } finally {
    await ka(e.conversationId);
  }
}
async function runConversationLoop(e) {
  const kiView = (e.profile ?? "main") === "main" ? new Map() : null;
  let t = e.skills ?? createSkillRegistry(await readSavedSkills()),
    n = new Transcript(e.initialMessages),
    r = (e) => wN(TN(e)),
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
      let t = o;
      ((o = null), !isContentFilterFailure(e) && a(t));
    },
    l =
      e.injectors === void 0
        ? null
        : new bN(
            e.injectors({
              context: {
                get history() {
                  return n.history;
                },
                appendSystemReminder: (t, r) => {
                  let i = n.history.length;
                  n.appendSystemReminder(t, r);
                  let a = n.history[i];
                  a !== void 0 && e.onContextMessage?.(a);
                },
              },
            })
          ),
    u = (n) =>
      isTextOnlyProfile(e.turnProfile)
        ? []
        : BP(
            e.conversationId,
            n,
            t,
            {
              kiView,
              ...(e.onChildEvent === void 0
                ? {}
                : {
                    onChildEvent: e.onChildEvent,
                  }),
            },
            e.profile
          ),
    d = isTextOnlyProfile(e.turnProfile)
      ? []
      : (kiContextTurns.has(kiContextOwner(e.conversationId)) || (await kiContextPrepare(e.conversationId)),
        await kiMcpRefresh(e.conversationId),
        await kiPtkLoad(),
        await kiDastLoad(),
        await kiAuthzLoad(),
        await kiBrowseLoad(),
        u(e.llm)),
    p = !e.chatProvider ? null : new ChatCompactor(n, {
      provider: e.chatProvider,
      model: e.llm.modelName,
      systemPrompt: e.llm.systemPrompt,
      capability: e.llm.capability,
      loopTools: d,
      canRetry: kiRetryable,
      onCompaction: e.onCompaction,
    });
  try {
    await l?.inject();
  } catch (e) {
    console.warn(`[agent-loop] turn-start injection failed`, e);
  }
  const m = crypto.randomUUID();
  for (;;)
    try {
      return {
        result: await runTurn({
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
        }),
        messages: n.messages,
      };
    } catch (t) {
      if (p === null) throw (c(t), t);
      let n = t instanceof APIContextOverflowError || (t instanceof ChatError && t.code === ErrorCode.CONTEXT_OVERFLOW),
        r = n ? p.estimateCurrentRequestTokens() : void 0;
      if (n || p.shouldRecoverFromContextOverflow(t, r)) {
        (p.observeContextOverflow(r ?? p.estimateCurrentRequestTokens()),
          await p.handleOverflowError(e.signal, t),
          (o = null));
        continue;
      }
      throw (c(t), t);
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
