var QB = "install_popup_v2";
var $B = "install_popup_first_opened_at";
var eV = "install-popup";
var tV = 2880 * 60 * 1e3;
var nV = "install_popup_v1";
var rV = "pages/install-welcome.html";
function configureWelcomePopup() {
  const e = chrome.sidePanel;
  let t = false;
  let n = Promise.resolve();
  const r = (e) => {
    n = n.then(e).catch((e) => console.warn("[install-popup]", e));
  };
  const i = async () => {
    try {
      await chrome.action.setPopup({
        popup: "",
      });
    } finally {
      await e?.setPanelBehavior({
        openPanelOnActionClick: true,
      });
    }
  };
  const a = async (t) => {
    const n = await chrome.storage.local.get([QB, nV]);
    const r = n[QB];
    if (r) {
      if (e?.onOpened || r.source === "legacy") return;
      const { dueAt: t, ...n } = r;
      await chrome.storage.local.set({
        [QB]: {
          ...n,
          source: "legacy",
        },
      });
      return;
    }
    const i = Date.now();
    const a = n[nV];
    const o = !e?.onOpened || a?.shown ? "legacy" : t;
    const s = {
      source: o,
      startedAt: i,
    };
    if (o !== "legacy") {
      s.dueAt = i + tV;
    }
    await chrome.storage.local.set({
      [QB]: s,
    });
  };
  const o = async () => {
    try {
      const n = await chrome.storage.local.get([QB, $B]);
      const r = n[QB];
      if (n.install_popup_first_opened_at) {
        t = true;
      }
      if (!e?.onOpened || t || !r?.dueAt || r.shownAt) {
        await chrome.alarms.clear(eV);
        return;
      }
      if (Date.now() < r.dueAt) {
        await chrome.alarms.create(eV, {
          when: r.dueAt,
        });
        return;
      }
      const a = await chrome.windows.getLastFocused({
        windowTypes: ["normal"],
      });
      if (!a.focused || a.id === undefined) return;
      try {
        await chrome.sidePanel.setPanelBehavior({
          openPanelOnActionClick: false,
        });
        await chrome.action.setPopup({
          popup: rV,
        });
        const e = await chrome.storage.local.get($B);
        if (t || e.install_popup_first_opened_at) return;
        await chrome.action.openPopup({
          windowId: a.id,
        });
        await chrome.storage.local.set({
          [QB]: {
            ...r,
            shownAt: Date.now(),
          },
        });
        await chrome.alarms.clear(eV);
      } finally {
        await i();
      }
    } catch (e) {
      console.warn("[install-popup] show failed:", e);
    }
  };
  e?.onOpened?.addListener(() => {
    t = true;
    r(async () => {
      if (
        !(await chrome.storage.local.get("install_popup_first_opened_at")).install_popup_first_opened_at
      ) {
        await chrome.storage.local.set({
          [$B]: Date.now(),
        });
      }
      await chrome.alarms.clear(eV);
    });
  });
  chrome.runtime.onInstalled.addListener(({ reason: e }) => {
    if (!(e !== "install" && e !== "update")) {
      r(async () => {
        await a(e === "install" ? "install" : "legacy");
        await o();
      });
    }
  });
  chrome.runtime.onStartup.addListener(() => {
    r(async () => {
      await a("first-run");
      await o();
    });
  });
  chrome.alarms.onAlarm.addListener((e) => {
    if (e.name === "install-popup") {
      r(o);
    }
  });
  chrome.windows.onFocusChanged.addListener((e) => {
    if (e !== chrome.windows.WINDOW_ID_NONE) {
      r(o);
    }
  });
  r(async () => {
    await i();
    if (!e?.onOpened) {
      await a("legacy");
    }
    await o();
  });
}
