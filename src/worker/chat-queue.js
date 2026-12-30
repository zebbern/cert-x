function savePartialReply(run) {
  const t = run.openStep;
  if (t === null) return;
  let n = "";
  for (let t = run.timeline.length - 1; t >= 0; --t) {
    const r = run.timeline[t];
    if (!(r?.kind !== "assistant" || !r.streaming)) {
      if (r.stepUuid.length > 0) break;
      n = r.text;
      break;
    }
  }
  if (n.length !== 0) {
    recordLoopEvent(run.session, {
      type: "content.part",
      uuid: `${t.uuid}-partial`,
      turnId: t.turnId,
      step: t.step,
      stepUuid: t.uuid,
      part: {
        type: "text",
        text: n,
      },
    });
  }
}
function setChatRunning(run, running, activity = null) {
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
    if (!running) {
      setTimeout(() => processQueue(run), 0);
    }
  }
}
function setChatQueue(run, queue) {
  run.queued = queue;
  broadcastToChat(run, {
    kind: "queue",
    queued: queue,
  });
  if (!run.discarded) {
    SO(run.session, queue);
  }
}
function processQueue(run) {
  if (run.discarded || run.running) return;
  const [t, ...n] = run.queued;
  if (t) {
    setChatQueue(run, n);
    (async () => {
      const n = await bO(run.session, t.attachments ?? []);
      try {
        await submitMessage(run, t.text, n, t.modelText, false, t.mentionedTabs);
      } finally {
        for (let n of t.attachments ?? []) hO(run.session, n.id);
      }
    })();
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
    const e = await Ct(n.tabId).catch(() => null);
    if (e) {
      r = e.sessionName;
      i = e.groupId;
    }
  }
  if (!r) return null;
  const a = chatRun(r);
  await hydrateChat(a);
  const o = wt(r, i);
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

async function selectedPresetId(chatId) {
  try {
    const t = await selectedChatModel(chatId);
    return t ? (await fu()).find((e) => e.id === t.connectionId)?.presetId : undefined;
  } catch {
    return;
  }
}
async function showNoModels(e, t, n) {
  const r = A();
  const i = (await fu()).length > 0;
  const a = {
    type: "notice",
    id: Z("n"),
    level: "error",
  };
  for (let e of t)
    recordProviderFailure({
      source: "discovery",
      cls: "discovery",
      ...(e.status === undefined
        ? {}
        : {
            status: e.status,
          }),
      ...(e.requestId === undefined
        ? {}
        : {
            requestId: e.requestId,
          }),
      presetId: e.presetId,
    });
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
async function startReply(e, t, n, r, i, a, o) {
  const s = new AbortController();
  e.abort = s;
  setChatRunning(e, true);
  const l = Date.now();
  const u = {
    turnId: crypto.randomUUID(),
    sawToolResult: false,
    finish: "success",
    failureClass: undefined,
    failure: undefined,
    requestId: undefined,
  };
  try {
    const d = e.timeline;
    const f = Z("u");
    if (!i) {
      Q(e, {
        type: "user_message",
        id: f,
        text: t,
        attachments: n,
        mentionedTabs: o,
        origin: a,
      });
    }
    recordPrompt({
      chatId: e.session,
      turnId: u.turnId,
      itemId: f,
      text: t,
      mentionedTabs: o,
      attachments: n,
      origin: a ?? {
        kind: "user",
      },
      reuse: i,
    });
    const { choice: h, failures: m } = await kiSelectTurnModel(e.session);
    const g = h?.selection ?? null;
    if (!g) {
      u.finish = "failed";
      u.failureClass = "no_model_selection";
      await showNoModels(e, m, true);
      return;
    }
    if (h?.staleModelId !== undefined) {
      Q(e, {
        type: "notice",
        id: Z("n"),
        level: "warn",
        text: k(A(), "bg.modelDelistedFallback", {
          stale: h.staleModelId,
          fallback: g.modelId,
        }),
      });
    }
    e.modelId = g.modelId;
    updateContextTokens(e, e.contextTokens, g.maxContextTokens ?? 0);
    const _ =
      r === undefined
        ? e.timeline
        : i
          ? RF(e.timeline, r)
          : reduceTimeline(d, {
              type: "user_message",
              id: f,
              text: r,
              attachments: n,
              mentionedTabs: o,
              origin: a,
            });
    try {
      await flushTranscript(e.session);
      const t = await readChatMessages(e.session);
      const n = t === null ? messagesFromTimeline(_) : [...t];
      if (t !== null && r !== undefined) {
        const e = messagesFromTimeline(_).findLast((e) => e.role === "user");
        const t = n.findLastIndex((e) => e.role === "user");
        if (e && t >= 0) {
          n[t] = e;
        }
      }
      if (
        (
          await runChat({
            messages: n,
            signal: s.signal,
            conversationId: e.session,
            turnId: u.turnId,
            selection: g,
            onEvent: (t) => {
              if (t.type === "tool.call") toolCallOwners.set(t.toolCallId, e.session);
              if (t.type === "tool.result") u.sawToolResult = true;
              if (t.type === "step.end" && t.usage) {
                const n = totalTokens(t.usage);
                if (n > 0) {
                  updateContextTokens(e, n);
                }
              }
              if (t.type === "step.end") {
                const n = stopReasons[t.finishReason ?? ""];
                if (n !== undefined) {
                  Q(e, {
                    type: "notice",
                    id: Z("n"),
                    level: "warn",
                    text: k(A(), n, {
                      reason: t.rawFinishReason ?? t.finishReason ?? "",
                    }),
                  });
                }
              }
              if (t.type === "step.begin") {
                e.openStep = {
                  uuid: t.uuid,
                  turnId: t.turnId,
                  step: t.step,
                };
              }
              if (t.type === "turn.interrupted") {
                savePartialReply(e);
              }
              recordLoopEvent(e.session, t);
              if (t.type === "step.end") {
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
              recordCompaction(e.session, t, undefined, n);
              Q(e, {
                type: "compaction",
                id: n,
                summary: t.summary,
                tokensBefore: t.tokensBefore,
                tokensAfter: t.tokensAfter,
                compactedCount: t.compactedCount,
              });
              Q(e, {
                type: "notice",
                id: Z("n"),
                level: "info",
                text: k(A(), "bg.compactedAuto", {
                  before: t.tokensBefore,
                  after: t.tokensAfter,
                }),
              });
              e.contextWarned = false;
              updateContextTokens(e, t.tokensAfter);
            },
            onChildEvent: (t) => {
              const { event: n } = t;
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
          })
        ).result.stopReason === "aborted"
      ) {
        u.finish = "stopped";
      }
    } catch (t) {
      if (t instanceof Error && t.name === "AbortError") {
        u.finish = "stopped";
        Q(e, {
          type: "notice",
          id: Z("n"),
          level: "info",
          text: k(A(), "run.stopped"),
          variant: "status",
        });
      } else {
        const n = (await fu()).find((e) => e.id === g.connectionId);
        let r = classifyFailure(t, n?.presetId);
        if (r.cls === "filtered") {
          r = {
            ...r,
            hadToolResult: u.sawToolResult,
          };
        }
        const i = failureNotice(
          r,
          n && {
            label: n.label,
            presetId: n.presetId,
          }
        );
        const a = FE(t);
        u.finish = "failed";
        u.failureClass = r.cls;
        u.failure = r;
        u.requestId = a.requestId;
        recordProviderFailure({
          source: "turn",
          cls: r.cls,
          ...(r.status === undefined
            ? {}
            : {
                status: r.status,
              }),
          ...(n?.presetId === undefined
            ? {}
            : {
                presetId: n.presetId,
              }),
          ...(a.bodyExcerpt === undefined
            ? {}
            : {
                bodyExcerpt: a.bodyExcerpt,
              }),
          ...(a.requestId === undefined
            ? {}
            : {
                requestId: a.requestId,
              }),
        });
        Q(e, {
          type: "notice",
          id: Z("n"),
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
    setChatRunning(e, false);
    broadcastToChat(e, chatSnapshot(e));
    pruneChatHistory();
    recordTurnEnd({
      chatId: e.session,
      turnId: u.turnId,
      reason: u.finish === "success" ? "success" : u.finish === "stopped" ? "aborted" : "failed",
      durationMs: Date.now() - l,
      ...(u.failure === undefined
        ? {}
        : {
            failure: u.failure,
          }),
    });
    kiTurnEnd(e, u, l);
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
        reason: failureReason(t, await selectedPresetId(e.session)),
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
