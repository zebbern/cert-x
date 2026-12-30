var Xe = new Map();
var Ze = "chat-";
var Qe = "agent:";
var $e = "sidepanel_task_group_bindings";
function et(e) {
  if (!e || typeof e != "object" || Array.isArray(e)) return {};
  const t = {};
  for (let [n, r] of Object.entries(e)) {
    if (!/^\d+$/.test(n) || !r || typeof r != "object" || Array.isArray(r)) continue;
    const e = r;
    if (_t(e.sessionName)) {
      t[n] = {
        sessionName: e.sessionName,
        title: typeof e.title == "string" ? e.title : undefined,
        updatedAt: typeof e.updatedAt == "number" ? e.updatedAt : 0,
      };
    }
  }
  return t;
}
async function tt() {
  try {
    return et((await chrome.storage.local.get($e))[$e]);
  } catch (e) {
    console.warn("[storage] task-group bindings load failed", e);
    return {};
  }
}
async function nt(e, t, n) {
  if (!_t(t)) return true;
  try {
    await updateStorage("local", $e, {
      merge: (r) => {
        const i = et(r);
        const a = i[String(e)];
        i[String(e)] = {
          sessionName: t,
          title: n ?? a?.title,
          updatedAt: Date.now(),
        };
        return i;
      },
      confirm: (t, n) => sameValue(et(t)[String(e)], n[String(e)]),
    });
    return true;
  } catch (t) {
    console.warn("[storage] task-group binding save failed", e, t);
    return false;
  }
}
async function rt(e) {
  try {
    await updateStorage("local", $e, {
      merge: (t) => {
        const n = et(t);
        if (String(e) in n) {
          delete n[String(e)];
          return n;
        }
      },
      confirm: (t) => et(t)[String(e)] === undefined,
    });
  } catch (t) {
    console.warn("[storage] task-group binding forget failed", e, t);
  }
}
async function removeClosedTabGroupBindings() {
  const e = await tt();
  const t = [];
  for (let n of Object.keys(e))
    try {
      await chrome.tabGroups.get(Number(n));
    } catch {
      t.push(n);
    }
  if (t.length === 0) return [];
  try {
    await updateStorage("local", $e, {
      merge: (e) => {
        const n = et(e);
        let r = false;
        for (let e of t)
          if (e in n) {
            delete n[e];
            r = true;
          }
        return r ? n : undefined;
      },
      confirm: (e) => {
        const n = et(e);
        return t.every((e) => !(e in n));
      },
    });
  } catch (e) {
    console.warn("[storage] stale task-group binding prune failed", e);
    return [];
  }
  return t.map(Number);
}
async function at(e) {
  const t = await tt();
  const n = Object.entries(t)
    .filter(([, t]) => t.sessionName === e)
    .sort(([, e], [, t]) => t.updatedAt - e.updatedAt);
  const r = Number(n[0]?.[0]);
  return Number.isFinite(r) ? r : null;
}
async function ot(e) {
  return (await tt())[String(e)]?.sessionName ?? null;
}
var st = "sidepanel_tab_bindings";
function ct(e) {
  if (!e || typeof e != "object" || Array.isArray(e)) return {};
  const t = {};
  for (let [n, r] of Object.entries(e)) {
    if (!/^\d+$/.test(n) || !r || typeof r != "object" || Array.isArray(r)) continue;
    const e = r;
    if (_t(e.sessionName)) {
      t[n] = {
        sessionName: e.sessionName,
        updatedAt: typeof e.updatedAt == "number" ? e.updatedAt : 0,
      };
    }
  }
  return t;
}
async function lt() {
  try {
    return ct((await chrome.storage.session.get(st))[st]);
  } catch (e) {
    console.warn("[storage] tab bindings load failed", e);
    return {};
  }
}
async function ut(e, t) {
  if (!_t(t)) return true;
  try {
    await updateStorage("session", st, {
      merge: (n) => {
        const r = ct(n);
        r[String(e)] = {
          sessionName: t,
          updatedAt: Date.now(),
        };
        return r;
      },
      confirm: (t, n) => sameValue(ct(t)[String(e)], n[String(e)]),
    });
    return true;
  } catch (t) {
    console.warn("[storage] tab binding save failed", e, t);
    Be(t);
    return false;
  }
}
async function removeTabBinding(e) {
  try {
    await updateStorage("session", st, {
      merge: (t) => {
        const n = ct(t);
        if (String(e) in n) {
          delete n[String(e)];
          return n;
        }
      },
      confirm: (t) => ct(t)[String(e)] === undefined,
    });
  } catch (t) {
    console.warn("[storage] tab binding forget failed", e, t);
    Be(t);
  }
}
async function ft(e) {
  return (await lt())[String(e)]?.sessionName ?? null;
}
async function replaceSessionTab(e, t) {
  try {
    await updateStorage("session", st, {
      merge: (n) => {
        const r = ct(n);
        const i = r[String(e)];
        if (i) {
          delete r[String(e)];
          r[String(t)] = {
            ...i,
            updatedAt: Date.now(),
          };
          return r;
        }
      },
      confirm: (n, r) => {
        const i = ct(n);
        return i[String(e)] === undefined && sameValue(i[String(t)], r[String(t)]);
      },
    });
  } catch (n) {
    console.warn("[storage] tab binding migrate failed", e, t, n);
    Be(n);
  }
}
async function mt(e) {
  try {
    await updateStorage("session", st, {
      merge: (t) => {
        const n = ct(t);
        let r = false;
        for (let [t, i] of Object.entries(n))
          if (i.sessionName === e) {
            delete n[t];
            r = true;
          }
        return r ? n : undefined;
      },
      confirm: (t) => !Object.values(ct(t)).some((t) => t.sessionName === e),
    });
  } catch (t) {
    console.warn("[storage] tab bindings forget-for-session failed", e, t);
  }
}
async function ht(e) {
  const t = await lt();
  return Object.entries(t)
    .filter(([, t]) => t.sessionName === e)
    .sort(([, e], [, t]) => t.updatedAt - e.updatedAt)
    .map(([e]) => Number(e));
}
async function activeSessionIds() {
  const [e, t] = await Promise.all([tt(), lt()]);
  const n = new Set();
  for (let t of Object.values(e)) n.add(t.sessionName);
  for (let e of Object.values(t)) n.add(e.sessionName);
  return n;
}
function _t(e) {
  return typeof e == "string" && e.startsWith(Ze);
}
function vt(e) {
  return `${Qe}${e}`;
}
function yt(e) {
  if (!e?.startsWith("agent:")) return null;
  const t = e.slice(6);
  return _t(t) ? t : null;
}
function bt(e) {
  return _t(e) ? e : `${Ze}${e}`;
}
function xt() {
  return `${Ze}${crypto.randomUUID()}`;
}
async function readTabBinding(e) {
  try {
    const t = await chrome.tabs.get(e);
    if (t.groupId == null || t.groupId === chrome.tabGroups.TAB_GROUP_ID_NONE) return null;
    const n = await chrome.tabGroups.get(t.groupId);
    const r = yt(n.title);
    if (r) {
      let e = false;
      try {
        e = await nt(n.id, r, n.title);
      } catch {
        e = false;
      }
      return {
        groupId: n.id,
        sessionName: r,
        bindingPersisted: e,
      };
    }
    const i = await ot(n.id);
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
async function Ct(e) {
  const t = await readTabBinding(e);
  if (t) {
    if (t.bindingPersisted) {
      removeTabBinding(e);
    }
    return {
      groupId: t.groupId,
      sessionName: t.sessionName,
    };
  }
  const n = await ft(e);
  return n
    ? {
        sessionName: n,
      }
    : null;
}
function wt(e, t) {
  const n = Xe.get(e);
  if (n) {
    if (t != null && n.groupId !== t) {
      const r = {
        ...n,
        groupId: t,
      };
      Xe.set(e, r);
      return r;
    }
    return n;
  }
  const r = {
    conversationId: e,
    sessionName: bt(e),
    groupId: t,
  };
  Xe.set(e, r);
  return r;
}
