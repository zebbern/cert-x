function partialTextEvent(step) {
  return {type:"content.part",uuid:step.uuid+"-partial",stepUuid:step.uuid,turnId:step.turnId,
    step:step.step,part:{type:"text",text:step.text}};
}
function checkpointReply(run, delta) {
  const step = run.openStep;
  if (!step || !delta) return;
  step.text += delta;
  // Save the first burst on the next tick, coalescing chunks from the same
  // network read. Only later updates wait for the usual chat save interval.
  if (step.timer != null || !hasTranscript(run.session)) return;
  step.timer = setTimeout(() => {
    step.timer = null;
    if (run.discarded || run.openStep !== step || !step.text.trim()) return;
    step.checkpointed = true;
    const event = partialTextEvent(step);
    transcriptWriter.enqueue(run.session, () => ({
      type:"context.append_loop_event",event,time:Date.now(),checkpoint:true,
    }));
  }, step.checkpointed ? saveDelayMs : 0);
}
function savePartialReply(run) {
  const t = run.openStep;
  if (!t?.text.trim()) return false;
  // Close the step in both the journal and the live view. No incomplete
  // function arguments or unexecuted calls become part of the transcript.
  for (const event of [
    partialTextEvent(t),
    {type:"step.end",uuid:t.uuid,turnId:t.turnId,step:t.step,finishReason:"interrupted"},
  ]) {
    recordLoopEvent(run.session,event);
    Q(run,{type:"loop_event",event,at:Date.now()});
  }
  clearTimeout(t.timer);
  run.openStep = null;
  return true;
}
function setChatRunning(run, running, activity = null, completed = false) {
  if (run.running !== running) {
    run.running = running;
    run.activity = running ? activity : null;
    RI();
    if (running) {
      Co(run.session);
    } else {
      wo(run.session);
    }
    broadcastToChat(run, {
      kind: "running",
      running,
      ...(run.activity === null
        ? {}
        : {
            activity: run.activity,
          }),
    });
    if (!running && run.queued.length) {
      if (!completed) run.queuePaused = true;
      if (!run.queuePaused) void processQueue(run);
    }
  }
}
function setChatQueue(run, queue) {
  run.queued = queue;
  if (!queue.length) run.queuePaused = false;
  broadcastToChat(run, {
    kind: "queue",
    queued: queue,
  });
  if (!run.discarded) {
    SO(run.session, queue);
  }
}
async function processQueue(run, resumeId) {
  if (run.discarded || run.running) return;
  const next = run.queued[0];
  if (!next || ((run.queuePaused || resumeId) && next.id !== resumeId)) return;
  const files = await loadQueuedFiles(run.session, next.attachments ?? []);
  // Loading a staged file can overlap deletion or Resume in a second panel.
  if (run.discarded || run.running || run.queued[0] !== next) return;
  const missing = files.find(needsQueuedData);
  if (missing) {
    run.queuePaused = true;
    Q(run,{type:"notice",id:Z("n"),level:"error",text:k(A(),"queue.missing",{file:missing.fileName ?? missing.id})});
    return;
  }
  run.queuePaused = false;
  setChatQueue(run, run.queued.slice(1));
  try {
    await submitMessage(run,next.text,files,next.modelText,false,next.mentionedTabs);
  } finally {
    for (const file of files) hO(run.session,file.id);
  }
}
var panelBindings = new Map();
function disconnectPanelPort(port) {
  for (let t of UI.values()) t.ports.delete(port);
  panelBindings.delete(port);
}
async function getPanelChat(e) {
  const t = chatForPort(e);
  if (t) return t;
  const n = panelBindings.get(e);
  if (!n) return null;
  let r = n.session ?? null;
  let i;
  if (!r) {
    const e = await findChatForTab(n.tabId).catch(() => null);
    if (e) {
      r = e.sessionName;
      i = e.groupId;
    }
  }
  if (!r) return null;
  const a = chatRun(r);
  await hydrateChat(a);
  const o = registerChat(r, i);
  if (!(
    o.primaryTabId != null &&
    (await chrome.tabs.get(o.primaryTabId).then(
      () => true,
      () => false
    ))
  )) {
    Et(r, n.tabId);
  }
  a.ports.add(e);
  return a;
}
async function bindPanelPort(e, t, n) {
  panelBindings.set(e, {
    tabId: t,
    session: n,
  });
  const r = await getPanelChat(e);
  if (r) {
    sendSnapshot(r, e);
  } else {
    postToPort(e, {
      kind: "snapshot",
      session: null,
      version: 0,
      timeline: [],
      running: false,
      queued: [],
      context: {
        tokens: 0,
        maxTokens: 0,
      },
    });
  }
}
async function submitMessage(run, text, attachments, modelText, reuse, mentionedTabs) {
  if (!run.running) {
    await startReply(run, text, attachments, modelText, reuse, undefined, mentionedTabs);
    return;
  }
  if (reuse) return;
  setChatQueue(run, [...run.queued, {
    id: Z("q"), text,
    ...(attachments.length ? {attachments} : {}),
    ...(mentionedTabs?.length ? {mentionedTabs} : {}),
    ...(modelText === undefined ? {} : {modelText}),
  }]);
}
// The Stop button's path, for a response the harness stops itself: the abort reason tells the two apart.
class RepetitionStop extends Error {
  constructor() {
    super("Stopped: the response was repeating itself");
    this.name = "AbortError";
  }
}
// Failures after text has begun that a new request can cure. A refusal of the key, the model, the
// request or the quota is not among them: sending again would change nothing.
const INTERRUPTED_CONTINUE = new Set(["timeout", "network", "provider-error", "provider-generic", "empty-response"]);

