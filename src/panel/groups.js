var Uj = {
  twitter: "blue",
  xhs: "red",
  zhihu: "blue",
  worldquant: "purple",
};
var Wj = ["green", "yellow", "cyan", "orange", "pink", "grey"];
var Gj = new Map();
var Kj = new Map();
var qj = 0;
async function Jj(e) {
  const t = Gj.get(e);
  if (t != null)
    try {
      await chrome.tabGroups.get(t);
      Jk(t, e);
      return t;
    } catch {
      Gj.delete(e);
    }
  const n = await Xk(e);
  if (n != null)
    try {
      const t = await chrome.tabGroups.get(n);
      if (t.title) {
        Kj.set(e, t.title);
      }
      Gj.set(e, n);
      return n;
    } catch {
      await Yk(n);
    }
  const r = await chrome.tabGroups.query({
    title: aA(e),
  });
  const i = r[0]?.id;
  return i == null ? null : (Gj.set(e, i), Jk(i, e, r[0]?.title), i);
}
async function ensureTabGroup(e, t, n) {
  for (let r = 0; r < 3; r += 1) {
    try {
      const r = await $j(e, t, n);
      if ((await chrome.tabs.get(e)).groupId === r) return r;
    } catch {}
    await new Promise((e) => setTimeout(e, 60));
  }
  console.warn(`[tab-group] tab ${e} could not be grouped into session "${t}" after retries`);
  return null;
}
function Xj(e) {
  return e?.trim() || undefined;
}
async function Zj(e, t, n) {
  const r = Xj(n);
  if (!r) {
    await Jk(e, t);
    return;
  }
  Kj.set(t, r);
  await chrome.tabGroups.update(e, {
    title: r,
  });
  await Jk(e, t, r);
}
async function updateGroupTitle(e, t) {
  const n = Xj(t);
  if (!n) return false;
  Kj.set(e, n);
  const r = await Jj(e);
  if (r == null) return false;
  try {
    await chrome.tabGroups.update(r, {
      title: n,
    });
    await Jk(r, e, n);
    return true;
  } catch {
    return false;
  }
}
async function $j(e, t, n) {
  const r = await Jj(t);
  if (r != null) {
    await chrome.tabs.group({
      tabIds: e,
      groupId: r,
    });
    await Zj(r, t, n);
    return r;
  }
  const i = aA(t);
  const a = Xj(n);
  if (a) {
    Kj.set(t, a);
  }
  const o = a ?? Kj.get(t) ?? i;
  const s = await chrome.tabs.group({
    tabIds: e,
  });
  const c = Uj[t] ?? Wj[qj++ % Wj.length];
  await chrome.tabGroups.update(s, {
    title: o,
    color: c,
    collapsed: false,
  });
  Gj.set(t, s);
  await Jk(s, t, o);
  return s;
}
function isWebPage(e) {
  return e ? e.startsWith("https://") || e.startsWith("http://") : false;
}
function isBlankPage(e) {
  return e ? e === "about:blank" || /^(?:chrome|edge|brave):\/\/(?:newtab|new-tab-page)\/?$/.test(e) : true;
}
function isGroupablePage(e) {
  return e ? !e.startsWith("chrome-extension://") : false;
}
