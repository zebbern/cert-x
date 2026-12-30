function uO({
  chat: kiChat,
  items: e,
  running: t,
  onResolvePermission: n,
  onResolveHandoff: r,
  onNoticeAction: i,
  onGroupScroll: a,
  configuredRetryMode: o = "notice",
  retryLabel: s = "Retry",
  slashCandidates: c,
  language: l,
  turnSelect: d,
  onStartTurnSelect: f,
}) {
  const p = l ?? currentLanguage();
  const h = o === "ready" && !t ? aT(e) : null;
  const g = o === "notice" ? e : oT(e);
  const kiSelections = e.flatMap((row) =>
    row.kind === "user" ? (row.attachments || []).filter((file) => file.kind === "selection") : []
  );
  const kiTimeline = kiReadingTimeline(e);
  const visibleItems = g === e ? kiTimeline : kiReadingTimeline(g);
  const _ = nr(visibleItems.map(item => {
    if (kiTruncationNotice(item)) {
      const active = !t && item.id === e.at(-1)?.id;
      return {...item,text:translateMessage(p,"run.truncatedLength"),action:active ? item.action : undefined};
    }
    if (item.kind === "notice" && item.action && (t || item.id !== e.at(-1)?.id)) {
      if (item.action === "continueReply")
        return {...item, action:undefined, level:"info", variant:"status", text:translateMessage(p,"notice.partial")};
      if (["editTurn","retry","retryConfigured"].includes(item.action)) return {...item,action:undefined};
    }
    return kiCardRow(item);
  }));
  const v = t ? mO(_) : null;
  const y = sT(e, t === true);
  const b = fO(e);
  const x = pO(e);
  const kiCutOff = kiCutOffReplies(e);
  const S = new Set(
    d
      ? exportMessages(e, t === true)
          .filter((e) => e.complete)
          .map((e) => e.id)
      : []
  );
  const C = (e, t) => {
    if (!d) return;
    const n = b.get(e);
    const r = n !== undefined && S.has(n);
    const i = ["wb-turn-row"];
    if (!t || !r) {
      i.push("is-dim");
    }
    if (r && d.selected.has(n)) {
      i.push("is-picked");
    }
    if (r) {
      i.push("is-selectable");
    }
    return {
      className: i.join(" "),
      onClickCapture: (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (r) {
          d.onToggle(n);
        }
      },
    };
  };
  return jsxs("div", {
    className: d ? "wb-stream is-turn-select" : "wb-stream",
    children: [
      _.map((e) =>
        e.type === "group"
          ? jsx(
              ED,
              {
                id: e.id,
                items: e.items,
                active: e.id === v,
                onInnerScroll: a,
                onNoticeAction: i,
                language: p,
                closedBy: e.closedBy,
                selectRow: C(e.items[0]?.id ?? "", false),
              },
              e.id
            )
          : jsx(
              dO,
              {
                item: e.item,
                select: C(e.item.id, e.item.kind === "user" || e.item.kind === "assistant"),
                checked: d && e.item.kind === "user" && S.has(e.item.id) ? d.selected.has(e.item.id) : null,
                language: p,
                children:
                  e.item.kind === "browser-dialog"
                    ? jsx(KiDialogHistory, {
                        item: e.item,
                        lang: p,
                      })
                    : e.item.kind === "chat-card"
                      ? jsx(
                          KiChatCard,
                          {
                            item: e.item,
                            chat: kiChat,
                            lang: p,
                            selections: kiSelections,
                            timeline: kiTimeline,
                          },
                          kiChat + ":" + e.item.id
                        )
                      : hO(
                          e.item,
                          y.has(e.item.id),
                          n,
                          r,
                          i,
                          h,
                          s,
                          t === true,
                          c,
                          p,
                          d ? undefined : f,
                          b.get(e.item.id),
                          x,
                          kiCutOff.has(e.item.id)
                        ),
              },
              e.item.id
            )
      ),
    ],
  });
}
function dO({ item: e, select: t, checked: n, language: r, children: i }) {
  return jsxs("div", {
    "data-wb-item": e.id,
    className: t ? `wb-stream-row ${t.className}` : "wb-stream-row",
    onClickCapture: t?.onClickCapture,
    children: [
      n !== null &&
        jsx("button", {
          type: "button",
          role: "checkbox",
          "aria-checked": n,
          "aria-label": translateMessage(r, "turnSelect.turnAria"),
          className: n ? "wb-turn-check is-on" : "wb-turn-check",
          children:
            n &&
            jsx(Ae, {
              "aria-hidden": true,
            }),
        }),
      ["assistant", "user", "chat-card"].includes(e.kind)
        ? jsx(KiReplyBoundary, {
            item: e,
            lang: r,
            children: i,
          })
        : i,
    ],
  });
}
function fO(e) {
  const t = new Map();
  let n;
  for (let r of e) {
    if (r.kind === "user") {
      n = r.id;
    }
    if (n !== undefined) {
      t.set(r.id, n);
    }
  }
  return t;
}
function pO(e) {
  const t = new Map();
  for (let n of e)
    if (!(n.kind !== "tool" || n.subagent === undefined))
      for (let e of n.subagent.items)
        if (e.kind === "tool") {
          t.set(e.toolCallId, n);
        }
  return t;
}
function mO(e) {
  const t = e[e.length - 1];
  return t?.type === "group" ? t.id : null;
}
function hO(e, t, n, r, i, a, o, s, c, l, d, f, p, cutOff) {
  switch (e.kind) {
    case "user":
      return jsx(sO, {
        text: e.text,
        attachments: e.attachments,
        mentionedTabs: e.mentionedTabs,
        onRetry: e.id === a?.userId && i ? () => i("retryConfigured", a.noticeId) : undefined,
        retryLabel: o,
        retryDisabled: s,
        slashCandidates: c,
        language: l,
      });
    case "assistant":
      return jsx(Ww, {
        receipt: e.replyUsage,
        text: e.text,
        streaming: e.streaming,
        showCopy: t,
        language: l,
        turnId: f,
        onStartTurnSelect: d,
        cutOff,
      });
    case "reasoning":
      return jsx(aD, {
        text: e.text,
        streaming: e.streaming,
      });
    case "tool":
      return jsx(TD, {
        name: e.name,
        args: e.args,
        status: e.status,
        output: e.output,
        images: e.images,
        isError: e.isError,
        language: l,
      });
    case "permission":
      return jsx(vT, {
        request: e.request,
        onDecision: (t) =>
          n ? n(e.request.toolCallId, t) : permissionRequests.resolve(e.request.toolCallId, t),
        language: l,
        origin: gO(p?.get(e.request.toolCallId), l),
      });
    case "handoff":
      return jsx(yT, {
        request: e.request,
        onDecision: (t) => (r ? r(e.request.id, t) : handoffRequests.resolve(e.request.id, t)),
        language: l,
        origin: gO(p?.get(e.request.id), l),
      });
    case "notice":
      return jsx(PanelNotice, {
        level: e.level,
        text: e.text,
        action: e.action,
        variant: e.variant,
        onAction: i && (action => i(action, e.id)),
        language: l,
      });
    case "replay":
      return jsx(sD, {
        item: e,
        language: l,
      });
    case "compaction":
      return jsx(iT, {
        item: e,
        language: l,
      });
  }
}
function gO(e, t) {
  if (e !== undefined)
    return jsx(bO, {
      subtask: e,
      language: t ?? currentLanguage(),
    });
}
var ThreadContext = React.createContext(null);
function vO() {
  return React.useContext(ThreadContext);
}
function yO(e, t, n) {
  return e === "success"
    ? translateMessage(n, "subagent.done")
    : e === "error"
      ? translateMessage(n, "subagent.unfinished")
      : t.phase === "queued"
        ? translateMessage(n, "subagent.queued")
        : t.steps > 0
          ? translateMessage(n, "subagent.runningStep", {
              count: t.steps,
            })
          : translateMessage(n, "subagent.running");
}
function bO({ subtask: e, language: t }) {
  const n = vO();
  const r = e.args ?? {};
  const i = `${translateMessage(t, "tool.agent")} · ${typeof r.description == "string" ? r.description : ""}`;
  return n === null
    ? jsx("div", {
        className: "wb-subtask-origin",
        children: i,
      })
    : jsxs("button", {
        type: "button",
        className: "wb-subtask-origin",
        onClick: () => n(e.toolCallId),
        children: [
          jsx("span", {
            className: "wb-subtask-origin-label",
            children: i,
          }),
          jsx(Ne, {
            className: "h-3.5 w-3.5",
            "aria-hidden": true,
          }),
        ],
      });
}
function xO(e, t) {
  const n = new Set(t.flatMap((e) => (e.kind === "tool" ? [e.toolCallId] : [])));
  return e.filter(
    (e) =>
      (e.kind === "permission" && n.has(e.request.toolCallId)) ||
      (e.kind === "handoff" && n.has(e.request.id))
  );
}
function ChildConversation({
  item: e,
  parentItems: t,
  language: n,
  onClose: r,
  onResolvePermission: i,
  onResolveHandoff: a,
}) {
  const o = (e) => translateMessage(n, e);
  const s = e.args ?? {};
  const c = typeof s.description == "string" ? s.description : "";
  const l = typeof s.prompt == "string" ? s.prompt : "";
  const u = e.status === "running";
  const { items: d } = e.subagent;
  const p = [...d, ...xO(t, d)];
  const m = React.useRef(null);
  const h = React.useRef(true);
  React.useLayoutEffect(() => {
    const e = m.current;
    if (e && h.current) {
      e.scrollTop = e.scrollHeight;
    }
  });
  return jsxs("section", {
    className: "wb-settings-page wb-subagent-page",
    "aria-label": c,
    children: [
      jsxs("div", {
        className: "wb-settings-head wb-subagent-head",
        children: [
          jsx("button", {
            type: "button",
            className: "wb-icon-button wb-settings-back",
            onClick: r,
            "aria-label": o("subagent.back"),
            children: jsx(mt, {
              className: "h-5 w-5",
              "aria-hidden": true,
            }),
          }),
          jsxs("div", {
            className: "wb-subagent-titles",
            children: [
              jsxs("div", {
                className: "wb-settings-title wb-subagent-title",
                children: [translateMessage(n, "tool.agent"), " · ", c],
              }),
              jsx("div", {
                className: "wb-settings-sub",
                children: yO(e.status, e.subagent, n),
              }),
            ],
          }),
        ],
      }),
      jsxs("div", {
        ref: m,
        className: "wb-subagent-body",
        onScroll: (e) => {
          const t = e.currentTarget;
          h.current = t.scrollHeight - t.scrollTop - t.clientHeight < 24;
        },
        children: [
          l.length > 0 &&
            jsx(CO, {
              text: l,
              language: n,
            }),
          u &&
            jsx(wO, {
              items: d,
              language: n,
            }),
          p.length > 0
            ? jsx(uO, {
                items: p,
                running: u,
                language: n,
                ...(i === undefined
                  ? {}
                  : {
                      onResolvePermission: i,
                    }),
                ...(a === undefined
                  ? {}
                  : {
                      onResolveHandoff: a,
                    }),
              })
            : u
              ? e.subagent.phase === "queued" &&
                jsx("div", {
                  className: "wb-subagent-note",
                  children: o("subagent.waiting"),
                })
              : jsxs(Fragment, {
                  children: [
                    jsx("div", {
                      className: "wb-subagent-note",
                      children: o("subagent.liveOnly"),
                    }),
                    e.output !== undefined &&
                      !e.isError &&
                      jsxs("div", {
                        className: "wb-subagent-result",
                        children: [
                          jsx("div", {
                            className: "wb-kv-label",
                            children: o("subagent.result"),
                          }),
                          jsx(Ww, {
                            text: e.output,
                            streaming: false,
                            showCopy: false,
                            language: n,
                          }),
                        ],
                      }),
                  ],
                }),
        ],
      }),
    ],
  });
}
function CO({ text: e, language: t }) {
  const [n, r] = React.useState(false);
  const [i, a] = React.useState(false);
  const o = React.useRef(null);
  React.useLayoutEffect(() => {
    const e = o.current;
    if (e && !n) {
      a(e.scrollHeight > e.clientHeight + 1);
    }
  }, [e, n]);
  return jsx("div", {
    className: "wb-msg wb-msg-user wb-subagent-brief",
    children: jsxs("div", {
      className: "wb-user-bubble",
      children: [
        jsx("div", {
          ref: o,
          className: n ? "wb-subagent-brief-text" : "wb-subagent-brief-text is-clamped",
          children: e,
        }),
        (i || n) &&
          jsxs("button", {
            type: "button",
            className: "wb-subagent-brief-toggle",
            onClick: () => r(!n),
            children: [
              translateMessage(t, n ? "subagent.briefLess" : "subagent.briefMore"),
              n
                ? jsx(Pe, {
                    className: "h-3.5 w-3.5",
                    "aria-hidden": true,
                  })
                : jsx(je, {
                    className: "h-3.5 w-3.5",
                    "aria-hidden": true,
                  }),
            ],
          }),
      ],
    }),
  });
}
function wO({ items: e, language: t }) {
  const n = e.find((e) => e.kind === "tool" && e.status === "running");
  const [r, i] = React.useState(() => Date.now());
  const a = n !== undefined;
  React.useEffect(() => {
    if (!a) return;
    const e = setInterval(() => i(Date.now()), 1e3);
    return () => clearInterval(e);
  }, [a]);
  if (n === void 0) return null;
  const o = er(n.name, n.args);
  return jsx("div", {
    className: "wb-subagent-running",
    children: translateMessage(t, "subagent.runningTool", {
      tool: o ? `${tr(n.name, t)} ${o}` : tr(n.name, t),
      seconds: n.startedAt === undefined ? 0 : Math.max(0, Math.round((r - n.startedAt) / 1e3)),
    }),
  });
}
function ConfirmDialog({
  portalTarget: e,
  title: t,
  description: n,
  cancelLabel: r,
  confirmLabel: i,
  onCancel: a,
  onConfirm: o,
  danger: s = false,
}) {
  const c = React.useId();
  const l = React.useId();
  const u = React.useRef(null);
  const d = React.useRef(null);
  React.useEffect(() => {
    const e = document.activeElement;
    d.current?.focus();
    return () => {
      if (e instanceof HTMLElement) {
        e.focus();
      }
    };
  }, []);
  React.useEffect(() => {
    const e = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        a();
        return;
      }
      if (e.key !== "Tab") return;
      const t = u.current?.querySelectorAll("button");
      if (!t || t.length === 0) return;
      const n = t[0];
      const r = t[t.length - 1];
      const i = document.activeElement;
      if (u.current?.contains(i)) {
        if (e.shiftKey && i === n) {
          e.preventDefault();
          r.focus();
        } else {
          if (!e.shiftKey && i === r) {
            e.preventDefault();
            n.focus();
          }
        }
      } else {
        e.preventDefault();
        n.focus();
      }
    };
    window.addEventListener("keydown", e, true);
    return () => window.removeEventListener("keydown", e, true);
  }, [a]);
  return e
    ? createPortal(
        jsx("div", {
          className: "wb-dialog-backdrop",
          onClick: (e) => {
            if (e.target === e.currentTarget) {
              a();
            }
          },
          children: jsxs("div", {
            ref: u,
            role: "alertdialog",
            "aria-modal": "true",
            "aria-labelledby": c,
            "aria-describedby": l,
            className: "wb-dialog",
            children: [
              jsx("div", {
                id: c,
                className: "wb-dialog-title",
                children: t,
              }),
              jsx("div", {
                id: l,
                className: "wb-dialog-desc",
                children: n,
              }),
              jsxs("div", {
                className: "wb-dialog-actions",
                children: [
                  jsx("button", {
                    ref: d,
                    type: "button",
                    className: "wb-btn wb-btn--secondary",
                    onClick: a,
                    children: r,
                  }),
                  jsx("button", {
                    type: "button",
                    className: s ? "wb-btn wb-btn--primary is-danger" : "wb-btn wb-btn--primary",
                    onClick: o,
                    children: i,
                  }),
                ],
              }),
            ],
          }),
        }),
        e
      )
    : null;
}
