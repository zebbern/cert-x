const {
  activeSessionIds, readTabSession, findChatForTab, replaceSessionTab, clearChatTabs,
  bindTab, removeTabBinding, tabChat, boundTabs, removeClosedTabGroupBindings,
  groupForChat, groupChat, forgetGroup, ensureTabGroup, updateGroupTitle, groupedTabs,
} = createChatTabs(chrome, Be);

const activeSessions = new Map();
function registerChat(chatId, groupId) {
  const session = activeSessions.get(chatId);
  if (session && (groupId == null || groupId === session.groupId)) return session;
  const sessionName = chatId.startsWith("chat-") ? chatId : "chat-" + chatId;
  const next = { ...session, conversationId: chatId, sessionName, groupId };
  activeSessions.set(chatId, next);
  return next;
}
function Tt(e) {
  return activeSessions.get(e);
}
function Et(e, t) {
  let n = activeSessions.get(e);
  n &&
    activeSessions.set(e, {
      ...n,
      primaryTabId: t,
    });
}
function Dt(e) {
  let t = activeSessions.get(e);
  if (!t || t.primaryTabId == null) return;
  let { primaryTabId: n, ...r } = t;
  activeSessions.set(e, r);
}
function Ot(e, t) {
  kiWorkspaceParents.set(e, kiWorkspaceOwner(t));
  let n = activeSessions.get(t);
  if (!n) throw Error(`bindConversationToParent: parent conversation ${t} has no binding`);
  let r = {
    conversationId: e,
    sessionName: n.sessionName,
  };
  return (activeSessions.set(e, r), r);
}
function kt(e) {
  (activeSessions.delete(e), kiWorkspaceParents.delete(e), kiContextTurns.delete(e));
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
    // A navigation that failed leaves the browser's own error page under the address asked for,
    // so it reads as a success until the page is read (XBEN-099-24 read one and gave up).
    if (extra?.navigationError)
      return {
        success: !1,
        url,
        requested,
        tabId: id,
        error: `navigate: ${extra.navigationError} for ${requested}`,
        detailHint: `This is the browser's error page, not the target's answer: nothing is served at that address. Continue from an address the task gave, or that the run scope names.`,
      };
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
      i && (await ensureTabGroup(n.id, i, a));
      await T(n.id);
      return fresh(n.id);
    }
    if (((n = o), n.url?.startsWith(`chrome://`) || n.url?.startsWith(`edge://`))) {
      n = await Gt(t, !1);
      je(n.id);
      i && (await ensureTabGroup(n.id, i, a));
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
        onErr,
        navigationError = ``,
        startUrl = ``;
      let cleanup = () => {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(onUp);
        chrome.webNavigation.onErrorOccurred.removeListener(onErr);
        chrome.downloads?.onCreated && chrome.downloads.onCreated.removeListener(onDl);
      };
      let finish = (extra) => {
        if (done) return;
        done = !0;
        cleanup();
        n({ ...(extra || {}), navigationError });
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
      // The main frame's failure, said with the result instead of left on the page.
      onErr = (details) => {
        if (details.tabId === e && details.frameId === 0 && !navigationError) navigationError = details.error;
      };
      chrome.webNavigation.onErrorOccurred.addListener(onErr);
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
