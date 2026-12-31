async function oP(e) {
  let t = crypto.randomUUID(),
    // The transcript of the failed run that got furthest.
    work,
    n = (n) => {
      e.onChildEvent?.({
        parentToolCallId: e.parentToolCallId,
        agentId: t,
        event: n,
      });
    };
  (n({
    type: "subagent.started",
  }),
    Ot(t, e.parentConversationId));
  let r = new AbortController(),
    i = () => {
      r.abort(e.parentSignal.reason);
    };
  e.parentSignal.aborted
    ? r.abort(e.parentSignal.reason)
    : e.parentSignal.addEventListener("abort", i, {
        once: !0,
      });
  let go = async (resume) => {
    let o = resume
        ? [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: e.prompt + resume,
                },
              ],
              toolCalls: [],
            },
          ]
        : [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: e.prompt,
                },
              ],
              toolCalls: [],
            },
          ],
      { result: i, messages: a } = await runConversation({
        initialMessages: o,
        conversationId: t,
        llm: e.llm,
        signal: r.signal,
        onEvent: n,
        profile: "subagent",
        onInterrupted: (messages) => {
          // The [resume] rerun starts over, so keep whichever run got further.
          if (messages.length > (work?.length ?? 0)) work = messages;
        },
      });
    if (i.stopReason === "aborted")
      throw r.signal.reason ?? new DOMException("Subagent aborted", "AbortError");
    return {
      text: sP(a).trim() || "(subagent produced no text)",
      tabId: Tt(t)?.primaryTabId,
    };
  };
  try {
    return await go();
  } catch (x) {
    if (r.signal.aborted || !kiRetryable(x, classifyFailure(x).cls)) throw x;
    return await go(
      "\n\n[resume] Your previous attempt was interrupted mid-run. Work you already persisted (knowledge-graph writes, saved files, runs) survived. Re-read the durable state (graph_digest/graph_find where relevant), verify only what is missing, and produce the final answer immediately. Do not redo completed work."
    );
  } finally {
    (e.parentSignal.removeEventListener("abort", i), kt(t), e.onWork?.(work));
  }
}
function sP(e) {
  for (let t = e.length - 1; t >= 0; t--) {
    let n = e[t];
    if (n.role !== `assistant`) continue;
    let r = n.content.filter((e) => e.type === `text`).map((e) => e.text);
    if (r.length > 0) return r.join(``);
  }
  return ``;
}
