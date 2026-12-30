var saveDelayMs = 400;
var maxSaveDelayMs = 2e3;
function RI() {
  Au();
}
const UI = new Map();
ku(() => [...UI.values()].some((e) => e.running));
var toolCallOwners = new Map();
var nextEventId = 0;
function Z(e) {
  nextEventId += 1;
  return `${e}-${Date.now()}-${nextEventId}`;
}
function chatRun(chatId) {
  let t = UI.get(chatId);
  if (!t) {
    t = {
      session: chatId,
      timeline: [],
      version: 0,
      ports: new Set(),
      abort: null,
      running: false,
      activity: null,
      queued: [],
      contextTokens: 0,
      maxContextTokens: 0,
      contextWarned: false,
      loaded: false,
      loadingPromise: null,
      saveTimer: null,
      savePendingSince: null,
      modelId: "",
      openStep: null,
      discarded: false,
    };
    UI.set(chatId, t);
    try {
      ensureChatStore();
      beginTranscript(chatId, chrome.runtime.getManifest?.().version ?? "");
    } catch (t) {
      console.warn("[chat-store] recorder setup failed", chatId, t);
    }
  }
  return t;
}
var chatStoreReady = false;
function ensureChatStore() {
  if (!chatStoreReady) {
    chatStoreReady = true;
    initializeChatStore({
      onDegraded: (e) => {
        const t = UI.get(e);
        if (t) {
          Q(t, {
            type: "notice",
            id: Z("n"),
            level: "warn",
            text: k(A(), "bg.recordStoreDegraded"),
          });
        }
      },
    });
  }
}
async function hydrateChat(run) {
  if (!run.loaded) {
    run.loadingPromise ??= (async () => {
      try {
        const t = await To(run.session);
        const n = await restoreChat(run.session);
        if (n !== null) {
          run.timeline = oo(n.timeline);
          run.spend = n.spend;
        }
        const r =
          n === null
            ? await _o(run.session)
            : {
                items: run.timeline,
                repairedStaleRun: true,
              };
        if (n === null) {
          run.timeline = r.items;
        }
        if (t && !r.repairedStaleRun) {
          Q(run, {
            type: "notice",
            id: Z("n"),
            level: "warn",
            text: k(A(), "run.stale"),
            action: "retry",
          });
        }
        run.queued = await xO(run.session);
        // Reconnecting to a saved queue is never permission to replay it.
        run.queuePaused = run.queued.length > 0;
        const a = new Set(KN.listPending().map((e) => e.toolCallId));
        const o = new Set(nP.listPending().map((e) => e.id));
        let s = 0;
        for (let t of run.timeline)
          if (t.kind === "permission" && !a.has(t.request.toolCallId)) {
            Q(run, {
              type: "permission_resolved",
              toolCallId: t.request.toolCallId,
            });
            s += 1;
          } else {
            if (t.kind === "handoff" && !o.has(t.request.id)) {
              Q(run, {
                type: "handoff_resolved",
                handoffId: t.request.id,
              });
              s += 1;
            }
          }
        if (s > 0) {
          Q(run, {
            type: "notice",
            id: Z("n"),
            level: "warn",
            text: k(A(), "notice.stalePromptsInvalidated"),
          });
        }
        run.historyTokens = transcriptTokens(
          n === null ? messagesFromTimeline(run.timeline) : [...n.messages]
        );
        run.contextTokens = n?.receipt?.tokens ?? run.historyTokens;
        run.receiptSource = n?.receipt?.source;
        run.loaded = true;
      } catch (t) {
        throw ((run.loadingPromise = null), t);
      }
    })();
    await run.loadingPromise;
  }
}
function scheduleChatSave(run) {
  if (run.discarded) return;
  const t = Date.now();
  run.savePendingSince ??= t;
  if (t - run.savePendingSince >= maxSaveDelayMs) {
    saveChat(run);
    return;
  }
  if (run.saveTimer) {
    clearTimeout(run.saveTimer);
  }
  run.saveTimer = setTimeout(() => {
    saveChat(run);
  }, saveDelayMs);
}
function saveChat(run) {
  if (!run.discarded) {
    run.saveTimer &&= (clearTimeout(run.saveTimer), null);
    run.savePendingSince = null;
    vo(run.session, run.timeline, {
      onQuotaExceeded: (e) => {
        reportStorageQuota();
      },
      onSaveRecovered: () => {
        ze();
      },
    });
  }
}
function postToPort(port, message) {
  try {
    port.postMessage(message);
  } catch {}
}
function broadcastToChat(run, message) {
  if (!run.discarded) for (let n of run.ports) postToPort(n, message);
}
function broadcastAllChats(message) {
  for (let t of UI.values())
    if (!t.discarded)
      for (let n of t.ports)
        postToPort(n, {
          kind: "quota",
          exceeded: message,
        });
}
function sendSnapshot(e, t) {
  postToPort(t, chatSnapshot(e));
}
function chatSnapshot(run) {
  return {
    kind: "snapshot",
    session: run.session,
    version: run.version,
    timeline: run.timeline,
    running: run.running,
    ...(run.activity === null
      ? {}
      : {
          activity: run.activity,
        }),
    queued: run.queued,
    context: contextSnapshot(run),
    quotaExceeded: Le(),
  };
}
function contextSnapshot(run) {
  return {
    tokens: run.contextTokens,
    historyTokens: run.historyTokens ?? run.contextTokens,
    receiptSource: run.receiptSource,
    maxTokens: run.maxContextTokens,
    ...(run.spend && {spend:run.spend}),
  };
}
function updateContextTokens(run, tokens, maximum) {
  const r = maximum ?? run.maxContextTokens;
  if (
    !(tokens === run.contextTokens && r === run.maxContextTokens) &&
    ((run.contextTokens = tokens),
    (run.maxContextTokens = r),
    broadcastToChat(run, {
      kind: "context",
      context: contextSnapshot(run),
    }),
    requestBudget({history:tokens},r,run.outputLimit).nearLimit && !run.contextWarned && !run.discarded)
  ) {
    run.contextWarned = true;
    const n = Math.round((tokens / r) * 100);
    Q(run, {
      type: "notice",
      id: Z("n"),
      level: "warn",
      text: k(A(), "bg.contextWarning", {
        pct: n,
      }),
      action: "compact",
    });
  }
}
function Q(run, action) {
  kiWatch(run, action);
  run.timeline = reduceTimeline(run.timeline, action);
  run.version += 1;
  broadcastToChat(run, {
    kind: "action",
    version: run.version,
    action,
  });
  if (!hasTranscript(run.session)) {
    scheduleChatSave(run);
  }
}
