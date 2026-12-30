async function hP(e) {
  let t = Tt(e);
  if (t?.primaryTabId != null)
    try {
      return (await chrome.tabs.get(t.primaryTabId)) ?? null;
    } catch {}
  return null;
}
var gP = new Map(),
  _P = new Map();
function vP(e, t) {
  let n = e.get(t);
  return (n || ((n = new Set()), e.set(t, n)), n);
}
function yP(e, t) {
  (vP(gP, e).add(t), _P.get(e)?.delete(t));
}
function bP(e, t) {
  (gP.get(e)?.delete(t), vP(_P, e).add(t));
}
function xP(e, t) {
  (gP.get(e)?.delete(t), _P.get(e)?.delete(t));
}
function SP(e, t) {
  return gP.get(e)?.has(t) === !0;
}
