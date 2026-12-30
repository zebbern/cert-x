var IN = 229;
function startsWithSlash(e) {
  return e.startsWith("/") || e.startsWith("、");
}
function normalizeSlash(e) {
  return `/${e.slice(1)}`;
}
function isComposing(e) {
  return e.isComposing === true || e.keyCode === IN || e.which === IN;
}
function shouldSendOnEnter(e) {
  return e.key !== "Enter" || e.shiftKey ? false : !isComposing(e);
}
function navigateDraft(e, t, n, r) {
  const i = r !== null && t === n[r.index];
  if (e === "ArrowUp") {
    if (i) {
      if (r.index === 0)
        return {
          state: r,
          value: t,
        };
      const e = r.index - 1;
      return {
        state: {
          index: e,
          draft: r.draft,
        },
        value: n[e] ?? t,
      };
    }
    if (t.trim() === "" && n.length > 0) {
      const e = n.length - 1;
      return {
        state: {
          index: e,
          draft: t,
        },
        value: n[e] ?? t,
      };
    }
    return null;
  }
  if (!i) return null;
  if (r.index >= n.length - 1)
    return {
      state: null,
      value: r.draft,
    };
  const a = r.index + 1;
  return {
    state: {
      index: a,
      draft: r.draft,
    },
    value: n[a] ?? t,
  };
}
function commandNavigation(e, t, n) {
  if (n <= 0 || isComposing(e)) return null;
  switch (e.key) {
    case "ArrowDown":
      return {
        type: "move",
        index: (t + 1) % n,
      };
    case "ArrowUp":
      return {
        type: "move",
        index: (t - 1 + n) % n,
      };
    case "Tab":
      return {
        type: "apply",
      };
    case "Enter":
      return e.shiftKey
        ? null
        : {
            type: "activate",
          };
    case "Escape":
      return {
        type: "close",
      };
    default:
      return null;
  }
}
function matchWorkflow(e, t) {
  if (!startsWithSlash(e)) return null;
  const n = normalizeSlash(e);
  let r = null;
  for (let e of t) {
    const t = [e.command ? `/${e.command}` : "", `/${e.name}`];
    for (let i of t) {
      if (i.length <= 1 || n.length < i.length || n.slice(0, i.length).toLowerCase() !== i.toLowerCase())
        continue;
      const t = n.slice(i.length);
      if (!(t.length > 0 && !/^\s/.test(t))) {
        if (!r || i.length > r.triggerLen) {
          r = {
            rec: e,
            triggerLen: i.length,
          };
        }
      }
    }
  }
  return r
    ? {
        rec: r.rec,
        adjustment: n.slice(r.triggerLen).trim(),
      }
    : null;
}
function WN(e) {
  return e
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
}
var GN = (e) => `rec:${e}:`;
var KN = (e, t) => `${GN(e)}shot:${t}`;
var qN = new Map();
var JN = new Set();
