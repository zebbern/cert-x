var ZM = "data-wb-item";
function QM(e) {
  return (
    (e.nodeType === Node.ELEMENT_NODE ? e : e.parentElement)?.closest(`[${ZM}]`)?.getAttribute(ZM) ?? null
  );
}
function $M(e, t, n) {
  const r = e.ownerDocument.createRange();
  r.setStart(e, 0);
  r.setEnd(t, n);
  return r.toString().length;
}
function eN(e, t) {
  const n = e.ownerDocument.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  let r = 0;
  let i = null;
  let a = n.nextNode();
  for (; a;) {
    const e = a.data.length;
    if (r + e >= t)
      return {
        node: a,
        offset: Math.max(0, t - r),
      };
    r += e;
    i = a;
    a = n.nextNode();
  }
  return i
    ? {
        node: i,
        offset: i.data.length,
      }
    : {
        node: e,
        offset: 0,
      };
}
function tN(e) {
  if (e.collapsed) return null;
  const t = QM(e.startContainer);
  const n = QM(e.endContainer);
  if (!t || !n) return null;
  const r = nN(e.startContainer, t);
  const i = nN(e.endContainer, n);
  return !r || !i
    ? null
    : {
        startItemId: t,
        startChar: $M(r, e.startContainer, e.startOffset),
        endItemId: n,
        endChar: $M(i, e.endContainer, e.endOffset),
      };
}
function nN(e, t) {
  return (e.nodeType === Node.ELEMENT_NODE ? e : e.parentElement)?.closest(`[${ZM}="${rN(t)}"]`) ?? null;
}
function rN(e) {
  const t = globalThis.CSS;
  return t?.escape ? t.escape(e) : e.replace(/["\\]/g, "\\$&");
}
function iN(e, t) {
  const n = e.querySelector(`[${ZM}="${rN(t.startItemId)}"]`);
  const r = e.querySelector(`[${ZM}="${rN(t.endItemId)}"]`);
  if (!n || !r) return null;
  const i = eN(n, t.startChar);
  const a = eN(r, t.endChar);
  const o = (n.ownerDocument ?? document).createRange();
  o.setStart(i.node, i.offset);
  o.setEnd(a.node, a.offset);
  return o;
}
function captureTextSelection() {
  try {
    const e = window.getSelection();
    return !e || e.rangeCount === 0 || e.isCollapsed ? null : tN(e.getRangeAt(0));
  } catch {
    return null;
  }
}
function restoreTextSelection(e, t) {
  try {
    const n = iN(e, t);
    if (!n) return;
    const r = window.getSelection();
    if (!r) return;
    r.removeAllRanges();
    r.addRange(n);
  } catch {}
}
