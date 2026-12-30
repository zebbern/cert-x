async function getOrCreateChatForTab(tabId) {
  const t = await findChatForTab(tabId).catch(() => null);
  if (t) return t.sessionName;
  const n = createChatId();
  await bindTab(tabId, n);
  return n;
}
async function prepareSelectionChat(tabId) {
  const t = await getOrCreateChatForTab(tabId);
  const n = chatRun(t);
  await hydrateChat(n);
  if (n.running || n.queued.length > 0)
    return {
      session: t,
      fresh: !1,
    };
  if (!n.timeline.some((e) => e.kind === "user"))
    return {
      session: t,
      fresh: true,
    };
  const r = createChatId();
  await bindTab(tabId, r);
  if (await readTabSession(tabId)) {
    await chrome.tabs.ungroup(tabId).catch(() => {});
  }
  return {
    session: r,
    fresh: true,
  };
}
function seedSelectionExchange(run, quote, answer) {
  if (run.running || run.queued.length > 0 || run.timeline.some((e) => e.kind === "user")) return false;
  const r = crypto.randomUUID();
  const i = Z("u");
  Q(run, {
    type: "user_message",
    id: i,
    text: "",
    attachments: [quote],
  });
  recordPrompt({
    chatId: run.session,
    turnId: r,
    itemId: i,
    text: "",
    attachments: [quote],
    origin: {
      kind: "user",
    },
    reuse: false,
  });
  const a = crypto.randomUUID();
  const o = [
    {
      type: "step.begin",
      uuid: a,
      turnId: r,
      step: 1,
    },
    {
      type: "content.part",
      uuid: crypto.randomUUID(),
      turnId: r,
      step: 1,
      stepUuid: a,
      part: {
        type: "text",
        text: answer,
      },
    },
    {
      type: "step.end",
      uuid: a,
      turnId: r,
      step: 1,
      finishReason: "end_turn",
    },
  ];
  for (let t of o) {
    recordLoopEvent(run.session, t);
    Q(run, {
      type: "loop_event",
      event: t,
      at: Date.now(),
    });
  }
  recordTurnEnd({
    chatId: run.session,
    turnId: r,
    reason: "success",
    durationMs: 0,
  });
  pruneChatHistory();
  return true;
}
async function submitSelectionFollowup(request) {
  const t = chatRun(request.session);
  await hydrateChat(t);
  const n = request.seed !== undefined && seedSelectionExchange(t, request.seed.quote, request.seed.answer);
  if (request.text.length !== 0) {
    await submitMessage(t, request.text, n ? [] : request.attachments, undefined, false);
  }
}
function connectPanelMirror(port) {
  port.onMessage.addListener((t) => {
    const n = t;
    if (n)
      switch (n.kind) {
        case "subscribe":
          bindPanelPort(port, n.tabId, n.session ?? null);
          return;
        case "send":
          getPanelChat(port).then((t) => {
            if (t) {
              submitMessage(t, n.text, n.attachments ?? [], n.modelText, n.reuse ?? false, n.mentionedTabs);
            }
          });
          return;
        case "dispatch":
          getPanelChat(port).then((e) => {
            if (e) {
              Q(e, n.action);
            }
          });
          return;
        case "runWorkflow":
          getPanelChat(port).then((t) => {
            if (t) {
              runRecordedWorkflow(t, n);
            }
          });
          return;
        case "stop":
          getPanelChat(port).then((e) => {
            if (e) {
              stopChat(e);
            }
          });
          return;
        case "retry":
          getPanelChat(port).then((e) => {
            if (e) {
              retryChat(e);
            }
          });
          return;
        case "undoTurn":
          getPanelChat(port).then((e) => {
            if (e) {
              undoLastTurn(e);
            }
          });
          return;
        case "stageOriginal":
          getPanelChat(port).then((e) => {
            if (e) {
              storeOriginalAttachment(e.session, n.id, n.original);
            }
          });
          return;
        case "discardOriginal":
          getPanelChat(port).then((e) => {
            if (e) {
              dropOriginalAttachment(e.session, n.id);
            }
          });
          return;
        case "queueRemove":
          getPanelChat(port).then((e) => {
            if (!e) return;
            const t = e.queued.find((e) => e.id === n.id);
            for (let n of t?.attachments ?? []) {
              hO(e.session, n.id);
              dropOriginalAttachment(e.session, n.id);
            }
            setChatQueue(
              e,
              e.queued.filter((e) => e.id !== n.id)
            );
          });
          return;
        case "compact":
          getPanelChat(port).then((t) => {
            if (t) {
              requestCompaction(t, n.instruction);
            }
          });
          return;
        case "generateAgentSkill":
          getPanelChat(port).then(async (t) => {
            if (t) {
              const e = Tt(t.session)?.primaryTabId;
              const n =
                e == null
                  ? undefined
                  : await chrome.tabs.get(e).then(
                      (e) => e.url,
                      () => undefined
                    );
              SD(t.session, t.timeline, n);
            }
          });
          return;
        case "permission":
          KN.resolve(n.toolCallId, n.decision);
          return;
        case "handoff":
          nP.resolve(n.id, n.outcome);
          return;
      }
  });
  port.onDisconnect.addListener(() => disconnectPanelPort(port));
}
function chatForPort(port) {
  for (let t of UI.values()) if (t.ports.has(port)) return t;
  return null;
}
async function onTabGroupRemoved(group) {
  const chatId = (await groupChat(group.id)) ?? chatFromGroupTitle(group.title);
  await forgetGroup(group.id);
  if (chatId) await discardLiveChat(chatId);
}
async function onTabRemoved(tabId) {
  const t = await tabChat(tabId);
  if (t) {
    await removeTabBinding(tabId);
    (await groupForChat(t)) ?? (await discardLiveChat(t), await sweepOrphanChats());
  }
}
async function discardLiveChat(chatId, { archive: t = true } = {}) {
  const n = UI.get(chatId);
  if (n) {
    n.discarded = true;
    n.abort?.abort();
    n.saveTimer &&= (clearTimeout(n.saveTimer), null);
    for (let t of KN.listPending())
      if ((toolCallOwners.get(t.toolCallId) ?? t.session) === chatId) {
        KN.resolve(t.toolCallId, "deny");
      }
    for (let t of nP.listPending())
      if (toolCallOwners.get(t.id) === chatId) {
        nP.resolve(t.id, "aborted");
      }
    for (let e of n.ports)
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
    n.ports.clear();
    UI.delete(chatId);
    RI();
  }
  await tO(chatId);
  await Eo(chatId);
  await wo(chatId);
  await CO(chatId);
  await TO(chatId);
  await gO(chatId);
  await modelSettings.forget(chatId);
  await clearChatTabs(chatId);
  kt(chatId);
  if (t) {
    archiveClosedChat(chatId);
  }
  Ve();
}
async function sweepOrphanChats() {
  const e = new Set(UI.keys());
  const t = await $A(e);
  if (t.keys > 0) {
    Ve();
  }
  await modelSettings.prune(new Set([...e, ...(await activeSessionIds())]));
}
