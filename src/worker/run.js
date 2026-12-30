function stopChat(run) {
  run.abort?.abort(new UserCancellation());
}
// A different panel can advance the chat between rendering and clicking.
// Use the failure's persisted turn ID, including after a worker restart.
async function recoverTurn(run, {session, noticeId, action, editReady}, port) {
  if (!run || run.discarded || run.running || run.session !== session) return;
  const notice = run.timeline.at(-1);
  if (notice?.kind !== "notice" || notice.id !== noticeId || notice.action !== action) return;
  if (action === "continueReply") {
    return submitMessage(run, k(A(),"notice.action.continueReply"), [], k(A(),"notice.continuePrompt"), false);
  }
  const message = run.timeline.findLast(item => item.kind === "user" || item.kind === "compaction");
  if (message?.kind !== "user") return;
  if (action === "editTurn") {
    // Keep history intact if the user types or switches tabs while waiting.
    if (!editReady) return postToPort(port,{kind:"editTurn",noticeId,message});
    return undoLastTurn(run);
  }
  if (action !== "retry" && action !== "retryConfigured") return;
  Q(run,{type:"notice_resolved",noticeId});
  const modelText = message.mentionedTabs?.length
    ? referenceText(withoutMentions(message.text), message.mentionedTabs) : undefined;
  await startReply(run,"",[],modelText,true);
}
async function undoLastTurn(run) {
  recordUndo(run.session, 1);
  Q(run, {
    type: "undo_turn",
    count: 1,
  });
  await flushTranscript(run.session);
  const n = await readChatMessages(run.session);
  if (n !== null) {
    run.receiptSource = undefined;
    run.historyTokens = transcriptTokens(n);
    updateContextTokens(run,run.historyTokens);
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
  const a = new AbortController();
  run.abort = a;
  setChatRunning(run, true, "compact");
  const progressId = Z("n");
  let completed = false;
  try {
    const saved = await untilAborted(readChatMessages(run.session),a.signal);
    const i = saved ?? messagesFromTimeline(run.timeline);
    if (!i.length) {
      Q(run, {type:"notice",id:Z("n"),level:"info",text:k(A(),"bg.nothingToCompact")});
      return;
    }
    const {selection, failures} = await untilAborted(kiSelectTurnModel(run.session,a.signal),a.signal);
    if (!selection) {
      await showNoModels(run, failures, false);
      return;
    }
    run.modelId = selection.modelId;
    Q(run, {
      type: "notice",
      id: progressId,
      level: "info",
      text: k(A(), "bg.compacting"),
    });
    const l = await compactCurrentChat({
      messages: i,
      conversationId: run.session,
      selection,
      instruction,
      signal: a.signal,
    });
    a.signal.throwIfAborted();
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
    run.contextWarned = false;
    run.receiptSource = undefined;
    run.historyTokens = l.tokensAfter;
    updateContextTokens(run, l.tokensAfter);
    completed = true;
  } catch (t) {
    const n = a.signal.aborted || (t instanceof Error && t.name === "AbortError");
    let r;
    if (n) r = k(A(), "bg.compactCancelled");
    else {
      r = k(A(), "bg.compactFailed", {
        message: failureReason(t),
      });
    }
    Q(run, {
      type: "notice",
      id: Z("n"),
      level: n ? "warn" : "error",
      text: r,
    });
  } finally {
    Q(run,{type:"notice_resolved",noticeId:progressId});
    run.abort = null;
    setChatRunning(run, false, null, completed);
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
