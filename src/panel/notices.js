function iT({ item: e, language: t }) {
  const n = t ?? currentLanguage();
  const r = (e, t) => translateMessage(n, e, t);
  const [i, a] = React.useState(false);
  return jsxs("div", {
    className: "wb-compaction",
    children: [
      jsx("div", {
        className: "wb-compaction-rule",
        children: jsxs("span", {
          className: "wb-compaction-label",
          children: [
            r(e.automatic ? "bg.compactedAuto" : "bg.compactedManual", {
              before: e.tokensBefore,
              after: e.tokensAfter,
            }),
            " · ",
            jsx("button", {
              type: "button",
              className: "wb-btn wb-btn--secondary wb-btn--26",
              onClick: () => a((e) => !e),
              children: r(i ? "compact.hideSummary" : "compact.showSummary"),
            }),
          ],
        }),
      }),
      i &&
        jsx("div", {
          className: "wb-compaction-summary",
          children: e.summary,
        }),
    ],
  });
}
function aT(e) {
  if (!e.at(-1)?.collapseWhenReady) return null;
  let t = -1;
  for (let n = e.length - 1; n >= 0; --n)
    if (e[n]?.kind === "user") {
      t = n;
      break;
    }
  if (t < 0) return null;
  for (let n = e.length - 1; n > t; --n) {
    const r = e[n];
    if (
      r?.kind === "notice" &&
      (r.action === "retryConfigured" || r.action === "relogin" || r.action === "signin") &&
      r.collapseWhenReady === true
    ) {
      const n = e[t];
      return n?.kind === "user"
        ? {
            userId: n.id,
            noticeId: r.id,
          }
        : null;
    }
  }
  return null;
}
function oT(e) {
  return e.filter(
    (e) =>
      !(
        e.kind === "notice" &&
        (e.action === "retryConfigured" || e.action === "relogin" || e.action === "signin") &&
        e.collapseWhenReady === true
      )
  );
}
function sT(e, t) {
  const n = new Set();
  let r = null;
  for (let t of e)
    if (t.kind === "assistant") {
      r = t.id;
    } else {
      if (t.kind === "user") {
        if (r) {
          n.add(r);
        }
        r = null;
      }
    }
  if (!t && r) {
    n.add(r);
  }
  return n;
}
