function registerSelectionCards() {
  chrome.runtime.onConnect.addListener((e) => {
    if (e.name === "selection-explain") {
      connectSelectionCard(e);
    }
  });
}
function connectSelectionCard(port) {
  const tab = port.sender?.tab;
  const tabId = tab?.id;
  const windowId = tab?.windowId;
  const cardId = `card-${crypto.randomUUID()}`;
  const controller = new AbortController();
  let started = false;
  let quote = null;
  const answers = {
    explain: {
      text: "",
      finished: false,
    },
    translate: {
      text: "",
      finished: false,
    },
  };
  let sent = false;
  let chatIdPromise = null;
  let translation = null;
  const post = (t) => {
    try {
      port.postMessage(t);
    } catch {}
  };
  port.onDisconnect.addListener(() => controller.abort("port_disconnected"));
  const sendSelection = (e) => {
    if (tabId != null) {
      notifyPanelSelection({
        kind: "selection",
        tabId,
        text: e.text ?? "",
        ...(e.source?.url === undefined
          ? {}
          : {
              url: e.source.url,
            }),
        ...(e.source?.title === undefined
          ? {}
          : {
              title: e.source.title,
            }),
        ...(e.source?.favIconUrl === undefined
          ? {}
          : {
              favIconUrl: e.source.favIconUrl,
            }),
        ...(e.context === undefined
          ? {}
          : {
              context: e.context,
            }),
        card: cardId,
        at: Date.now(),
      });
    }
  };
  const followUp = (e, t, r) => {
    if (tabId != null) {
      if (t.length === 0) {
        sendSelection(e);
        return;
      }
      notifyPanelSelection({
        kind: "card-sent",
        tabId,
        card: cardId,
        text: e.text ?? "",
        at: Date.now(),
      });
      getOrCreateChatForTab(tabId)
        .then((n) =>
          submitSelectionFollowup({
            session: n,
            text: t,
            attachments: [e],
          })
        )
        .catch(r);
    }
  };
  port.onMessage.addListener((e) => {
    const g = e;
    if (!g) return;
    if (g.kind === "cancel") {
      controller.abort(selectionCancelReason(g.reason));
      return;
    }
    if (g.kind === "setup") {
      void chrome.tabs.create({
        url: chrome.runtime.getURL("providers/providers.html?section=models"),
      });
      return;
    }
    if (g.kind === "follow-up") {
      if (!quote || !chatIdPromise || tabId == null || windowId == null) return;
      vc(windowId);
      const e = g.text.trim();
      const t = quote;
      const a = chatIdPromise;
      const o = (e) => {
        console.warn("[selection-explain] follow-up failed", e);
        sendSelection(t);
      };
      if (sent) {
        notifyPanelSelection({
          kind: "card-sent",
          tabId,
          card: cardId,
          text: t.text ?? "",
          at: Date.now(),
        });
        if (e.length === 0) return;
        getOrCreateChatForTab(tabId)
          .then((t) =>
            submitSelectionFollowup({
              session: t,
              text: e,
              attachments: [],
            })
          )
          .catch(o);
        return;
      }
      const d = answers[g.mode];
      if (d.finished) {
        sent = true;
        const r = d.text;
        a.then(() => prepareSelectionChat(tabId))
          .then(async ({ session: a, fresh: s }) => {
            if (!s) {
              sent = false;
              followUp(t, e, o);
              return;
            }
            notifyPanelSelection({
              kind: "card-sent",
              tabId,
              card: cardId,
              text: t.text ?? "",
              session: a,
              at: Date.now(),
            });
            await submitSelectionFollowup({
              session: a,
              text: e,
              attachments: [t],
              seed: {
                quote: t,
                answer: r,
              },
            });
          })
          .catch(o);
        return;
      }
      if (e.length === 0) {
        sendSelection(t);
        return;
      }
      a.then(() => followUp(t, e, o)).catch(o);
      return;
    }
    if (g.kind === "translate") {
      if (!quote) {
        if (started) {
          post({
            kind: "done",
            mode: "translate",
            request: g.request,
            reason: "failed",
          });
        }
        return;
      }
      translation?.abort("translation_replaced");
      const n = new AbortController();
      const r = () => n.abort(controller.signal.reason);
      controller.signal.addEventListener("abort", r, {
        once: true,
      });
      if (controller.signal.aborted) {
        r();
      }
      translation = n;
      const l = () => translation === n;
      const u = g.request;
      const m = quote;
      const h = {
        text: "",
        finished: false,
      };
      answers.translate = h;
      const _ = (e) => {
        controller.signal.removeEventListener("abort", r);
        if (l()) {
          translation = null;
          h.finished = e === "success" && h.text.trim().length > 0;
          post({
            kind: "done",
            mode: "translate",
            request: u,
            reason: e,
          });
        }
      };
      const v = gF(g.language)
        ? Promise.resolve(g.language)
        : Promise.all([readTranslationLanguage(), getLanguage()]).then(([e, t]) => vF(e, t));
      v.then((s) => {
        if (!l() || n.signal.aborted) {
          controller.signal.removeEventListener("abort", r);
          return;
        }
        answerSelection({
          cardId,
          quote: m,
          mode: "translate",
          language: s,
          signal: n.signal,
          onText: (e) => {
            if (l()) {
              h.text += e;
              post({
                kind: "delta",
                mode: "translate",
                request: u,
                text: e,
              });
            }
          },
        })
          .then(_)
          .catch((e) => {
            if (n.signal.aborted) {
              _("aborted");
              return;
            }
            console.warn("[selection-explain] translation failed", e);
            _("failed");
          });
      });
      return;
    }
    if (g.kind !== "start" || started) return;
    started = true;
    const _ = VP(g.text);
    if (!_ || tabId == null) {
      post({
        kind: "done",
        mode: "explain",
        reason: "failed",
      });
      return;
    }
    const y = $P(g.excerpt, _);
    quote = {
      id: crypto.randomUUID(),
      kind: "selection",
      text: _,
      ...(y === undefined
        ? {}
        : {
            context: y,
          }),
      pinned: true,
      ...(g.url === undefined && g.title === undefined && tab?.favIconUrl === undefined
        ? {}
        : {
            source: {
              ...(g.url === undefined
                ? {}
                : {
                    url: g.url,
                  }),
              ...(g.title === undefined
                ? {}
                : {
                    title: g.title,
                  }),
              ...(tab?.favIconUrl === undefined
                ? {}
                : {
                    favIconUrl: tab.favIconUrl,
                  }),
            },
          }),
    };
    chatIdPromise = getOrCreateChatForTab(tabId);
    chatIdPromise.catch(() => {});
    const x = quote;
    if (g.explain === false) return;
    const C = (e) => {
      answers.explain.finished = e === "success" && answers.explain.text.trim().length > 0;
      post({
        kind: "done",
        mode: "explain",
        reason: e,
      });
    };
    if (!controller.signal.aborted) {
      answerSelection({
        cardId,
        quote: x,
        signal: controller.signal,
        onText: (e) => {
          answers.explain.text += e;
          post({
            kind: "delta",
            mode: "explain",
            text: e,
          });
        },
      })
        .then(C)
        .catch((e) => {
          if (controller.signal.aborted) {
            C("aborted");
            return;
          }
          console.warn("[selection-explain] answer failed", e);
          C("failed");
        });
    }
  });
}
var panelSettingsRequestKey = "panel_settings_request:";
async function requestPanelSettings(e) {
  await chrome.storage.session.set({
    [panelSettingsRequestKey + e]: {
      at: Date.now(),
    },
  });
}
function registerPanelCommands() {
  chrome.runtime.onMessage.addListener((e, t) => {
    if (e?.type === "OPEN_EXTENSION_SETTINGS") {
      const e = t.tab?.windowId;
      if (t.tab?.id == null || e == null) return;
      vc(e)
        .then((t) => {
          if (t) return requestPanelSettings(e);
        })
        .catch(() => {});
      return;
    }
    if (e?.type !== "SELECTION_PIN_TO_PANEL") return;
    const n = t.tab;
    if (n?.id == null || n.windowId == null) return;
    const r = VP(e?.payload?.text);
    if (r) {
      vc(n.windowId);
      notifyPanelSelection({
        kind: "selection",
        tabId: n.id,
        text: r,
        url: typeof e?.payload?.url == "string" ? e.payload.url : n.url,
        title: typeof e?.payload?.title == "string" ? e.payload.title : n.title,
        favIconUrl: n.favIconUrl,
        at: Date.now(),
      });
    }
  });
}
var XB = new KiBrowserControl({
  onToolCall: Ba,
  onDisconnect: () => La(),
  onStateChange: () => chrome.runtime.sendMessage(XB.status()).catch(() => {}),
});
