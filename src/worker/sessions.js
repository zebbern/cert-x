function Tt(e) {
  return Xe.get(e);
}
function Et(e, t) {
  let n = Xe.get(e);
  n &&
    Xe.set(e, {
      ...n,
      primaryTabId: t,
    });
}
function Dt(e) {
  let t = Xe.get(e);
  if (!t || t.primaryTabId == null) return;
  let { primaryTabId: n, ...r } = t;
  Xe.set(e, r);
}
function Ot(e, t) {
  kiWorkspaceParents.set(e, kiWorkspaceOwner(t));
  let n = Xe.get(t);
  if (!n) throw Error(`bindConversationToParent: parent conversation ${t} has no binding`);
  let r = {
    conversationId: e,
    sessionName: n.sessionName,
  };
  return (Xe.set(e, r), r);
}
function kt(e) {
  (Xe.delete(e), kiWorkspaceParents.delete(e), kiContextTurns.delete(e));
}
var At = {
    twitter: `blue`,
    xhs: `red`,
    zhihu: `blue`,
    worldquant: `purple`,
  },
  jt = [`green`, `yellow`, `cyan`, `orange`, `pink`, `grey`],
  Mt = new Map(),
  Nt = new Map(),
  Pt = 0,
  Ft = !1;
function It() {
  Ft ||
    ((Ft = !0),
    chrome.tabGroups.onRemoved.addListener((e) => {
      for (let [t, n] of Mt)
        if (n === e.id) {
          Mt.delete(t);
          break;
        }
      rt(e.id);
    }));
}
async function Lt(e) {
  try {
    let t = await Rt(e);
    return t == null
      ? []
      : (
          await chrome.tabs.query({
            groupId: t,
          })
        )
          .map((e) => e.id)
          .filter((e) => e != null);
  } catch {
    return [];
  }
}
async function Rt(e) {
  let t = Mt.get(e);
  if (t != null)
    try {
      return (await chrome.tabGroups.get(t), nt(t, e), t);
    } catch {
      Mt.delete(e);
    }
  let n = await at(e);
  if (n != null)
    try {
      let t = await chrome.tabGroups.get(n);
      return (t.title && Nt.set(e, t.title), Mt.set(e, n), n);
    } catch {
      await rt(n);
    }
  let r = await chrome.tabGroups.query({
      title: vt(e),
    }),
    i = r[0]?.id;
  return i == null ? null : (Mt.set(e, i), nt(i, e, r[0]?.title), i);
}
async function zt(e, t, n) {
  for (let r = 0; r < 3; r += 1) {
    try {
      let r = await Ut(e, t, n);
      if ((await chrome.tabs.get(e)).groupId === r) return r;
    } catch {}
    await new Promise((e) => setTimeout(e, 60));
  }
  return (console.warn(`[tab-group] tab ${e} could not be grouped into session "${t}" after retries`), null);
}
function Bt(e) {
  return e?.trim() || void 0;
}
async function Vt(e, t, n) {
  let r = Bt(n);
  if (!r) {
    await nt(e, t);
    return;
  }
  (Nt.set(t, r),
    await chrome.tabGroups.update(e, {
      title: r,
    }),
    await nt(e, t, r));
}
async function Ht(e, t) {
  let n = Bt(t);
  if (!n) return !1;
  Nt.set(e, n);
  let r = await Rt(e);
  if (r == null) return !1;
  try {
    return (
      await chrome.tabGroups.update(r, {
        title: n,
      }),
      await nt(r, e, n),
      !0
    );
  } catch {
    return !1;
  }
}
async function Ut(e, t, n) {
  let r = await Rt(t);
  if (r != null)
    return (
      await chrome.tabs.group({
        tabIds: e,
        groupId: r,
      }),
      await Vt(r, t, n),
      r
    );
  let i = vt(t),
    a = Bt(n);
  a && Nt.set(t, a);
  let o = a ?? Nt.get(t) ?? i,
    s = await chrome.tabs.group({
      tabIds: e,
    }),
    c = At[t] ?? jt[Pt++ % jt.length];
  return (
    await chrome.tabGroups.update(s, {
      title: o,
      color: c,
      collapsed: !1,
    }),
    Mt.set(t, s),
    await nt(s, t, o),
    s
  );
}
function Wt(e) {
  return /no current window/i.test(String(e));
}
async function Gt(e, t) {
  try {
    return await chrome.tabs.create({
      url: e,
      active: t,
    });
  } catch (n) {
    if (!Wt(n)) throw n;
    let r = (
      await chrome.windows.create({
        url: e,
        focused: t,
      })
    ).tabs?.[0];
    if (!r?.id) throw n;
    return r;
  }
}
var Kt = class {
  name = `navigate`;
  async result(id, requested, frameId, extra) {
    let tab = await chrome.tabs.get(id).catch(() => null);
    let url = extra?.downloadUrl || tab?.url || requested;
    return {
      success: !0,
      url,
      requested,
      redirected: url !== requested,
      tabId: id,
      ...(frameId == null
        ? {}
        : {
            frameId,
          }),
      ...(extra?.downloaded
        ? {
            downloaded: !0,
            suggestedFilename: extra.filename || ``,
          }
        : {}),
    };
  }
  async execute(e) {
    let t = e.url;
    if (!t) throw Error(`navigate: url is required`);
    let n,
      r = e.newTab,
      i = e._session,
      a = e.group_title,
      o = r ? null : await Ae(e._tabId);
    let fresh = async (id) => {
      if (t === `about:blank`)
        return {
          success: !0,
          url: `about:blank`,
          requested: t,
          redirected: !1,
          tabId: id,
        };
      let loaded = await this.waitForLoad(id, t, !1);
      return this.result(id, t, void 0, loaded);
    };
    if (!o) {
      n = await Gt(t, !1);
      je(n.id);
      i && (await zt(n.id, i, a));
      await T(n.id);
      return fresh(n.id);
    }
    if (((n = o), n.url?.startsWith(`chrome://`) || n.url?.startsWith(`edge://`))) {
      n = await Gt(t, !1);
      je(n.id);
      i && (await zt(n.id, i, a));
      await T(n.id);
      return fresh(n.id);
    }
    (await T(n.id), je(n.id));
    if (String(t).startsWith(`data:`))
      throw Error(
        `navigate: Chrome blocks top-level navigation to data: URLs in an existing tab. Pass newTab:true to open it in a new tab.`
      );
    if (t === `about:blank`) {
      let c = (
        await E(n.id, `Page.navigate`, {
          url: t,
        })
      ).frameId;
      return {
        success: !0,
        url: `about:blank`,
        requested: t,
        redirected: n.url !== `about:blank`,
        tabId: n.id,
        frameId: c,
      };
    }
    let same = !1;
    try {
      same = new URL(n.url).href === new URL(t).href;
    } catch {
      same = n.url === t;
    }
    let c;
    if (same) {
      await E(n.id, `Page.reload`, {
        ignoreCache: !0,
      });
      c = (
        await chrome.webNavigation
          .getAllFrames({
            tabId: n.id,
          })
          .catch(() => [])
      )?.find((e) => e.parentFrameId === -1)?.frameId;
    } else
      c = (
        await E(n.id, `Page.navigate`, {
          url: t,
        })
      ).frameId;
    let loaded = await this.waitForLoad(n.id, t, same);
    return this.result(n.id, t, c, loaded);
  }
  waitForLoad(e, t, requireNew) {
    return new Promise((n, r) => {
      let done = !1,
        timer,
        onUp,
        onDl,
        startUrl = ``;
      let cleanup = () => {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(onUp);
        chrome.downloads?.onCreated && chrome.downloads.onCreated.removeListener(onDl);
      };
      let finish = (extra) => {
        if (done) return;
        done = !0;
        cleanup();
        n(extra || {});
      };
      let fail = (err) => {
        if (done) return;
        done = !0;
        cleanup();
        r(err);
      };
      let matches = (url) => {
        if (!url) return !1;
        if (String(t).startsWith(`data:`)) return url === t;
        try {
          return new URL(url).href === new URL(t).href;
        } catch {
          return url === t;
        }
      };
      onDl = (item) => {
        if (item.tabId != null && item.tabId !== e) return;
        finish({
          downloaded: !0,
          filename: item.filename,
          downloadUrl: item.finalUrl || item.url,
        });
      };
      timer = setTimeout(() => {
        this.domUsable(e, t).then((ok) => {
          ok ? finish() : fail(Error(`navigate: page load timeout (30s)`));
        });
      }, 3e4);
      chrome.downloads?.onCreated && chrome.downloads.onCreated.addListener(onDl);
      chrome.tabs.get(e, (tab) => {
        if (kiBrowserChrome.runtime.lastError) {
          chrome.tabs.onUpdated.addListener(onUp);
          return;
        }
        startUrl = tab?.url || ``;
        if (!requireNew && matches(tab?.url) && tab?.status === `complete`) finish();
        else {
          onUp = (id, info, tab) => {
            if (id !== e || info.status !== `complete` || !tab.url || tab.url === `about:blank`) return;
            if (
              matches(tab.url) ||
              (tab.url !== startUrl && (String(t).startsWith(`http`) || String(t).startsWith(`data:`)))
            )
              finish();
          };
          chrome.tabs.onUpdated.addListener(onUp);
        }
      });
    });
  }
  async domUsable(e, t) {
    try {
      let n = await chrome.tabs.get(e);
      if (!n.url) return !1;
      if (t === `about:blank`) return n.url === `about:blank`;
      if (String(t).startsWith(`data:`)) return n.url === t;
      let got = n.url,
        want = t;
      try {
        got = new URL(n.url).href;
        want = new URL(t).href;
      } catch {}
      if (got !== want && !(String(t).startsWith(`http`) && n.url.startsWith(`http`))) return !1;
      let r = (
        await E(e, `Runtime.evaluate`, {
          expression: `document.readyState`,
          returnByValue: !0,
        })
      ).result?.value;
      return r === `interactive` || r === `complete`;
    } catch {
      return !1;
    }
  }
};
function qt(e) {
  try {
    return new URL(e).hostname.toLowerCase();
  } catch {
    return e.replace(/^\.+/, ``).replace(/\/.*$/, ``).toLowerCase();
  }
}
function Jt(e) {
  return e.replace(/^www\./, ``);
}
function Yt(e, t) {
  let n = Jt(qt(t));
  if (!n) return !1;
  let r = Jt(qt(e));
  return r === n || r.endsWith(`.${n}`);
}
