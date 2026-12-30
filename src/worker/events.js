var openPageDialogs = new Map(),
  d = new Map(),
  f = new Map(),
  p = !1;
function m(e) {
  let t = f.get(e);
  if (t) {
    f.delete(e);
    for (let e of t) e();
  }
}
function h() {
  p ||
    ((p = !0),
    kiBrowserChrome.debugger.onEvent.addListener((e, t, n) => {
      if (e.tabId)
        if (t === `Page.javascriptDialogOpening`) {
          let t = n ?? {},
            r = {
              type: t.type ?? `alert`,
              message: t.message ?? ``,
              ...(t.defaultPrompt
                ? {
                    defaultPrompt: t.defaultPrompt,
                  }
                : {}),
            };
          openPageDialogs.set(e.tabId, r);
          kiDialogChanged();
          let i = d.get(e.tabId);
          if (i) for (let e of [...i]) e(r);
        } else t === `Page.javascriptDialogClosed` && (kiForgetDialog(e.tabId), m(e.tabId));
    }),
    chrome.tabs.onRemoved.addListener((e) => {
      (kiForgetDialog(e), m(e));
    }),
    kiBrowserChrome.debugger.onDetach.addListener((e) => {
      e.tabId && (kiForgetDialog(e.tabId), m(e.tabId));
    }));
}
function kiDialogChanged() {
  void chrome.runtime
    .sendMessage({
      type: "KI_NATIVE_DIALOG_CHANGED",
    })
    .catch(() => {});
}
const { kiLateDialog, kiChatDialogFeedback, kiDialogResult, kiDialogList, kiForgetDialog } =
  createDialogLifecycle({
    dialogs: openPageDialogs,
    subscribe: _,
    tabs: (chatId) => getBrowserContext(chatId),
    hasChat: (chatId) => UI.has(chatId),
    isReader: (chatId) => kiPresentationChat("main", chatId),
    note: kiDialogNote,
    changed: kiDialogChanged,
  });
function g(e) {
  return openPageDialogs.get(e);
}
function _(e) {
  let t;
  return {
    promise: new Promise((n) => {
      t = n;
      let r = d.get(e);
      (r || ((r = new Set()), d.set(e, r)), r.add(n));
    }),
    cancel: () => {
      let n = d.get(e);
      n && t && (n.delete(t), n.size === 0 && d.delete(e));
    },
  };
}
function v(e) {
  (kiForgetDialog(e), m(e));
}
function y(e) {
  let t,
    n = new Promise((e) => {
      t = e;
    }),
    r = f.get(e);
  return (
    r || ((r = new Set()), f.set(e, r)),
    r.add(t),
    {
      promise: n,
      cancel: () => {
        let n = f.get(e);
        (n?.delete(t), n?.size === 0 && f.delete(e));
      },
    }
  );
}
