function suggestedPrompts(e) {
  return [
    {
      label: translateMessage(e, "prompt.summarize"),
      hint: translateMessage(e, "prompt.tag.summarize"),
      prompt: translateMessage(e, "prompt.summarizeText"),
      icon: xt,
    },
    {
      label: translateMessage(e, "prompt.survey"),
      hint: translateMessage(e, "prompt.tag.survey"),
      prompt: translateMessage(e, "prompt.surveyText"),
      icon: jt,
      skill: paperSurvey,
    },
    {
      label: translateMessage(e, "prompt.form"),
      hint: translateMessage(e, "prompt.tag.form"),
      prompt: translateMessage(e, "prompt.formText"),
      icon: Mt,
    },
  ];
}
function ContextMeter({ usedPercent: e, tone: t, label: n, details: r, draftEstimate, usageDetails, spendDetails }) {
  const [open, setOpen] = React.useState(false);
  const tooltip = React.useRef(null);
  kiUseMenuPosition(tooltip);
  const o = 2 * Math.PI * 6;
  const s = e === null ? 0 : o * (1 - e / 100);
  const c = e !== null;
  return jsxs("span", {
    className: "wb-context-indicator wb-context-indicator--" + t,
    role: c ? "meter" : "img",
    tabIndex: 0,
    onMouseEnter: () => setOpen(true),
    onMouseLeave: event => { if (!event.currentTarget.matches(":focus")) setOpen(false); },
    onFocus: () => setOpen(true),
    onBlur: () => setOpen(false),
    onKeyDown: event => { if (event.key === "Escape") { setOpen(false); event.currentTarget.blur(); } },
    "aria-label": n,
    ...(c && {"aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": e, "aria-valuetext": draftEstimate || r}),
    children: [
      jsxs("svg", {
        className: "wb-context-ring",
        viewBox: "0 0 16 16",
        width: "16",
        height: "16",
        "aria-hidden": "true",
        children: [
          jsx("circle", {
            className: "wb-context-ring-track",
            cx: "8",
            cy: "8",
            r: 6,
          }),
          jsx("circle", {
            className: "wb-context-ring-value",
            cx: "8",
            cy: "8",
            r: 6,
            strokeDasharray: o,
            strokeDashoffset: s,
          }),
        ],
      }),
      open && jsxs("span", {
        role: "tooltip",
        ref: tooltip,
        className: "wb-status-tooltip wb-context-tooltip",
        children: [
          draftEstimate && jsx("span", {className:"ki-usage-projection",children:draftEstimate}),
          jsx("span", {className:draftEstimate ? "ki-usage-breakdown" : "ki-usage-context",children:r}),
          usageDetails && jsx("span", {className:"ki-usage-breakdown",children:usageDetails}),
          spendDetails && jsx("span", {className:"ki-usage-breakdown",children:spendDetails}),
        ],
      }),
    ],
  });
}
function SI(e) {
  const t = globalThis.CSS;
  return t?.escape ? t.escape(e) : e.replace(/["\\]/g, "\\$&");
}
function CI({ tab: e, className: t = "wb-tab-favicon" }) {
  const [n, r] = React.useState(false);
  return !e.favIconUrl || n
    ? jsx("span", {
        className: t,
        "aria-hidden": true,
        children: jsx(He, {}),
      })
    : jsx("span", {
        className: t,
        "aria-hidden": true,
        children: jsx("img", {
          src: e.favIconUrl,
          alt: "",
          onError: () => r(true),
        }),
      });
}
function ComposerHint({ text: e, tipText: t, portalTarget: n }) {
  const r = React.useRef(null);
  const [i, a] = React.useState(null);
  const o = () => {
    const e = r.current;
    if (!e || !n) return;
    const t = e.getBoundingClientRect();
    const i = n.getBoundingClientRect();
    const o = cssZoom(n);
    a({
      x: (t.right - i.left) / o,
      y: (t.bottom - i.top) / o + 6,
    });
  };
  React.useEffect(() => {
    if (t === undefined) return;
    const e = r.current?.closest(".wb-command-item");
    if (!e) return;
    const n = () => a(null);
    e.addEventListener("mouseenter", o);
    e.addEventListener("mouseleave", n);
    return () => {
      e.removeEventListener("mouseenter", o);
      e.removeEventListener("mouseleave", n);
    };
  });
  return jsxs(Fragment, {
    children: [
      jsx("span", {
        ref: r,
        className: "wb-command-description",
        onMouseEnter:
          t === undefined
            ? () => {
                const e = r.current;
                if (!(!e || e.scrollWidth <= e.clientWidth + 1)) {
                  o();
                }
              }
            : undefined,
        onMouseLeave: t === undefined ? () => a(null) : undefined,
        children: e,
      }),
      i &&
        n &&
        createPortal(
          jsx("span", {
            role: "tooltip",
            className: "wb-command-tip",
            style: {
              left: i.x,
              top: i.y,
            },
            children: t ?? e,
          }),
          n
        ),
    ],
  });
}
function captureScrollAnchor(e) {
  const t = e.getBoundingClientRect().top;
  const n = e.querySelectorAll(
    ":scope > .wb-stream > [data-wb-item], :scope > .wb-stream > [data-wb-group]"
  );
  for (let r of n) {
    const n = r.getBoundingClientRect();
    if (n.bottom > t + 1) {
      const i = r.getAttribute("data-wb-item") ?? r.getAttribute("data-wb-group");
      if (i)
        return {
          anchorItemId: i,
          offset: (t - n.top) / cssZoom(e),
        };
    }
  }
  return null;
}
function restoreScrollAnchor(e, t, n) {
  const r = SI(t);
  let i = e.querySelector(
    `:scope > .wb-stream > [data-wb-item="${r}"], :scope > .wb-stream > [data-wb-group="${r}"]`
  );
  if (!i) {
    const t = e.querySelector(`[data-wb-item="${r}"]`);
    i = t?.offsetParent === null ? t.closest("[data-wb-group]") : t;
  }
  if (!i) return false;
  const a = e.getBoundingClientRect().top;
  const o = i.getBoundingClientRect().top;
  e.scrollTop = e.scrollTop + (o - a) / cssZoom(e) + n;
  return true;
}
function expandedItems(e) {
  const t = [];
  for (let n of e.querySelectorAll("[data-wb-item]"))
    if (n.querySelector("details.wb-tool, details.wb-step")?.open) {
      const e = n.getAttribute("data-wb-item");
      if (e) {
        t.push(e);
      }
    }
  return t;
}
