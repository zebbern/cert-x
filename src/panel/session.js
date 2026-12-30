var Hk = new Map();
var Uk = "chat-";
var Wk = "agent:";
var Gk = "sidepanel_task_group_bindings";
function Kk(e) {
  if (!e || typeof e != "object" || Array.isArray(e)) return {};
  const t = {};
  for (let [n, r] of Object.entries(e)) {
    if (!/^\d+$/.test(n) || !r || typeof r != "object" || Array.isArray(r)) continue;
    const e = r;
    if (iA(e.sessionName)) {
      t[n] = {
        sessionName: e.sessionName,
        title: typeof e.title == "string" ? e.title : undefined,
        updatedAt: typeof e.updatedAt == "number" ? e.updatedAt : 0,
      };
    }
  }
  return t;
}
async function qk() {
  try {
    return Kk((await chrome.storage.local.get(Gk))[Gk]);
  } catch (e) {
    console.warn("[storage] task-group bindings load failed", e);
    return {};
  }
}
async function Jk(e, t, n) {
  if (!iA(t)) return true;
  try {
    await ne("local", Gk, {
      merge: (r) => {
        const i = Kk(r);
        const a = i[String(e)];
        i[String(e)] = {
          sessionName: t,
          title: n ?? a?.title,
          updatedAt: Date.now(),
        };
        return i;
      },
      confirm: (t, n) => O(Kk(t)[String(e)], n[String(e)]),
    });
    return true;
  } catch (t) {
    console.warn("[storage] task-group binding save failed", e, t);
    return false;
  }
}
async function Yk(e) {
  try {
    await ne("local", Gk, {
      merge: (t) => {
        const n = Kk(t);
        if (String(e) in n) {
          delete n[String(e)];
          return n;
        }
      },
      confirm: (t) => Kk(t)[String(e)] === undefined,
    });
  } catch (t) {
    console.warn("[storage] task-group binding forget failed", e, t);
  }
}
async function Xk(e) {
  const t = await qk();
  const n = Object.entries(t)
    .filter(([, t]) => t.sessionName === e)
    .sort(([, e], [, t]) => t.updatedAt - e.updatedAt);
  const r = Number(n[0]?.[0]);
  return Number.isFinite(r) ? r : null;
}
async function Zk(e) {
  return (await qk())[String(e)]?.sessionName ?? null;
}
var Qk = "sidepanel_tab_bindings";
function $k(e) {
  if (!e || typeof e != "object" || Array.isArray(e)) return {};
  const t = {};
  for (let [n, r] of Object.entries(e)) {
    if (!/^\d+$/.test(n) || !r || typeof r != "object" || Array.isArray(r)) continue;
    const e = r;
    if (iA(e.sessionName)) {
      t[n] = {
        sessionName: e.sessionName,
        updatedAt: typeof e.updatedAt == "number" ? e.updatedAt : 0,
      };
    }
  }
  return t;
}
async function eA() {
  try {
    return $k((await chrome.storage.session.get(Qk))[Qk]);
  } catch (e) {
    console.warn("[storage] tab bindings load failed", e);
    return {};
  }
}
async function canAdoptTab(e, t) {
  if (!iA(t)) return true;
  try {
    await ne("session", Qk, {
      merge: (n) => {
        const r = $k(n);
        r[String(e)] = {
          sessionName: t,
          updatedAt: Date.now(),
        };
        return r;
      },
      confirm: (t, n) => O($k(t)[String(e)], n[String(e)]),
    });
    return true;
  } catch (t) {
    console.warn("[storage] tab binding save failed", e, t);
    checkQuota(t);
    return false;
  }
}
async function nA(e) {
  try {
    await ne("session", Qk, {
      merge: (t) => {
        const n = $k(t);
        if (String(e) in n) {
          delete n[String(e)];
          return n;
        }
      },
      confirm: (t) => $k(t)[String(e)] === undefined,
    });
  } catch (t) {
    console.warn("[storage] tab binding forget failed", e, t);
    checkQuota(t);
  }
}
async function rA(e) {
  return (await eA())[String(e)]?.sessionName ?? null;
}
function iA(e) {
  return typeof e == "string" && e.startsWith(Uk);
}
function aA(e) {
  return `${Wk}${e}`;
}
function oA(e) {
  if (!e?.startsWith("agent:")) return null;
  const t = e.slice(6);
  return iA(t) ? t : null;
}
function sA(e) {
  return iA(e) ? e : `${Uk}${e}`;
}
function createChatId() {
  return `${Uk}${crypto.randomUUID()}`;
}
async function readTabSession(e) {
  try {
    const t = await chrome.tabs.get(e);
    if (t.groupId == null || t.groupId === chrome.tabGroups.TAB_GROUP_ID_NONE) return null;
    const n = await chrome.tabGroups.get(t.groupId);
    const r = oA(n.title);
    if (r) {
      let e = false;
      try {
        e = await Jk(n.id, r, n.title);
      } catch {
        e = false;
      }
      return {
        groupId: n.id,
        sessionName: r,
        bindingPersisted: e,
      };
    }
    const i = await Zk(n.id);
    return i
      ? {
          groupId: n.id,
          sessionName: i,
          bindingPersisted: true,
        }
      : null;
  } catch {
    return null;
  }
}
async function findChatForTab(e) {
  const t = await readTabSession(e);
  if (t) {
    if (t.bindingPersisted) {
      nA(e);
    }
    return {
      groupId: t.groupId,
      sessionName: t.sessionName,
    };
  }
  const n = await rA(e);
  return n
    ? {
        sessionName: n,
      }
    : null;
}
function registerChat(e, t) {
  const n = Hk.get(e);
  if (n) {
    if (t != null && n.groupId !== t) {
      const r = {
        ...n,
        groupId: t,
      };
      Hk.set(e, r);
      return r;
    }
    return n;
  }
  const r = {
    conversationId: e,
    sessionName: sA(e),
    groupId: t,
  };
  Hk.set(e, r);
  return r;
}
function lookupChat(e) {
  return Hk.get(e);
}
function rememberTab(e, t) {
  const n = Hk.get(e);
  if (n) {
    Hk.set(e, {
      ...n,
      primaryTabId: t,
    });
  }
}
function rememberTabGroup(e, t) {
  const n = Hk.get(e);
  if (n) {
    Hk.set(e, {
      ...n,
      groupId: t,
    });
  }
}
function releaseChat(e) {
  Hk.delete(e);
}
