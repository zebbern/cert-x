function stopChat(run) {
  run.abort?.abort(new UserCancellation());
}
async function retryChat(run) {
  if (run.running) return;
  let t;
  for (let n = run.timeline.length - 1; n >= 0; --n) {
    const r = run.timeline[n];
    if (r?.kind === "user") {
      t = r;
      break;
    }
  }
  if (t) {
    for (let t = run.timeline.length - 1; t >= 0; --t) {
      const n = run.timeline[t];
      if (
        n?.kind === "notice" &&
        (n.action === "retry" ||
          n.action === "retryConfigured" ||
          n.action === "relogin" ||
          n.action === "signin")
      ) {
        Q(run, {
          type: "notice_resolved",
          noticeId: n.id,
        });
        break;
      }
    }
    await startReply(
      run,
      "",
      [],
      t.mentionedTabs?.length ? ik(rk(t.text), t.mentionedTabs) : undefined,
      true
    );
  }
}
async function undoLastTurn(run) {
  if (run.running) return;
  let t = false;
  for (let n = run.timeline.length - 1; n >= 0; --n) {
    const r = run.timeline[n];
    if (r?.kind === "compaction") break;
    if (r?.kind === "user") {
      t = true;
      break;
    }
  }
  if (!t) return;
  recordUndo(run.session, 1);
  Q(run, {
    type: "undo_turn",
    count: 1,
  });
  await flushTranscript(run.session);
  const n = await readChatMessages(run.session);
  if (n !== null) {
    updateContextTokens(run, transcriptTokens([...n]));
  }
}
async function requestCompaction(run, instruction) {
  if (run.running) {
    Q(run, {
      type: "notice",
      id: Z("n"),
      level: "warn",
      text: k(A(), "bg.busyCompact"),
    });
    return;
  }
  await flushTranscript(run.session);
  const r = await readChatMessages(run.session);
  const i = r === null ? messagesFromTimeline(run.timeline) : [...r];
  if (i.length === 0) {
    Q(run, {
      type: "notice",
      id: Z("n"),
      level: "info",
      text: k(A(), "bg.nothingToCompact"),
    });
    return;
  }
  const a = new AbortController();
  run.abort = a;
  setChatRunning(run, true, "compact");
  try {
    const { models: r, failures: o } = await pu();
    const s = await chooseChatModel(run.session, r);
    if (!s) {
      await showNoModels(run, o, false);
      return;
    }
    run.modelId = s.modelId;
    Q(run, {
      type: "notice",
      id: Z("n"),
      level: "info",
      text: k(A(), "bg.compacting"),
    });
    const l = await compactCurrentChat({
      messages: i,
      conversationId: run.session,
      selection: s,
      instruction,
      signal: a.signal,
    });
    const u = Z("cmp");
    recordCompaction(run.session, l, instruction, u);
    Q(run, {
      type: "compaction",
      id: u,
      summary: l.summary,
      tokensBefore: l.tokensBefore,
      tokensAfter: l.tokensAfter,
      compactedCount: l.compactedCount,
    });
    Q(run, {
      type: "notice",
      id: Z("n"),
      level: "info",
      text: k(A(), "bg.compactedManual", {
        before: l.tokensBefore,
        after: l.tokensAfter,
      }),
    });
    run.contextWarned = false;
    updateContextTokens(run, l.tokensAfter);
  } catch (t) {
    const n = a.signal.aborted || (t instanceof Error && t.name === "AbortError");
    let r;
    if (n) r = k(A(), "bg.compactCancelled");
    else {
      const n = await selectedPresetId(run.session);
      const i = classifyFailure(t, n);
      const a = FE(t);
      recordProviderFailure({
        source: "compact",
        cls: i.cls,
        ...(i.status === undefined
          ? {}
          : {
              status: i.status,
            }),
        ...(n === undefined
          ? {}
          : {
              presetId: n,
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
      r = k(A(), "bg.compactFailed", {
        message: failureReason(t, n),
      });
    }
    Q(run, {
      type: "notice",
      id: Z("n"),
      level: n ? "warn" : "error",
      text: r,
    });
  } finally {
    run.abort = null;
    setChatRunning(run, false);
    broadcastToChat(run, chatSnapshot(run));
  }
}
function runForToolCall(callId) {
  const t = toolCallOwners.get(callId);
  return t ? (UI.get(t) ?? null) : null;
}
function publishPermissionUpdate(event) {
  if (event.type === "requested" && event.request) {
    const t = runForToolCall(event.request.toolCallId);
    if (t) {
      Q(t, {
        type: "permission_requested",
        id: Z("perm"),
        request: event.request,
      });
    }
  } else if (event.type === "resolved" && event.toolCallId) {
    const t = runForToolCall(event.toolCallId);
    if (t) {
      Q(t, {
        type: "permission_resolved",
        toolCallId: event.toolCallId,
      });
    }
  }
}
function publishHandoffUpdate(event) {
  if (event.type === "requested" && event.request) {
    const t = runForToolCall(event.request.id);
    if (t) {
      Q(t, {
        type: "handoff_requested",
        id: Z("handoff"),
        request: event.request,
      });
    }
  } else if (event.type === "resolved" && event.id) {
    const t = runForToolCall(event.id);
    if (t) {
      Q(t, {
        type: "handoff_resolved",
        handoffId: event.id,
      });
    }
  }
}
var subscribedToRunUpdates = false;
function subscribeToRunUpdates() {
  if (!subscribedToRunUpdates) {
    subscribedToRunUpdates = true;
    Ie(broadcastAllChats);
    KN.subscribe(publishPermissionUpdate);
    nP.subscribe(publishHandoffUpdate);
    rj().then(JN);
    chrome.storage.onChanged.addListener((e, t) => {
      if (t !== "local") return;
      const n = e.sidepanel_approval_mode;
      if (n) {
        JN(nj(n.newValue));
      }
    });
  }
}
