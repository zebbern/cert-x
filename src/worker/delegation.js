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
  // A subagent runs on the chat's model unless its workspace or profile names one for
  // subagents, the work with the most calls and the least judgment. A model that cannot
  // be had is no reason to refuse the work: the subagent runs on the chat's model, and
  // its result says so.
  let subagentLlm = e.llm,
    modelHint = "";
  const context = kiContextFor(e.parentConversationId);
  if (context.subagentModel)
    try {
      const { selection } = await kiModelForContext(context, r.signal, context.subagentModel);
      if (!selection) throw Error("The subagent model is unavailable.");
      subagentLlm = (await connectChatModel(selection, e.llm.systemPrompt)).llm;
    } catch (error) {
      if (r.signal.aborted) throw error;
      modelHint = "The subagent model " + context.subagentModel.modelId + " could not be used, so the subagent ran on the chat's model. Choose another under Profiles or Workspaces.";
    }
  let go = async (resume) => {
    const said = text => ({ role: "user", content: [{ type: "text", text }], toolCalls: [] });
    // A resume continues the interrupted transcript, so its tool results are
    // still at hand; a run that got no further than its prompt starts over.
    let o = resume ? (work?.length > 1 ? [...work, said(resume)] : [said(e.prompt + resume)]) : [said(e.prompt)],
      { result: i, messages: a } = await runConversation({
        initialMessages: o,
        conversationId: t,
        llm: subagentLlm,
        signal: r.signal,
        onEvent: n,
        profile: "subagent",
        onInterrupted: (messages) => {
          // A resumed run continues the earlier transcript, so the longest one is complete.
          if (messages.length > (work?.length ?? 0)) work = messages;
        },
      });
    if (i.stopReason === "aborted")
      throw r.signal.reason ?? new DOMException("Subagent aborted", "AbortError");
    return {
      text: sP(a).trim() || "(subagent produced no text)",
      tabId: Tt(t)?.primaryTabId,
      ...(modelHint ? { detailHint: modelHint } : {}),
    };
  };
  try {
    return await go();
  } catch (x) {
    if (r.signal.aborted || !kiRetryable(x, classifyFailure(x).cls)) throw x;
    return await go(
      work?.length > 1
        ? "\n\n[resume] Your previous attempt was interrupted mid-run; its transcript is above, with tool calls that had no result closed as interrupted. Do not redo completed work: re-read only what is missing (graph_digest/graph_find where relevant), then produce the final answer immediately."
        : "\n\n[resume] Your previous attempt was interrupted mid-run. Work you already persisted (knowledge-graph writes, saved files, runs) survived. Re-read the durable state (graph_digest/graph_find where relevant), verify only what is missing, and produce the final answer immediately. Do not redo completed work."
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