async function showNoModels(e, t, n) {
  const r = A();
  const i = (await readConnections()).length > 0;
  const a = {
    type: "notice",
    id: Z("n"),
    level: "error",
  };
  if (!i) {
    Q(e, {
      ...a,
      text: k(r, "bg.noProvider"),
      collapseWhenReady: true,
      level: "info",
      ...(n
        ? {
            action: "openSettings",
          }
        : {}),
    });
    return;
  }
  const o = t.find((e) => e.kind === "auth");
  if (o) {
    Q(e, {
      ...a,
      text: rejectedKeyMessage(o, n),
      ...(n
        ? {
            action: "retryConfigured",
          }
        : {}),
    });
    return;
  }
  const s = t
    .map((e) =>
      k(r, "bg.failureSummary", {
        label: e.label,
        reason: e.kind === "network" ? k(r, "bg.networkError") : `HTTP ${e.status}`,
      })
    )
    .join(k(r, "bg.failureSep"));
  Q(e, {
    ...a,
    text: s
      ? k(r, n ? "bg.catalogFailedRetry" : "bg.catalogFailedLater", {
          summary: s,
        })
      : k(r, n ? "bg.noModelsRetry" : "bg.noModelsLater"),
    ...(n
      ? {
          action: "retry",
        }
      : {}),
  });
}
// A turn that fails where only another model can work continues on the next
// configured one; a notice in the transcript names both, so the switch is visible.
async function startReply(e, text, attachments, modelText, reuse, origin, mentionedTabs) {
  // fallback names the model a failed attempt handed over to; the continuation is a
  // retry of the same user message on it.
  for (let fallback; ;) {
    fallback = await runReply(e, text, attachments, modelText, reuse, origin, mentionedTabs, fallback);
    if (!fallback) return;
    [text, attachments, modelText, reuse, origin, mentionedTabs] = ["", [], undefined, true, undefined, undefined];
  }
}
async function runReply(e, text, attachments, modelText, reuse, origin, mentionedTabs, fallback) {
  const s = new AbortController();
  e.abort = s;
  setChatRunning(e, true);
  const l = Date.now();
  const u = {
    turnId: crypto.randomUUID(),
    sawToolResult: false,
    finish: "success",
    failure: undefined,
    // The step's text as it streams, and the characters since it was last checked for repetition.
    streamed: "",
    checked: 0,
  };
  try {
    const d = e.timeline;
    const f = Z("u");
    if (!reuse) {
      // A follow-up does not open a fresh message: it is the one this message was allowed.
      if (!e.followingUp) e.followups = 0;
      e.followingUp = false;
      Q(e, {
        type: "user_message",
        id: f,
        text, attachments, mentionedTabs, origin,
      });
      e.historyTokens = (e.historyTokens ?? e.contextTokens) + transcriptTokens(messagesFromTimeline(e.timeline.slice(-1)));
    }
    recordPrompt({
      chatId: e.session,
      turnId: u.turnId,
      itemId: f,
      text, mentionedTabs, attachments,
      origin: origin ?? {
        kind: "user",
      },
      reuse,
    });
    let selection;
    try {
      // The models this turn already ran on, so a fallback never repeats a failed one.
      if (!fallback) e.fallbackTried = new Set();
      const chosen = await untilAborted(kiSelectTurnModel(e.session,s.signal,fallback),s.signal);
      selection = chosen.selection;
      const failures = chosen.failures;
      if (!selection) {
        u.finish = "failed";
        await showNoModels(e, failures, true);
        return;
      }
      e.fallbackTried.add(selection.connectionId + "/" + selection.modelId);
      e.modelId = selection.modelId;
      e.outputLimit = selection.capabilities?.maxOutputTokens;
      updateContextTokens(e, e.contextTokens, selection.maxContextTokens ?? 0);
      const currentTimeline =
        modelText === undefined
          ? e.timeline
          : reuse
            ? RF(e.timeline, modelText)
            : reduceTimeline(d, {
                type: "user_message",
                id: f,
                text:modelText, attachments, mentionedTabs, origin,
              });
      const saved = await untilAborted(readChatMessages(e.session), s.signal);
      const messages = saved === null ? messagesFromTimeline(currentTimeline) : [...saved];
      if (saved !== null && modelText !== undefined) {
        const current = messagesFromTimeline(currentTimeline).findLast(keepUserMessage);
        const index = messages.findLastIndex(keepUserMessage);
        if (current && index >= 0) messages[index] = current;
      }
      e.historyTokens = transcriptTokens(messages);
      const source = contextSource(selection);
      const {result,messages:history} = await runChat({
        messages,
        previousReceipt: !reuse && source === e.receiptSource ? {source,tokens:e.contextTokens} : undefined,
        retry:reuse && !origin,
        signal: s.signal,
        conversationId: e.session,
        turnId: u.turnId,
        selection,
        onEvent: (t) => {
          if (t.type === "tool.call") toolCallOwners.set(t.toolCallId, e.session);
          if (t.type === "tool.result") u.sawToolResult = true;
          if (t.type === "step.end" && t.usage) {
            const n = totalTokens(t.usage);
            u.measured = n > 0;
            if (n > 0) {
              e.receiptSource = source;
              t = {...t,contextSource:source};
              updateContextTokens(e, n);
            }
          }

          if (t.type === "step.begin") {
            e.openStep = {
              uuid: t.uuid,
              turnId: t.turnId,
              step: t.step,
              text: "",
            };
            u.streamed = "";
            u.checked = 0;
          }
          if (t.type === "text.delta") {
            checkpointReply(e,t.delta);
            // A response that has fallen into repeating itself is stopped where a reader would
            // stop it. Checked as the text grows, so a loop costs a few hundred characters.
            u.streamed = (u.streamed + t.delta).slice(-4000);
            u.checked += t.delta.length;
            if (u.checked >= 200) {
              u.checked = 0;
              if (repeatedTail(u.streamed)) {
                u.repeated = true;
                s.abort(new RepetitionStop());
              }
            }
          }
          if (t.type === "content.part" && t.part.type === "text" && e.openStep) {
            clearTimeout(e.openStep.timer);
            e.openStep.text = "";
          }
          if (t.type === "turn.interrupted") {
            const text = e.openStep?.text;
            if (savePartialReply(e)) {
              u.partial = true;
              u.partialTokens = textTokens(text);
              if (t.reason === "aborted") Q(e,{type:"notice",...(u.repeated
                ? {id:failureNoticeId(u.turnId),level:"warn",variant:"status",text:k(A(),"run.repetitionStopped")}
                : stoppedReplyNotice(u.turnId,true))});
              return;
            }
          }
          recordLoopEvent(e.session, t);
          if (t.type === "step.end") {
            // Provider-only state belongs to the transcript, never the panel.
            if (t.continuation) {
              const {continuation, ...visible} = t;
              t = visible;
            }
            clearTimeout(e.openStep?.timer);
            e.openStep = null;
          }
          Q(e, {
            type: "loop_event",
            event: t,
            at: Date.now(),
          });
        },
        onContextMessage: (t) => recordContextMessage(e.session, t),
        onCompaction: (t) => {
          const n = Z("cmp");
          recordCompaction(e.session, {...t,automatic:true}, undefined, n);
          Q(e, {
            type: "compaction",
            automatic: true,
            pendingQuestion:t.pendingQuestion,
            id: n,
            summary: t.summary,
            tokensBefore: t.tokensBefore,
            tokensAfter: t.tokensAfter,
            compactedCount: t.compactedCount,
          });
          e.contextWarned = false;
          e.receiptSource = undefined;
          u.measured = false;
          e.historyTokens = t.tokensAfter;
          updateContextTokens(e, t.tokensAfter);
        },
        onChildEvent: (t) => {
          const { event: n } = t;
          if (n.type === "step.end" && n.usage) recordAdditionalUsage(e.session,"child",n.usage);
          if (n.type === "tool.call") {
            toolCallOwners.set(n.toolCallId, e.session);
          }
          Q(e, {
            type: "subagent_event",
            parentToolCallId: t.parentToolCallId,
            event: n,
            at: Date.now(),
          });
        },
      });
      // Provider usage includes instructions and schemas. Keep the transcript
      // estimate separate so a different model can project its own overhead.
      e.historyTokens = transcriptTokens(history);
      u.completed = result.stopReason === "end_turn" && !s.signal.aborted;
      if (result.stopReason === "aborted") u.finish = "stopped";
      u.stopReason = result.stopReason;
      // A response that reached the output limit while repeating itself has nothing to continue.
      if (result.stopReason === "max_tokens" && repeatedTail(u.streamed)) u.repeated = true;
    } catch (t) {
      if (s.signal.aborted || isAbort(t)) {
        u.finish = "stopped";
        if (!u.repeated) Q(e, {
          type: "notice",
          id: Z("n"),
          level: "info",
          text: k(A(), "run.stopped"),
          variant: "status",
        });
      } else {
        const n = (await readConnections()).find((e) => e.id === selection?.connectionId);
        const classified = classifyFailure(t);
        let r = u.partial ? {cls:"partial-reply"} : classified;
        if (r.cls === "filtered") {
          r = {
            ...r,
            hadToolResult: u.sawToolResult,
          };
        }
        const next = await kiModelFallback(selection, classified.cls, e.fallbackTried).catch(() => null);
        if (next) {
          u.finish = "failed";
          u.failure = r;
          Q(e, {
            type: "notice",
            id: Z("n"),
            level: "warn",
            text: k(A(), "bg.modelFallback", { from: selection.modelId, to: next.modelId, reason: failureReason(t) }),
          });
          return next;
        }
        const i = failureNotice(r, n);
        u.finish = "failed";
        u.failure = r;
        // Nobody may be there to press Continue: a stream that stalled or broke after its text had
        // begun is continued once (XBEN-079-24 and XBEN-084-24 ended on a 90-second silence).
        u.interrupted = u.partial && INTERRUPTED_CONTINUE.has(classified.cls);
        Q(e, {
          type: "notice",
          id: failureNoticeId(u.turnId),
          level: "error",
          text: i.text,
          ...(i.action === undefined
            ? {}
            : {
                action: i.action,
              }),
          failureClass: r.cls,
        });
      }
    }
  } finally {
    e.abort = null;
    clearTimeout(e.openStep?.timer);
    e.openStep = null;
    if (u.partialTokens) e.historyTokens += u.partialTokens;
    if (!u.measured) {
      e.receiptSource = undefined;
      if (u.completed) updateContextTokens(e,e.historyTokens);
      else e.contextTokens = e.historyTokens ?? e.contextTokens;
    }
    // Nobody may be there to press Continue. A response that was stopped for repeating itself,
    // one cut by the output limit, or one a stalled or broken stream interrupted after its text
    // began, is followed up once per message, and the chat is not shown as finished in between,
    // so whoever waits for the end sees one run.
    u.followUp = !e.discarded && !(e.followups > 0) && (u.repeated || u.interrupted || u.stopReason === "max_tokens");
    if (!u.followUp) setChatRunning(e, false, null, u.completed);
    broadcastToChat(e, chatSnapshot(e));
    pruneChatHistory();
    recordTurnEnd({
      chatId: e.session,
      turnId: u.turnId,
      reason: u.finish === "success" ? "success" : u.finish === "stopped" ? "aborted" : "failed",
      durationMs: Date.now() - l,
      partial:u.partial,
      ...(u.failure === undefined
        ? {}
        : {
            failure: u.failure,
          }),
    });
    kiTurnEnd(e, u, l);
  }
  if (u.followUp) {
    e.followups++;
    e.followingUp = true;
    await startReply(e, k(A(), u.repeated ? "notice.action.afterRepetition" : "notice.action.continueReply"), [], k(A(), u.repeated ? "notice.afterRepetitionPrompt" : "notice.continuePrompt"), false);
  }
}
async function runRecordedWorkflow(e, t) {
  if (e.running) {
    return;
  }
  const n = (await kO()).find((e) => e.id === t.recId);
  if (!n) {
    Q(e, {
      type: "notice",
      id: Z("n"),
      level: "error",
      text: k(A(), "bg.flowNotFound"),
    });
    return;
  }
  Q(e, {
    type: "user_message",
    id: Z("u"),
    text: t.text,
  });
  const r = new AbortController();
  e.abort = r;
  setChatRunning(e, true);
  let i;
  try {
    i = LO(n, {
      session: e.session,
      signal: r.signal,
      prompt: t.prompt,
      inputValues: t.inputValues,
      adjustment: t.adjustment,
    }).seed;
  } catch (t) {
    Q(e, {
      type: "notice",
      id: Z("n"),
      level: "error",
      text: k(A(), "bg.flowFailedReason", {
        reason: failureReason(t),
      }),
    });
    e.abort = null;
    setChatRunning(e, false);
    return;
  }
  if (r.signal.aborted) {
    Q(e, {
      type: "notice",
      id: Z("n"),
      level: "info",
      text: k(A(), "run.stopped"),
      variant: "status",
    });
    e.abort = null;
    setChatRunning(e, false);
    return;
  }
  Q(e, {
    type: "notice",
    id: Z("n"),
    level: "info",
    text: k(A(), "bg.flowDelegated", {
      name: n.name,
    }),
  });
  await startReply(e, t.text, [], i, true, {
    kind: "skill_activation",
    activationId: Z("sa"),
    skillName: n.name,
    trigger: "user-slash",
  });
}
