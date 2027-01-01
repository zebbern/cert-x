function oe(e) {
  let t = ie.get(e);
  if (!t) {
    t = {
      refs: new Map(),
      byBackendNode: new Map(),
    };
    ie.set(e, t);
  }
  return t;
}
function se(e) {
  ie.delete(e);
}
function ce(e) {
  ie.delete(e);
}
function le(e) {
  return ie.get(e);
}
function ue(e) {
  return ie.get(e)?.documentKey;
}
function de(e, t) {
  if (oe(e).documentKey !== t) {
    ie.set(e, {
      refs: new Map(),
      byBackendNode: new Map(),
      documentKey: t,
    });
  }
}
function fe(e, t, n, r, x) {
  const i = oe(e);
  const a = i.byBackendNode.get(t);
  if (a !== undefined) {
    const old = i.refs.get(a);
    if (!(x && old && !old.dom)) {
      i.refs.set(a, {
        backendDOMNodeId: t,
        role: n,
        name: r,
        documentKey: i.documentKey,
        ...(x
          ? {
              dom: true,
            }
          : {}),
      });
    }
    return a;
  }
  const o = `e${re()}`;
  i.refs.set(o, {
    backendDOMNodeId: t,
    role: n,
    name: r,
    documentKey: i.documentKey,
    ...(x
      ? {
          dom: true,
        }
      : {}),
  });
  i.byBackendNode.set(t, o);
  return o;
}
function pe(e, t) {
  const n = t.startsWith("@") ? t.slice(1) : t;
  return ie.get(e)?.refs.get(n);
}
function me(e) {
  return /^@?e\d+$/.test(e);
}
var he = "Cannot access a chrome-extension:// URL of different extension";
var ge = `Another browser extension has opened its own panel inside this page, for example a password manager's autofill menu or a translator's popup. Chrome blocks automation of the whole page while that panel is open, so every tool on this tab fails until it closes. Element refs from your last snapshot stay valid. Retry the step once; if it fails again, ask the user to close that extension's panel on the page, then continue.`;
function _e(e) {
  return (e instanceof Error ? e.message : String(e)).includes(he) ? Error(ge) : e;
}
var ve = new Set();
var ye = new Map();
var be = new Map();
var xe = new Set();
var Se = null;
// Tabs where an evaluate timed out. Its timeout does not cancel the script, which keeps the
// page and the target busy, so nothing more is evaluated there until a reload stops it.
var kiHungScripts = new Set();
chrome.tabs.onRemoved.addListener((e) => {
  ve.delete(e);
  be.delete(e);
  xe.delete(e);
  kiHungScripts.delete(e);
  ce(e);
  if (Se === e) {
    Se = null;
  }
});
chrome.webNavigation.onCommitted.addListener((e) => {
  if (e.frameId === 0) kiHungScripts.delete(e.tabId);
});
kiBrowserChrome.debugger.onDetach.addListener((e) => {
  if (e.tabId) {
    ve.delete(e.tabId);
    xe.delete(e.tabId);
    se(e.tabId);
  }
});
async function T(e) {
  if (ve.has(e)) return;
  const t = ye.get(e);
  if (t) return t;
  const n = (async () => {
    se(e);
    try {
      await kiBrowserChrome.debugger.detach({
        tabId: e,
      });
    } catch {}
    try {
      await kiBrowserChrome.debugger.attach(
        {
          tabId: e,
        },
        "1.3"
      );
    } catch (e) {
      throw _e(e);
    }
    ve.add(e);
    try {
      await kiBrowserChrome.debugger.sendCommand(
        {
          tabId: e,
        },
        "Page.enable"
      );
    } catch {}
  })().finally(() => ye.delete(e));
  ye.set(e, n);
  return n;
}
async function Ce(e) {
  xe.delete(e);
  se(e);
  if (ve.has(e)) {
    try {
      await kiBrowserChrome.debugger.detach({
        tabId: e,
      });
    } catch {}
    ve.delete(e);
  }
}
var we = 3e5;
var Te = new Set(["Page.handleJavaScriptDialog", "Page.enable"]);
async function E(e, t, n) {
  const kiDialogTab = e;
  const r = g(e);
  if (r && !Te.has(t))
    throw kiDialogError(
      Error(
        `A JavaScript ${r.type} dialog is open on this tab` +
          (r.message ? ` ("${r.message.slice(0, 200)}")` : "") +
          ' and blocks the page — commands would hang until it is handled. Use the dialog tool (action: "accept" or "dismiss") first.'
      ),
      kiDialogTab,
      r,
      false
    );
  let i, kiTimedOut = false;
  const a = new Promise((e, n) => {
    i = setTimeout(() => {
      kiTimedOut = true;
      // A timed-out evaluate is not cancelled: its script keeps running and keeps sending
      // its requests, so the page and the target stay busy with them.
      n(
        Error(
          t === `Runtime.evaluate`
            ? `${t} timed out after ${we / 1e3}s. Its script keeps running in the tab, so evaluate is refused there until the tab is reloaded (navigate to its URL), which stops the script. For many requests, run them in parallel or in batches, or send them with security_replay_request.`
            : `${t} timed out after ${we / 1e3}s — the tab may be closed, crashed, or the debugger detached. Re-check the tab (list_tabs / navigate) before retrying.`
        )
      );
    }, we);
  });
  const o = Te.has(t) ? null : _(e);
  const s = o
    ? o.promise.then((e) => {
        throw kiDialogError(
          Error(
            `${t} was interrupted: the page opened a JavaScript ${e.type} dialog` +
              (e.message ? ` ("${e.message.slice(0, 200)}")` : "") +
              ' and is now blocked. The triggering action DID run. Use the dialog tool (action: "accept" or "dismiss") to continue.'
          ),
          kiDialogTab,
          e,
          true
        );
      })
    : null;
  try {
    return await Promise.race([
      kiBrowserChrome.debugger.sendCommand(
        {
          tabId: e,
        },
        t,
        n
      ),
      a,
      ...(s ? [s] : []),
    ]);
  } catch (e) {
    // The command itself is still before Chrome. Later commands on the tab are queued behind
    // it, a reload included, so the queue is let past it; an evaluate also marks the tab.
    if (kiTimedOut) {
      kiBrowserChrome.debugger.release?.({ tabId: kiDialogTab }, t);
      if (t === `Runtime.evaluate`) kiHungScripts.add(kiDialogTab);
    }
    throw _e(e);
  } finally {
    clearTimeout(i);
    o?.cancel();
  }
}
async function Ee(e) {
  let t;
  let n = false;
  try {
    n = await Promise.race([
      kiBrowserChrome.debugger
        .sendCommand(
          {
            tabId: e,
          },
          "Emulation.setFocusEmulationEnabled",
          {
            enabled: false,
          }
        )
        .then(
          () => true,
          () => false
        ),
      new Promise((e) => {
        t = setTimeout(() => e(false), 1e3);
      }),
    ]);
  } finally {
    clearTimeout(t);
  }
  if (!n) {
    await Ce(e);
  }
}
async function De(e, t) {
  const n = be.get(e);
  let r;
  const i = new Promise((e) => {
    r = e;
  });
  be.set(e, i);
  await n;
  try {
    return await t();
  } finally {
    if (be.get(e) === i) {
      be.delete(e);
    }
    r();
  }
}
async function Oe(e, t) {
  return De(e, async () => {
    const n = y(e);
    let r = false;
    try {
      await E(e, "Emulation.setFocusEmulationEnabled", {
        enabled: true,
      });
      r = true;
      try {
        return await t();
      } finally {
        if (g(e)) {
          xe.add(e);
          n.promise.then(() => ke(e)).catch(() => {});
        } else {
          n.cancel();
          await Ee(e);
        }
      }
    } finally {
      if (!r) {
        n.cancel();
      }
    }
  });
}
async function ke(e) {
  if (xe.has(e)) {
    await De(e, async () => {
      if (xe.delete(e)) {
        await Ee(e);
      }
    });
  }
}
async function Ae(e) {
  if (e != null)
    try {
      const t = await chrome.tabs.get(e);
      if (t) return t;
    } catch {}
  if (Se !== null)
    try {
      const e = await chrome.tabs.get(Se);
      if (e) return e;
    } catch {
      Se = null;
    }
  return null;
}
async function D(e) {
  const t = await Ae(e);
  if (t) return t;
  const [n] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });
  if (!n?.id) throw Error("No active tab found");
  Se = n.id;
  return n;
}
function je(e) {
  Se = e;
}
