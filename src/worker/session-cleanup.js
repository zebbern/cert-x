var JA = [`conv:`, `q:`, `vs:`, `runmark:`],
  YA = `att:`,
  XA = `sweep_marks`;
function ZA(e) {
  if (!e || typeof e != `object` || Array.isArray(e)) return {};
  let t = {};
  for (let [n, r] of Object.entries(e)) n && typeof r == `number` && Number.isFinite(r) && (t[n] = r);
  return t;
}
function QA(e) {
  for (let t of JA) if (e.startsWith(t)) return e.slice(t.length) || null;
  if (e.startsWith(YA)) {
    let t = e.slice(4),
      n = t.indexOf(`:`);
    return n > 0 ? t.slice(0, n) : null;
  }
  return null;
}
async function $A(e) {
  try {
    let [t, n] = await Promise.all([activeSessionIds(), mo(chrome.storage.session)]),
      r = new Map();
    for (let e of n) {
      let t = QA(e);
      if (!t) continue;
      let n = r.get(t);
      n ? n.push(e) : r.set(t, [e]);
    }
    let i = new Set();
    for (let n of r.keys()) !t.has(n) && !e.has(n) && i.add(n);
    let a = Date.now(),
      o = [];
    if (
      (await updateStorage(`local`, XA, {
        merge: (n) => {
          let s = ZA(n),
            c = !1;
          for (let n of Object.keys(s)) (!r.has(n) || t.has(n) || e.has(n)) && (delete s[n], (c = !0));
          o = [];
          for (let e of i) {
            let t = s[e];
            t === void 0 ? ((s[e] = a), (c = !0)) : a - t >= 18e5 && (o.push(e), delete s[e], (c = !0));
          }
          return c ? s : void 0;
        },
      }),
      o.length === 0)
    )
      return {
        sessions: [],
        keys: 0,
      };
    let s = [];
    for (let e of o) s.push(...(r.get(e) ?? []));
    return (
      s.length > 0 && (await chrome.storage.session.remove(s)),
      {
        sessions: o,
        keys: s.length,
      }
    );
  } catch (e) {
    return (
      console.warn(`[storage] session orphan sweep failed`, e),
      {
        sessions: [],
        keys: 0,
      }
    );
  }
}
