function XD(e) {
  return e < 1024
    ? `${e} B`
    : e < 1024 * 1024
      ? `${Math.round(e / 1024)} KB`
      : `${(e / (1024 * 1024)).toFixed(2)} MB`;
}
function ZD(e) {
  const t = e?.match(/\.([A-Za-z0-9]{1,10})$/);
  return t ? t[1].toUpperCase() : null;
}
function QD() {
  return jsx("svg", {
    width: "44",
    height: "44",
    viewBox: "0 0 44 44",
    fill: "none",
    "aria-hidden": true,
    children: jsxs("g", {
      transform: "translate(2.2 0)",
      children: [
        jsx("path", {
          d: `M39.5998 8.79959L39.6 35.2C39.5998 40.0598 35.6598 43.9999 30.8 44H8.8C3.94002 44 0.00022 40.0599 0 35.2L0 8.8C0 3.93989 3.93989 0 8.8 0L30.786 0L39.5998 8.79959Z`,
          fill: "#fff",
        }),
        jsx("path", {
          d: `M0 35.2L0 8.8C0 3.93989 3.93989 0 8.8 0L30.786 0L39.6 8.8V35.2C39.5998 40.0598 35.6598 43.9999 30.8 44V42.9C34.9193 42.8999 38.2838 39.6645 38.4903 35.5964L38.5 35.2V9.35H34.086C31.9599 9.35 30.2363 7.62611 30.236 5.5V1.1L8.8 1.1C4.5474 1.1 1.1 4.54741 1.1 8.8L1.1 35.2C1.10022 39.4525 4.5476 42.9 8.8 42.9V44C3.94002 44 0.00022 40.0599 0 35.2ZM30.8 42.9V44H8.8V42.9H30.8ZM31.336 5.5C31.3363 7.0186 32.5674 8.25 34.086 8.25H37.4924L31.336 2.10332V5.5Z`,
          fill: "#B2B2B2",
        }),
        jsx("path", {
          d: `M22.479 27.3513C22.9174 27.3513 23.2731 27.7061 23.2733 28.1445C23.2733 28.583 22.9175 28.9387 22.479 28.9387H10.907C10.4685 28.9387 10.1128 28.583 10.1128 28.1445C10.113 27.7061 10.4686 27.3513 10.907 27.3513H22.479Z`,
          fill: "#666",
        }),
        jsx("path", {
          d: `M28.6937 21.2064C29.1322 21.2064 29.488 21.5621 29.488 22.0007C29.4878 22.4388 29.133 22.7935 28.6948 22.7938H10.907C10.4686 22.7938 10.113 22.439 10.1128 22.0007C10.1128 21.5621 10.4685 21.2064 10.907 21.2064H28.6937Z`,
          fill: "#666",
        }),
        jsx("path", {
          d: `M28.6937 15.0615C29.1322 15.0615 29.488 15.4172 29.488 15.8558C29.488 16.2943 29.1322 16.65 28.6937 16.65H10.907C10.4685 16.65 10.1128 16.2943 10.1128 15.8558C10.1128 15.4172 10.4685 15.0615 10.907 15.0615H28.6937Z`,
          fill: "#666",
        }),
      ],
    }),
  });
}
function $D() {
  return jsxs("svg", {
    width: "14",
    height: "14",
    viewBox: "0 0 14 14",
    fill: "none",
    "aria-hidden": true,
    children: [
      jsx("rect", {
        width: "14",
        height: "14",
        rx: "7",
        fill: "black",
        fillOpacity: "0.25",
      }),
      jsx("path", {
        clipRule: "evenodd",
        d: `M4.77574 4.77574C5.01005 4.54142 5.38995 4.54142 5.62426 4.77574L7 6.15147L8.37574 4.77574C8.61005 4.54142 8.98995 4.54142 9.22426 4.77574C9.45858 5.01005 9.45858 5.38995 9.22426 5.62426L7.84853 7L9.22426 8.37574C9.45858 8.61005 9.45858 8.98995 9.22426 9.22426C8.98995 9.45858 8.61005 9.45858 8.37574 9.22426L7 7.84853L5.62426 9.22426C5.38995 9.45858 5.01005 9.45858 4.77574 9.22426C4.54142 8.98995 4.54142 8.61005 4.77574 8.37574L6.15147 7L4.77574 5.62426C4.54142 5.38995 4.54142 5.01005 4.77574 4.77574Z`,
        fill: "#fff",
        fillRule: "evenodd",
      }),
    ],
  });
}
function AttachmentFile({
  kiReview,
  fileName: e,
  fileSize: t,
  parsing: n = false,
  parsingText: r,
  onRemove: i,
  removeLabel: a,
}) {
  const o = ZD(e);
  const s = t === undefined ? null : XD(t);
  return jsxs("span", {
    className: n ? "wb-file-card is-parsing" : "wb-file-card",
    children: [
      jsx("span", {
        className: "wb-file-card-icon",
        children: jsx(QD, {}),
      }),
      jsxs("span", {
        className: "wb-file-card-text",
        children: [
          jsxs("span", {
            className: "wb-file-card-name wb-sk-tip-anchor",
            children: [
              jsx("span", {
                className: "wb-file-card-name-text",
                children: e,
              }),
              e &&
                jsx("span", {
                  className: "wb-sk-tip",
                  role: "tooltip",
                  children: e,
                }),
            ],
          }),
          n
            ? jsxs("span", {
                className: "wb-file-card-progress",
                children: [
                  jsx(Ye, {
                    className: "wb-att-spin",
                    "aria-hidden": true,
                  }),
                  r,
                ],
              })
            : kiReview ||
              ((o || s) &&
                jsxs("span", {
                  className: "wb-file-card-meta",
                  children: [
                    o &&
                      jsx("span", {
                        children: o,
                      }),
                    s &&
                      jsx("span", {
                        children: s,
                      }),
                  ],
                })),
        ],
      }),
      i &&
        a &&
        jsxs("button", {
          type: "button",
          className: "wb-att-card-x wb-sk-tip-anchor",
          onClick: i,
          "aria-label": a,
          children: [
            jsx($D, {}),
            jsx("span", {
              className: "wb-sk-tip",
              role: "tooltip",
              children: a,
            }),
          ],
        }),
    ],
  });
}
var tO = 280;
function nO(e, t) {
  const n = e
    .split(
      `
`
    )
    .reduce((e, t) => e + Math.max(1, Math.ceil(t.length / 18)), 0);
  return Math.min(8, n) * 20 + 16 + (t ? 22 : 0);
}
function TextPreview({
  text: e,
  sourceLabel: t,
  favIconUrl: n,
  pinned: r = false,
  onTogglePin: i,
  pinLabel: a,
  tipTarget: o,
  onRemove: s,
  removeLabel: c,
}) {
  const [l, u] = React.useState(false);
  const d = React.useRef(null);
  const [f, p] = React.useState(null);
  const m = () => {
    const n = d.current;
    if (!n) return;
    const r = o ?? n.closest(".wb-stage");
    if (!(r instanceof HTMLElement)) return;
    const i = n.getBoundingClientRect();
    const a = r.getBoundingClientRect();
    const s = cssZoom(r);
    const c = Math.max(8, a.width / s - tO - 8);
    const l = (i.top - a.top) / s - 8;
    const u = (a.bottom - i.bottom) / s - 8;
    const f = l < nO(e, !!t) && u > l;
    p({
      x: Math.min(Math.max(8, (i.left - a.left) / s), c),
      y: f ? (i.bottom - a.top) / s + 8 : (i.top - a.top) / s - 8,
      host: r,
      below: f,
    });
  };
  const h = () => p(null);
  const g = jsxs(Fragment, {
    children: [
      jsx("span", {
        className: "wb-sel-chip-icon",
        "aria-hidden": true,
        children:
          n && !l
            ? jsx("img", {
                src: n,
                alt: "",
                onError: () => u(true),
              })
            : jsx(et, {}),
      }),
      jsxs("span", {
        className: "wb-sel-chip-text",
        children: ["“", e, "”"],
      }),
    ],
  });
  return jsxs("span", {
    ref: d,
    className: r ? "wb-sel-chip is-pinned" : "wb-sel-chip",
    onMouseEnter: m,
    onMouseLeave: h,
    children: [
      i
        ? jsx("button", {
            type: "button",
            className: "wb-sel-chip-body",
            "aria-pressed": r,
            "aria-label": a,
            onClick: i,
            children: g,
          })
        : jsx("span", {
            className: "wb-sel-chip-body",
            children: g,
          }),
      s &&
        c &&
        jsxs("button", {
          type: "button",
          className: "wb-att-card-x wb-sk-tip-anchor",
          onClick: s,
          "aria-label": c,
          children: [
            jsx($D, {}),
            jsx("span", {
              className: "wb-sk-tip",
              role: "tooltip",
              children: c,
            }),
          ],
        }),
      f &&
        createPortal(
          jsxs("span", {
            role: "tooltip",
            className: f.below ? "wb-sel-chip-tip wb-sel-chip-tip--below" : "wb-sel-chip-tip",
            style: {
              left: f.x,
              top: f.y,
            },
            children: [
              jsx("span", {
                className: "wb-sel-chip-tip-text",
                children: e,
              }),
              t &&
                jsx("span", {
                  className: "wb-sel-chip-tip-source",
                  children: t,
                }),
            ],
          }),
          f.host
        ),
    ],
  });
}
function AttachmentImage({
  imageUrl: e,
  fileName: t,
  parsing: n = false,
  onPreview: r,
  previewLabel: i,
  onRemove: a,
  removeLabel: o,
}) {
  return jsxs("span", {
    className: n ? "wb-pic-card is-parsing" : "wb-pic-card",
    children: [
      jsxs("button", {
        type: "button",
        className: "wb-pic-card-preview",
        onClick: r,
        disabled: n,
        "aria-label": i,
        children: [
          jsx("img", {
            className: "wb-pic-card-img",
            src: e,
            alt: t ?? "",
          }),
          n &&
            jsx("span", {
              className: "wb-pic-card-scrim",
              "aria-hidden": true,
              children: jsx(Ye, {
                className: "wb-pic-card-spin",
                "aria-hidden": true,
              }),
            }),
        ],
      }),
      a &&
        o &&
        jsxs("button", {
          type: "button",
          className: "wb-att-card-x wb-sk-tip-anchor",
          onClick: a,
          "aria-label": o,
          children: [
            jsx($D, {}),
            jsx("span", {
              className: "wb-sk-tip",
              role: "tooltip",
              children: o,
            }),
          ],
        }),
    ],
  });
}
function aO({ tab: e }) {
  const [t, n] = React.useState(false);
  return jsxs("span", {
    className: "wb-msg-tab-chip",
    title: kiReferenceLabel(e),
    children: [
      e.favIconUrl && !t
        ? jsx("img", {
            src: e.favIconUrl,
            alt: "",
            onError: () => n(true),
          })
        : jsx(He, {
            "aria-hidden": true,
          }),
      jsx("span", {
        className: "wb-msg-tab-chip-label",
        children: kiArticleUrl(e.url)
          ? jsx("a", {
              className: "ki-tab-anchor",
              href: e.url,
              target: "_blank",
              rel: "noopener noreferrer",
              onClick: (event) => kiReadingBookmark(event.currentTarget),
              children: e.title,
            })
          : e.title,
      }),
    ],
  });
}
function oO(e, t) {
  if (t.length === 0 || !e.includes("￼")) return e;
  const n = [];
  let r = "";
  let i = 0;
  let a = 0;
  const o = () => {
    r &&= (n.push(r), "");
  };
  for (let s of e)
    if (s === "￼") {
      o();
      const e = t[i];
      i += 1;
      if (e) {
        n.push(
          jsx(
            aO,
            {
              tab: e,
            },
            a++
          )
        );
      }
    } else r += s;
  o();
  return n;
}
function sO({
  text: e,
  attachments: t,
  mentionedTabs: n,
  onRetry: r,
  retryLabel: i,
  retryDisabled: a = false,
  slashCandidates: o,
  language: s,
}) {
  const c = s ?? currentLanguage();
  const l = (e, t) => translateMessage(c, e, t);
  const u = t ?? [];
  const d = u.filter((e) => e.kind === "image" && e.imageUrl).map((e) => e.imageUrl);
  const [p, h] = React.useState(null);
  const g = o ? matchSlashCandidate(e, o) : null;
  return jsxs("div", {
    className: "wb-msg wb-msg-user",
    children: [
      e.length > 0 &&
        jsx("div", {
          className: "wb-user-bubble",
          children: g
            ? jsxs(Fragment, {
                children: [
                  jsx("span", {
                    className: "wb-user-chip",
                    children: `/${g.name}`,
                  }),
                  g.rest ? ` ${g.rest}` : "",
                ],
              })
            : oO(e, n ?? []),
        }),
      u.length > 0 &&
        jsx("div", {
          className: "wb-att-list",
          children: u.map((e) =>
            e.kind === "image" && e.imageUrl
              ? jsx(
                  "button",
                  {
                    type: "button",
                    className: "wb-att-thumb-button",
                    "aria-label": l("composer.preview", {
                      file: e.fileName ?? l("composer.previewImage"),
                    }),
                    onClick: () => h(Math.max(d.indexOf(e.imageUrl ?? ""), 0)),
                    children: jsx("img", {
                      className: "wb-att-thumb",
                      src: e.imageUrl,
                      alt: e.fileName ?? l("user.imageAlt"),
                    }),
                  },
                  e.id
                )
              : e.kind === "selection"
                ? jsx(
                    "span",
                    {
                      className: "wb-att-quote-row",
                      children: jsx(kiReferenceViews().QuotedSource, {
                        item: e,
                        lang: c,
                      }),
                    },
                    e.id
                  )
                : jsx(
                    AttachmentFile,
                    {
                      fileName: e.fileName ?? l("attach.fileFallback"),
                      fileSize: e.fileSize,
                    },
                    e.id
                  )
          ),
        }),
      ((r && i) || (e.trim() && !kiWideId)) &&
        jsxs("div", {
          className: "wb-user-actions",
          children: [
            jsx(KiSavePrompt, {
              text: e,
              lang: c,
            }),
            r &&
              i &&
              jsxs("button", {
                type: "button",
                className: "wb-user-resend wb-sk-tip-anchor",
                onClick: r,
                disabled: a,
                "aria-label": i,
                children: [
                  jsx(tt, {
                    "aria-hidden": true,
                  }),
                  jsx("span", {
                    className: "wb-sk-tip is-end",
                    role: "tooltip",
                    children: i,
                  }),
                ],
              }),
          ],
        }),
      p !== null &&
        jsx(ImageViewer, {
          images: d,
          initialIndex: p,
          onClose: () => h(null),
        }),
    ],
  });
}
function cO(e, t) {
  if (!t) return null;
  for (let t = e.length - 1; t >= 0; --t) {
    const n = e[t];
    if (n?.kind === "user") break;
    if (
      n !== undefined &&
      (n.kind === "tool" ||
        n.kind === "permission" ||
        n.kind === "handoff" ||
        ((n.kind === "assistant" || n.kind === "reasoning") && n.text.trim().length > 0))
    )
      return "working";
  }
  return "requesting";
}
function MessageAttachments({ items: e, running: t, language: n, kiSession: kiS }) {
  const r = cO(e, t);
  if (r === null) return null;
  const i = n ?? currentLanguage();
  let s = 0;
  let a = null;
  let o = null;
  for (let t = e.length - 1; t >= 0; --t) {
    const n = e[t];
    if (n?.kind === "user") break;
    if (n?.kind === "tool") {
      s++;
      o ||= n.name;
      if (n.status === "running") {
        a ||= n.name;
      }
    }
  }
  const l = a
    ? tr(a, i)
    : r === "requesting"
      ? translateMessage(i, "working.requesting")
      : o
        ? tr(o, i)
        : translateMessage(i, "working.requesting");
  return jsx(KiLivebar, {
    label: l,
    steps: s,
    lang: i,
    items: e,
    session: kiS,
  });
}
