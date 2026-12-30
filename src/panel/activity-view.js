function rD(e, t, n, r) {
  const i = r?.autoOpen ?? true;
  const a = r?.forceClose ?? false;
  return e === null
    ? i && t
      ? "open"
      : "none"
    : !e && t
      ? i
        ? "open"
        : "none"
      : e && !t && (a || !n)
        ? "close"
        : "none";
}
function iD(e, t) {
  const n = React.useRef(null);
  const r = React.useRef(false);
  const i = React.useRef(null);
  React.useEffect(() => {
    const a = n.current;
    const o = i.current;
    i.current = e;
    if (!a) return;
    const s = rD(o, e, r.current, t);
    if (s === "open") {
      r.current = false;
      a.open = true;
    } else {
      if (s === "close") {
        a.open = false;
      }
    }
  }, [e]);
  return {
    detailsRef: n,
    onSummaryClick: () => {
      r.current = true;
    },
  };
}
function aD({ text: e, streaming: t, language: n }) {
  const r = n ?? currentLanguage();
  const i = (e, t) => translateMessage(r, e, t);
  const o = xC(e, t);
  const { detailsRef: s, onSummaryClick: c } = iD(t, {
    autoOpen: false,
    forceClose: true,
  });
  return jsxs("details", {
    ref: s,
    className: "wb-reasoning group",
    "data-wb-streaming": t || undefined,
    children: [
      jsxs("summary", {
        className: "wb-reasoning-head [&::-webkit-details-marker]:hidden",
        onClick: c,
        children: [
          jsx(Je, {
            className: "h-4 w-4",
            "aria-hidden": true,
          }),
          jsx("span", {
            className: mergeClasses(t && "wb-step-shimmer"),
            children: i(t ? "reasoning.streaming" : "reasoning.title"),
          }),
          jsx(Ne, {
            className: "wb-tool-group-chev h-4 w-4",
            "aria-hidden": true,
          }),
        ],
      }),
      jsx("div", {
        className: "wb-reasoning-body",
        children: jsx("div", {
          children:
            o.length > 0
              ? o
              : jsx("span", {
                  children: "…",
                }),
        }),
      }),
    ],
  });
}
function oD(e, t, n) {
  return n === "success"
    ? "done"
    : n === "error"
      ? e < t
        ? "done"
        : e === t
          ? "failed"
          : "pending"
      : e < t
        ? "done"
        : e === t
          ? "running"
          : "pending";
}
function sD({ item: e, language: t }) {
  const n = t ?? currentLanguage();
  const r = (e, t) => translateMessage(n, e, t);
  const { workflowName: i, steps: a, activeIndex: o, status: s, error: c } = e;
  const l =
    s === "success"
      ? r("replay.done", {
          name: i,
        })
      : s === "error"
        ? r("replay.incomplete")
        : r("replay.running", {
            name: i,
          });
  return jsxs("div", {
    className: "wb-replay-card",
    children: [
      jsxs("div", {
        className: `wb-replay-head${s === "error" ? " is-error" : ""}`,
        children: [
          jsx(s === "success" ? Ae : s === "error" ? ct : Ye, {
            className: s === "running" ? "animate-spin" : undefined,
            "aria-hidden": true,
          }),
          jsx("span", {
            className: "truncate",
            children: l,
          }),
        ],
      }),
      a.map((e, t) => {
        const n = oD(t, o, s);
        return jsxs(
          "div",
          {
            className: `wb-replay-step is-${n}`,
            children: [
              n === "done"
                ? jsx(Ae, {
                    "aria-hidden": true,
                  })
                : n === "running"
                  ? jsx(Ye, {
                      className: "animate-spin",
                      "aria-hidden": true,
                    })
                  : n === "failed"
                    ? jsx(ct, {
                        "aria-hidden": true,
                      })
                    : jsx(Re, {
                        "aria-hidden": true,
                      }),
              jsx("span", {
                className: "truncate",
                children: e.label,
              }),
            ],
          },
          e.id
        );
      }),
      s === "error" &&
        c &&
        jsx("div", {
          className: "wb-replay-error",
          children: c,
        }),
    ],
  });
}
var cD = 40;
var lD = 1e3 / 120;
var uD = 200;
function dD(e, t) {
  const n = t ?? e.scrollHeight;
  const r = Math.max(0, n - e.clientHeight);
  return Math.max(0, r - e.scrollTop);
}
function fD(e) {
  e.scrollTop = e.scrollHeight - e.clientHeight;
}
function attachAutoScroll(e, t = {}) {
  const n = t.threshold ?? cD;
  const r = t.schedule ?? ((e, t) => window.setTimeout(e, t));
  const i = t.cancelScheduled ?? ((e) => window.clearTimeout(e));
  const a = t.requestFrame ?? ((e) => window.requestAnimationFrame(e));
  const o = t.cancelFrame ?? ((e) => window.cancelAnimationFrame(e));
  const s = t.now ?? (() => performance.now());
  let c = false;
  let l = e.scrollHeight;
  let u = false;
  let d = null;
  let f = null;
  const p = (e) => {
    if (c !== e) {
      c = e;
      if (!u) {
        t.onLockChange?.(e);
      }
    }
  };
  const m = () => {
    if (d !== null) {
      i(d);
    }
    d = r(() => {
      d = null;
      if (u) {
        u = !1;
        return;
      }
      if (!f) {
        p(dD(e) > n);
      }
    }, lD);
  };
  const h = new ResizeObserver(() => {
    const t = l;
    const n = e.scrollHeight;
    if (n !== t) {
      if (n > t && !c && !f) {
        u = true;
        fD(e);
      }
      l = n;
    }
  });
  h.observe(e);
  for (let t of e.children) h.observe(t);
  e.addEventListener("scroll", m, {
    passive: true,
  });
  if (e.scrollHeight > e.clientHeight) {
    u = true;
    fD(e);
  }
  return {
    scrollToBottom() {
      u = true;
      fD(e);
      l = e.scrollHeight;
      p(false);
      t.onLockChange?.(false);
    },
    isLocked: () => c,
    holdAnchor(r, { refollow: i = false, ms: d = uD } = {}) {
      if (f) {
        o(f.frame);
      }
      f = {
        row: r,
        top: r.getBoundingClientRect().top,
        until: null,
        frame: 0,
        refollow: i && !c,
      };
      const p = () => {
        if (!f) return;
        const r = f.row.getBoundingClientRect().top - f.top;
        if (r !== 0) {
          e.scrollTop += r;
        }
        f.until ??= s() + d;
        if (s() < f.until) {
          f.frame = a(p);
          return;
        }
        const i = f.refollow;
        f = null;
        if (i) {
          ((u = !0), fD(e), (l = e.scrollHeight));
          return;
        }
        l = e.scrollHeight;
        const o = dD(e) > n;
        if (o !== c) {
          c = o;
          t.onLockChange?.(o);
        }
      };
      f.frame = a(p);
    },
    detach() {
      if (f) {
        o(f.frame);
      }
      f = null;
      if (d !== null) {
        i(d);
      }
      h.disconnect();
      e.removeEventListener("scroll", m);
    },
  };
}
function mD(e) {
  return e.status === "success"
    ? "completed"
    : e.status === "error"
      ? "failed"
      : e.subagent.phase === "queued"
        ? "queued"
        : "working";
}
function hD(e, t) {
  for (let n = e.subagent.items.length - 1; n >= 0; n--) {
    const r = e.subagent.items[n];
    if (r?.kind === "tool") {
      const e = er(r.name, r.args);
      return e ? `${tr(r.name, t)} ${e}` : tr(r.name, t);
    }
  }
  return "";
}
function gD(e) {
  const t = e.args?.description;
  return typeof t == "string" ? t : "";
}
var _D = {
  completed: "subagent.done",
  working: "subagent.running",
  failed: "subagent.unfinished",
  queued: "subagent.queued",
};
var vD = ["completed", "working", "failed", "queued"];
function yD({ items: e, language: t }) {
  const n = vO();
  const r = e.map(mD);
  const i = (e) => r.filter((t) => t === e).length;
  const o = e.length;
  const s = i("completed") + i("failed");
  const c = s < o;
  const l = c ? "running" : i("failed") > 0 ? "error" : "ok";
  const [u, d] = React.useState(true);
  const p = o === 1 ? gD(e[0]) : e.map(gD).filter(Boolean).join("、");
  const m = vD
    .map((e) => ({
      phase: e,
      n: i(e),
    }))
    .filter((e) => e.n > 0);
  return jsxs("div", {
    className: mergeClasses("wb-subtasks", u && "is-open", l === "error" && "is-err"),
    children: [
      jsxs("button", {
        type: "button",
        className: "wb-subtasks-head",
        "aria-expanded": u,
        onClick: () => d(!u),
        children: [
          jsx(Oe, {
            className: "wb-subtasks-ic h-4 w-4",
            "aria-hidden": true,
          }),
          jsx("span", {
            className: "wb-subtasks-title",
            children: translateMessage(t, "tool.agent"),
          }),
          p &&
            jsx("span", {
              className: "wb-subtasks-meta",
              children: "·",
            }),
          p &&
            jsx("span", {
              className: "wb-subtasks-sum",
              children: p,
            }),
          jsxs("span", {
            className: "wb-subtasks-rt",
            children: [
              l === "ok"
                ? jsx(Ae, {
                    className: "wb-subtasks-ok h-3.5 w-3.5",
                    "aria-hidden": true,
                  })
                : l === "error"
                  ? jsx(dt, {
                      className: "wb-subtasks-fail h-3.5 w-3.5",
                      "aria-hidden": true,
                    })
                  : jsx("i", {
                      className: "wb-subtask-dot is-working",
                      "aria-hidden": true,
                    }),
              o > 1 &&
                jsxs("span", {
                  className: "wb-subtasks-chip",
                  children: [s, " / ", o],
                }),
            ],
          }),
          u
            ? jsx(je, {
                className: "wb-subtasks-car h-4 w-4",
                "aria-hidden": true,
              })
            : jsx(Ne, {
                className: "wb-subtasks-car h-4 w-4",
                "aria-hidden": true,
              }),
        ],
      }),
      u &&
        jsxs("div", {
          className: "wb-subtasks-body",
          children: [
            o > 1 &&
              jsxs("div", {
                className: "wb-subtasks-overview",
                children: [
                  jsxs("div", {
                    className: "wb-subtasks-overview-line",
                    children: [
                      jsxs("span", {
                        className: "wb-subtasks-big",
                        children: [s, " / ", o],
                      }),
                      jsx("span", {
                        className: "wb-subtasks-lbl",
                        children: c
                          ? translateMessage(t, "subagent.inProgress", {
                              count: o - s,
                            })
                          : translateMessage(t, "subagent.settled", {
                              completed: i("completed"),
                              failed: i("failed"),
                            }),
                      }),
                    ],
                  }),
                  jsx("div", {
                    className: "wb-subtasks-seg",
                    "aria-hidden": true,
                    children: m.map((e) =>
                      jsx(
                        "span",
                        {
                          className: `is-${e.phase}`,
                          style: {
                            flex: e.n,
                          },
                        },
                        e.phase
                      )
                    ),
                  }),
                ],
              }),
            e.map((e, i) => {
              const a = r[i];
              const o = a === "working" ? hD(e, t) : "";
              const s = jsxs(Fragment, {
                children: [
                  jsx("i", {
                    className: `wb-subtask-dot is-${a}`,
                    "aria-hidden": true,
                  }),
                  jsx("span", {
                    className: "wb-subtask-name",
                    children: gD(e),
                  }),
                  jsx("span", {
                    className: "wb-subtask-act",
                    children: o,
                  }),
                  jsx("span", {
                    className: `wb-subtask-phase is-${a}`,
                    children: translateMessage(t, _D[a]),
                  }),
                  n !== null &&
                    jsx(Te, {
                      className: "wb-subtask-go h-4 w-4",
                      "aria-hidden": true,
                    }),
                ],
              });
              return n === null
                ? jsx(
                    "div",
                    {
                      className: "wb-subtask-row",
                      children: s,
                    },
                    e.toolCallId
                  )
                : jsx(
                    "button",
                    {
                      type: "button",
                      className: "wb-subtask-row",
                      onClick: () => n(e.toolCallId),
                      children: s,
                    },
                    e.toolCallId
                  );
            }),
          ],
        }),
    ],
  });
}
function ImageViewer({
  src: e,
  images: t,
  initialIndex: n = 0,
  title: r,
  alt: i,
  onClose: a,
  language: o,
}) {
  const s = o ?? currentLanguage();
  const c = (e, t) => translateMessage(s, e, t);
  const l = r ?? c("lb.title");
  const u = t && t.length > 0 ? t : e === undefined ? [] : [e];
  const [d, p] = React.useState(Math.min(n, Math.max(u.length - 1, 0)));
  const [h, g] = React.useState(null);
  const v = u[d];
  const y = React.useRef(null);
  const b = React.useRef(null);
  const x = React.useRef(a);
  x.current = a;
  const S = React.useRef(
    typeof document < "u" && document.activeElement instanceof HTMLElement ? document.activeElement : null
  );
  React.useLayoutEffect(() => (b.current?.focus(), () => S.current?.focus()), []);
  React.useEffect(() => {
    const e = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        x.current();
      } else if (e.key === "ArrowLeft" && u.length > 1) {
        e.stopPropagation();
        p((e) => (e - 1 + u.length) % u.length);
      } else if (e.key === "ArrowRight" && u.length > 1) {
        e.stopPropagation();
        p((e) => (e + 1) % u.length);
      } else if (e.key === "Tab") {
        const t = Array.from(
          y.current?.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])') ??
            []
        );
        if (t.length === 0) {
          e.preventDefault();
          return;
        }
        const n = t[0];
        const r = t[t.length - 1];
        if (e.shiftKey && document.activeElement === n) {
          e.preventDefault();
          r.focus();
        } else {
          if (!e.shiftKey && document.activeElement === r) {
            e.preventDefault();
            n.focus();
          }
        }
      }
    };
    document.addEventListener("keydown", e, true);
    return () => document.removeEventListener("keydown", e, true);
  }, [u.length]);
  return v === undefined
    ? null
    : jsxs("div", {
        ref: y,
        className: "wb-lightbox",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": c("lb.aria"),
        onClick: a,
        children: [
          jsxs("div", {
            className: "wb-lightbox-top",
            onClick: (e) => e.stopPropagation(),
            children: [
              jsxs("span", {
                className: "wb-lightbox-title",
                children: [
                  l,
                  u.length > 1 && ` · ${d + 1}/${u.length}`,
                  h !== null &&
                    jsx("span", {
                      className: "wb-lightbox-dims",
                      children: h,
                    }),
                ],
              }),
              jsxs("span", {
                className: "wb-lightbox-top-actions",
                children: [
                  jsx("a", {
                    className: "wb-lightbox-dl",
                    href: v,
                    download: `${l}-${d + 1}.png`,
                    children: c("lb.download"),
                  }),
                  jsxs("button", {
                    ref: b,
                    type: "button",
                    className: "wb-lightbox-x wb-sk-tip-anchor",
                    onClick: a,
                    "aria-label": c("lb.close"),
                    children: [
                      jsx(dt, {
                        className: "h-4 w-4",
                      }),
                      jsx("span", {
                        className: "wb-sk-tip is-down is-end",
                        role: "tooltip",
                        children: c("lb.close"),
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          u.length > 1 &&
            jsxs(Fragment, {
              children: [
                jsx("button", {
                  type: "button",
                  className: "wb-lightbox-nav wb-lightbox-prev",
                  "aria-label": c("lb.prev"),
                  onClick: (e) => {
                    e.stopPropagation();
                    p((e) => (e - 1 + u.length) % u.length);
                  },
                  children: jsx(Me, {
                    className: "h-4 w-4",
                  }),
                }),
                jsx("button", {
                  type: "button",
                  className: "wb-lightbox-nav wb-lightbox-next",
                  "aria-label": c("lb.next"),
                  onClick: (e) => {
                    e.stopPropagation();
                    p((e) => (e + 1) % u.length);
                  },
                  children: jsx(Ne, {
                    className: "h-4 w-4",
                  }),
                }),
              ],
            }),
          jsx("img", {
            className: "wb-lightbox-img",
            src: v,
            alt: i ?? c("lb.alt"),
            title: c("lb.closeHint"),
            onClick: (e) => {
              e.stopPropagation();
              a();
            },
            onLoad: (e) => {
              const t = e.currentTarget;
              g(`${t.naturalWidth}×${t.naturalHeight}`);
            },
          }),
          u.length > 1 &&
            jsx("div", {
              className: "wb-lightbox-dots",
              role: "group",
              "aria-label": c("lb.select"),
              onClick: (e) => e.stopPropagation(),
              children: u.map((e, t) =>
                jsx(
                  "button",
                  {
                    type: "button",
                    className: t === d ? "wb-lightbox-dot on" : "wb-lightbox-dot",
                    onClick: () => p(t),
                    "aria-label": c("lb.view", {
                      n: t + 1,
                    }),
                    "aria-current": t === d ? "true" : undefined,
                  },
                  t
                )
              ),
            }),
        ],
      });
}
function xD(e) {
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}
function SD(e) {
  const t = e.trim();
  if (t.length === 0 || !(t.startsWith("{") || t.startsWith("["))) return e;
  try {
    return JSON.stringify(JSON.parse(t), null, 2);
  } catch {
    return e;
  }
}
function CD({ args: e, output: t, images: n, isError: r, language: i }) {
  const o = i ?? currentLanguage();
  const s = (e, t) => translateMessage(o, e, t);
  const [c, l] = React.useState(null);
  return jsxs("div", {
    className: "wb-tool-body",
    children: [
      jsxs("div", {
        className: "wb-tool-card",
        children: [
          jsx("div", {
            className: "wb-kv-label",
            children: s("tc.params"),
          }),
          jsx("pre", {
            className: "wb-kv-block",
            children: xD(e),
          }),
        ],
      }),
      t !== undefined &&
        jsxs("div", {
          className: "wb-tool-card",
          children: [
            jsx("div", {
              className: "wb-kv-label",
              children: s(r ? "tc.error" : "tc.result"),
            }),
            jsx("pre", {
              className: mergeClasses("wb-kv-block", r && "wb-kv-error"),
              children: SD(t),
            }),
          ],
        }),
      n !== undefined &&
        n.length > 0 &&
        jsxs("div", {
          children: [
            jsx("div", {
              className: "wb-kv-label",
              children: s("tc.screenshot"),
            }),
            jsx("div", {
              className: "wb-tool-shots",
              children: n.map((e, t) =>
                jsx(
                  "button",
                  {
                    type: "button",
                    className: "wb-tool-shot-button",
                    title: s("tc.zoom"),
                    "aria-label": s("tc.viewN", {
                      n: t + 1,
                    }),
                    onClick: () => l(t),
                    children: jsx("img", {
                      src: e,
                      alt: s("tc.shotN", {
                        n: t + 1,
                      }),
                      className: "wb-tool-shot",
                    }),
                  },
                  t
                )
              ),
            }),
          ],
        }),
      c !== null &&
        n !== undefined &&
        jsx(ImageViewer, {
          images: n,
          initialIndex: c,
          title: s("tc.screenshot"),
          alt: s("tc.alt"),
          onClose: () => l(null),
        }),
    ],
  });
}
function wD({ name: e }) {
  const t = e.replace(/^browser_/, "");
  return t.includes("navigate") || t.includes("tab")
    ? jsx(Ge, {
        className: "h-4 w-4",
        "aria-hidden": true,
      })
    : t.includes("click") ||
        t.includes("mouse") ||
        t.includes("hover") ||
        t.includes("drag") ||
        t.includes("select")
      ? jsx(Ze, {
          className: "h-4 w-4",
          "aria-hidden": true,
        })
      : t.includes("key") || t.includes("fill") || t.includes("input")
        ? jsx(qe, {
            className: "h-4 w-4",
            "aria-hidden": true,
          })
        : t.includes("screenshot")
          ? jsx(ke, {
              className: "h-4 w-4",
              "aria-hidden": true,
            })
          : t.includes("find") || t.includes("network")
            ? jsx(rt, {
                className: "h-4 w-4",
                "aria-hidden": true,
              })
            : t.includes("snapshot") || t.includes("read")
              ? jsx(We, {
                  className: "h-4 w-4",
                  "aria-hidden": true,
                })
              : t.includes("upload")
                ? jsx(lt, {
                    className: "h-4 w-4",
                    "aria-hidden": true,
                  })
                : t.includes("wait")
                  ? jsx(Be, {
                      className: "h-4 w-4",
                      "aria-hidden": true,
                    })
                  : t.includes("dialog")
                    ? jsx(Xe, {
                        className: "h-4 w-4",
                        "aria-hidden": true,
                      })
                    : jsx(ot, {
                        className: "h-4 w-4",
                        "aria-hidden": true,
                      });
}
function TD({ name: e, args: t, status: n, output: r, images: i, isError: o, language: s }) {
  const c = s ?? currentLanguage();
  const l = er(e, t);
  return jsxs("details", {
    className: "wb-step",
    children: [
      jsxs("summary", {
        className: mergeClasses("wb-step-row [&::-webkit-details-marker]:hidden", o && "wb-step-error"),
        children: [
          jsx("span", {
            className: "wb-step-ico",
            "aria-hidden": true,
            children: o
              ? jsx(dt, {
                  className: "h-4 w-4",
                })
              : n === "running"
                ? jsx("span", {
                    className: "wb-step-spin",
                  })
                : jsx(wD, {
                    name: e,
                  }),
          }),
          jsxs("span", {
            className: mergeClasses("wb-step-text", n === "running" && "wb-step-shimmer"),
            children: [
              jsx("span", {
                className: "wb-step-name",
                children: tr(e, c),
              }),
              l.length > 0 &&
                jsx("span", {
                  className: "wb-step-args",
                  children: l,
                }),
            ],
          }),
          jsx(Ne, {
            className: "wb-tool-group-chev h-4 w-4",
            "aria-hidden": true,
          }),
        ],
      }),
      jsx(CD, {
        args: t,
        output: r,
        images: i,
        isError: o,
        language: c,
      }),
    ],
  });
}
function ED({
  id: e,
  items: t,
  active: n,
  onInnerScroll: r,
  onNoticeAction: i,
  language: a,
  closedBy: o,
  selectRow: s,
}) {
  const c = a ?? currentLanguage();
  const l = (e, t) => translateMessage(c, e, t);
  const u = rr(t, c, o);
  const { detailsRef: d, onSummaryClick: p } = iD(n || u.status === "running", {
    forceClose: true,
  });
  const h = React.useRef(null);
  const g = React.useRef(null);
  React.useEffect(() => {
    const e = h.current;
    if (!n || !e) return;
    const t = attachAutoScroll(e);
    g.current = t;
    return () => {
      g.current = null;
      t.detach();
    };
  }, [n]);
  const v = () => {
    r?.();
  };
  return jsxs("details", {
    ref: d,
    "data-wb-group": e,
    className: `wb-stream-row wb-tool-group group${s ? ` ${s.className}` : ""}`,
    onClickCapture: s?.onClickCapture,
    "data-wb-active": n ? "true" : undefined,
    children: [
      jsxs("summary", {
        className: "wb-tool-group-head [&::-webkit-details-marker]:hidden",
        onClick: p,
        children: [
          jsx("span", {
            className: "wb-tool-group-title",
            children: l("tg.steps"),
          }),
          jsx("span", {
            className: "wb-tool-group-trail",
            children: u.trail,
          }),
          u.errorCount > 0 &&
            jsxs("span", {
              className: "wb-tool-group-errors",
              children: [
                "✗ ",
                l("tg.failed", {
                  n: u.errorCount,
                }),
              ],
            }),
          jsx(Ne, {
            className: "wb-tool-group-chev h-4 w-4",
          }),
        ],
      }),
      jsx("div", {
        ref: h,
        className: "wb-tool-group-window",
        onScroll: v,
        children: Gn(t).map((e) =>
          e.type === "subtasks"
            ? jsx(
                "div",
                {
                  "data-wb-item": e.items[0]?.id,
                  className: "wb-tool-group-row",
                  children: jsx(yD, {
                    items: e.items,
                    language: c,
                  }),
                },
                e.id
              )
            : jsx(
                "div",
                {
                  "data-wb-item": e.item.id,
                  className: "wb-tool-group-row",
                  children: DD(e.item, i, c),
                },
                e.item.id
              )
        ),
      }),
    ],
  });
}
function DD(e, t, n) {
  switch (e.kind) {
    case "tool":
      return jsx(TD, {
        name: e.name,
        args: e.args,
        status: e.status,
        output: e.output,
        images: e.images,
        isError: e.isError,
        language: n,
      });
    case "reasoning":
      return jsx(aD, {
        text: e.text,
        streaming: e.streaming,
      });
    case "notice":
      return jsx(PanelNotice, {
        level: e.level,
        text: e.text,
        action: e.action,
        onAction: t && (action => t(action, e.id)),
      });
    default:
      return null;
  }
}
function referenceDomain(e) {
  if (e?.url)
    try {
      return new URL(e.url).hostname.replace(/^www\./, "");
    } catch {}
  return e?.title ?? "";
}
