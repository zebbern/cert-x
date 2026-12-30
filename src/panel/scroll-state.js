function restoreExpandedItems(e, t) {
  const n = new Set(t);
  for (let t of e.querySelectorAll("[data-wb-item]")) {
    const e = t.querySelector("details");
    if (!e || e.closest(".ki-chat-card")) continue;
    const r = t.getAttribute("data-wb-item");
    if (r) {
      e.open = n.has(r);
    }
  }
}
function expandedGroups(e) {
  const t = [];
  for (let n of e.querySelectorAll("[data-wb-group]")) {
    if (!n.open) continue;
    const e = n.getAttribute("data-wb-group");
    if (e) {
      t.push(e);
    }
  }
  return t;
}
function restoreExpandedGroups(e, t) {
  const n = new Set(t);
  for (let t of e.querySelectorAll("[data-wb-group]")) {
    const e = t.getAttribute("data-wb-group");
    if (e) {
      t.open = n.has(e);
    }
  }
}
function captureGroupScroll(e) {
  const t = [];
  for (let n of e.querySelectorAll("[data-wb-group]")) {
    if (!n.open) continue;
    const e = n.getAttribute("data-wb-group");
    const r = n.querySelector(".wb-tool-group-window");
    if (!e || !r) continue;
    if (r.scrollHeight - r.scrollTop - r.clientHeight < 48) {
      t.push({
        groupId: e,
        scroll: {
          pinnedToBottom: true,
        },
      });
      continue;
    }
    const i = MI(r);
    if (i) {
      t.push({
        groupId: e,
        scroll: {
          pinnedToBottom: false,
          ...i,
        },
      });
    }
  }
  return t;
}
function MI(e) {
  const t = e.getBoundingClientRect().top;
  for (let n of e.querySelectorAll("[data-wb-item]")) {
    const r = n.getBoundingClientRect();
    if (r.bottom > t + 1) {
      const i = n.getAttribute("data-wb-item");
      if (i)
        return {
          anchorItemId: i,
          offset: (t - r.top) / cssZoom(e),
        };
    }
  }
  return null;
}
function restoreGroupScroll(e, t) {
  for (let n of t) {
    const t = e.querySelector(`[data-wb-group="${SI(n.groupId)}"]`);
    if (!t?.open) continue;
    const r = t.querySelector(".wb-tool-group-window");
    if (!r || r.offsetParent === null) continue;
    if (n.scroll.pinnedToBottom) {
      r.scrollTop = r.scrollHeight;
      continue;
    }
    const i = r.querySelector(`[data-wb-item="${SI(n.scroll.anchorItemId)}"]`);
    if (!i || i.offsetParent === null) continue;
    const a = r.getBoundingClientRect().top;
    const o = i.getBoundingClientRect().top;
    r.scrollTop = r.scrollTop + (o - a) / cssZoom(r) + n.scroll.offset;
  }
}
