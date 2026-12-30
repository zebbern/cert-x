function Qa(e) {
  return (e.kind === `assistant` || e.kind === `reasoning`) && e.streaming === !0;
}
function reduceTimeline(e, t, n = A()) {
  switch (t.type) {
    case `reset`:
      return [];
    case `hydrate`:
      return t.items;
    case `user_message`:
      return [
        ...e,
        {
          kind: `user`,
          id: t.id,
          text: t.text,
          attachments: t.attachments,
          mentionedTabs: t.mentionedTabs,
          origin: t.origin,
        },
      ];
    case `permission_requested`:
      return [
        ...e,
        {
          kind: `permission`,
          id: t.id,
          request: t.request,
        },
      ];
    case `permission_resolved`:
      return e.filter((e) => !(e.kind === `permission` && e.request.toolCallId === t.toolCallId));
    case `handoff_requested`:
      return [
        ...e,
        {
          kind: `handoff`,
          id: t.id,
          request: t.request,
        },
      ];
    case `handoff_resolved`:
      return e.filter((e) => !(e.kind === `handoff` && e.request.id === t.handoffId));
    case `notice`:
      return [
        ...e,
        {
          kind: `notice`,
          id: t.id,
          level: t.level,
          text: t.text,
          ...(t.action === void 0
            ? {}
            : {
                action: t.action,
              }),
          ...(t.variant === void 0
            ? {}
            : {
                variant: t.variant,
              }),
          ...(t.collapseWhenReady === void 0
            ? {}
            : {
                collapseWhenReady: t.collapseWhenReady,
              }),
          ...(t.failureClass === void 0
            ? {}
            : {
                failureClass: t.failureClass,
              }),
        },
      ];
    case `notice_resolved`:
      return e.filter((e) => !(e.kind === `notice` && e.id === t.noticeId));
    case `compaction`:
      return [
        ...e,
        {
          kind: `compaction`,
          id: t.id,
          summary: t.summary,
          tokensBefore: t.tokensBefore,
          tokensAfter: t.tokensAfter,
          compactedCount: t.compactedCount,
        },
      ];
    case `undo_turn`: {
      let n = e;
      for (let e = 0; e < t.count; e += 1) {
        let e = -1;
        for (let t = n.length - 1; t >= 0; --t) {
          let r = n[t];
          if (r?.kind === `compaction`) return n;
          if (r?.kind === `user`) {
            e = t;
            break;
          }
        }
        if (e === -1) return n;
        n = n.slice(0, e);
      }
      return n;
    }
    case `replay_start`:
      return [
        ...e,
        {
          kind: `replay`,
          id: t.id,
          workflowName: t.workflowName,
          steps: t.steps,
          activeIndex: 0,
          status: `running`,
        },
      ];
    case `replay_progress`:
      return e.map((e) =>
        e.kind === `replay` && e.id === t.id
          ? {
              ...e,
              activeIndex: t.index,
            }
          : e
      );
    case `replay_finish`:
      return e.map((e) =>
        e.kind === `replay` && e.id === t.id
          ? {
              ...e,
              status: t.status,
              error: t.error,
              activeIndex: t.status === `success` ? -1 : e.activeIndex,
            }
          : e
      );
    case "ki_card_ready":
      return e.map((row) =>
        row.kind === "tool" && row.status === "running" && row.toolCallId === t.toolCallId
          ? {
              ...row,
              kiCardReady: true,
            }
          : row
      );
    case `loop_event`:
      return eo(e, t.event, t.at, n);
    case `subagent_event`:
      return lo(e, t.parentToolCallId, t.event, t.at, n);
    default:
      return e;
  }
}
function eo(e, t, n, r = A()) {
  switch (t.type) {
    case `text.delta`: {
      let n = no(e, `assistant`);
      if (n >= 0) {
        let r = [...e],
          i = r[n];
        return (
          (r[n] = {
            ...i,
            text: i.text + t.delta,
            streaming: !0,
          }),
          r
        );
      }
      return [
        ...e,
        {
          kind: `assistant`,
          id: `a-${Date.now()}-${e.length}`,
          stepUuid: ``,
          text: t.delta,
          streaming: !0,
        },
      ];
    }
    case `thinking.delta`: {
      let n = no(e, `reasoning`);
      if (n >= 0) {
        let r = [...e],
          i = r[n];
        return (
          (r[n] = {
            ...i,
            text: i.text + t.delta,
            streaming: !0,
          }),
          r
        );
      }
      return [
        ...e,
        {
          kind: `reasoning`,
          id: `r-${Date.now()}-${e.length}`,
          stepUuid: ``,
          text: t.delta,
          streaming: !0,
        },
      ];
    }
    case `content.part`: {
      let n = t.part;
      if (n.type === `text`) {
        let r = no(e, `assistant`);
        if (r >= 0) {
          let i = [...e],
            a = i[r];
          return (
            (i[r] = {
              ...a,
              stepUuid: t.stepUuid,
              text: a.text.length > 0 ? a.text : n.text,
            }),
            i
          );
        }
        return [
          ...e,
          {
            kind: `assistant`,
            id: `a-${t.stepUuid}`,
            stepUuid: t.stepUuid,
            text: n.text,
            streaming: !0,
          },
        ];
      }
      if (n.type === `think`) {
        if (n.think.length === 0) return e;
        let r = no(e, `reasoning`);
        if (r >= 0) {
          let i = [...e],
            a = i[r];
          return (
            (i[r] = {
              ...a,
              stepUuid: t.stepUuid,
              text: a.text.length > 0 ? a.text : n.think,
            }),
            i
          );
        }
        return [
          ...e,
          {
            kind: `reasoning`,
            id: `r-${t.stepUuid}`,
            stepUuid: t.stepUuid,
            text: n.think,
            streaming: !0,
          },
        ];
      }
      return e;
    }
    case `tool.call`:
      return e.some((e) => e.kind === `tool` && e.toolCallId === t.toolCallId)
        ? e
        : [
            ...e,
            {
              kind: `tool`,
              id: `t-${t.toolCallId}`,
              toolCallId: t.toolCallId,
              kiResponseId: t.stepUuid,
              name: t.name,
              args: t.args,
              status: `running`,
              isError: !1,
              ...(n === void 0
                ? {}
                : {
                    startedAt: n,
                  }),
              ...(t.name === `agent`
                ? {
                    subagent: co(),
                  }
                : {}),
            },
          ];
    case `tool.result`: {
      let n = e.findIndex((e) => e.kind === `tool` && e.toolCallId === t.toolCallId);
      if (n < 0) return e;
      let r = [...e],
        i = r[n],
        a = t.result.isError === !0,
        { text: o, images: s } = to(t.result.output);
      return (
        (r[n] = {
          ...i,
          kiCardReady: false,
          ...(t.result.note === kiDialogNote
            ? {
                kiDialog: true,
              }
            : {}),
          status: a ? `error` : `success`,
          output: o,
          images: s,
          isError: a,
          endedAt: i.endedAt ?? Date.now(),
        }),
        r
      );
    }
    case `step.retrying`: {
      let t = new Set();
      for (let n = e.length - 1; n >= 0; --n) {
        let r = e[n];
        if (Qa(r)) {
          t.add(n);
          continue;
        }
        if (!(r.kind === `notice` || r.kind === `compaction`)) break;
      }
      return t.size === 0 ? e : e.filter((e, n) => !t.has(n));
    }
    case `step.end`: {
      let n = (e) => ({
          ...e,
          streaming: !1,
        }),
        r = e.map((e) =>
          (e.kind === `assistant` || e.kind === `reasoning`) && e.stepUuid === t.uuid ? n(e) : e
        );
      if (!r.some((e) => (e.kind === `assistant` || e.kind === `reasoning`) && e.stepUuid === t.uuid))
        for (let e = r.length - 1; e >= 0; e--) {
          let t = r[e];
          if (t !== void 0 && Qa(t)) {
            r[e] = n(t);
            break;
          }
        }
      return r;
    }
    case `turn.interrupted`: {
      let n = io(),
        i = t.interruptReason === `user_cancelled`;
      return [
        ...ao(e, r),
        {
          kind: `notice`,
          id: n,
          level: i ? `info` : `warn`,
          text: i
            ? k(r, `run.stopped`)
            : k(r, `run.interrupted`, {
                reason: ro(t.reason, r),
              }),
          ...(i
            ? {
                variant: `status`,
              }
            : {}),
        },
      ];
    }
    default:
      return e;
  }
}
function to(e) {
  if (typeof e == `string`)
    return {
      text: e,
    };
  if (Array.isArray(e)) {
    let t = [],
      n = [];
    for (let r of e) {
      if (!r || typeof r != `object`) continue;
      let e = r;
      e.type === `text` && typeof e.text == `string`
        ? t.push(e.text)
        : e.type === `image_url` && typeof e.imageUrl?.url == `string` && n.push(e.imageUrl.url);
    }
    return {
      text:
        t.length > 0
          ? t.join(`
`)
          : void 0,
      images: n.length > 0 ? n : void 0,
    };
  }
  if (e == null) return {};
  try {
    return {
      text: JSON.stringify(e),
    };
  } catch {
    return {
      text: String(e),
    };
  }
}
function no(e, t) {
  for (let n = e.length - 1; n >= 0; n--) {
    let r = e[n];
    if (r.kind === t && r.streaming) return n;
    if (
      (r.kind === t && !r.streaming) ||
      r.kind === `tool` ||
      r.kind === `user` ||
      r.kind === `permission` ||
      r.kind === `handoff`
    )
      return -1;
  }
  return -1;
}
function ro(e, t = A()) {
  switch (e) {
    case `aborted`:
      return k(t, `run.reasonAborted`);
    case `max_steps`:
      return k(t, `run.reasonStepLimit`);
    case `error`:
      return k(t, `run.reasonError`);
    default:
      return e;
  }
}
function io() {
  return `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}
function ao(e, t = A()) {
  let n = (e) => e.kind === `tool` && e.status === `running`;
  return e.some((e) => Qa(e) || n(e))
    ? e.map((e) =>
        Qa(e)
          ? {
              ...e,
              streaming: !1,
            }
          : e.kind === `tool` && e.status === `running`
            ? {
                ...e,
                status: `error`,
                isError: !0,
                output: k(t, `tool.interrupted`),
              }
            : e
      )
    : e;
}
function oo(e, t = A()) {
  return ao(e, t);
}
function so(e, t = A()) {
  let n = ao(e, t);
  return n === e
    ? e
    : [
        ...n,
        {
          kind: `notice`,
          id: io(),
          level: `warn`,
          text: k(t, `run.stale`),
          action: `retry`,
        },
      ];
}
function co() {
  return {
    phase: `queued`,
    steps: 0,
    items: [],
  };
}
function lo(e, t, n, r, i) {
  let a = e.findIndex((e) => e.kind === `tool` && e.toolCallId === t);
  if (a < 0) return e;
  let o = e[a];
  if (o.subagent === void 0) return e;
  let s = o.subagent,
    c =
      n.type === `subagent.started`
        ? {
            ...s,
            phase: `running`,
          }
        : {
            phase: `running`,
            steps: n.type === `step.begin` ? s.steps + 1 : s.steps,
            items: eo(s.items, n, r, i),
          },
    l = [...e];
  return (
    (l[a] = {
      ...o,
      subagent: c,
    }),
    l
  );
}
function uo() {
  return k(A(), `bg.prunedScreenshot`);
}
function fo() {
  return k(A(), `bg.prunedSnapshot`);
}
function po(e, t = 3, n = 1) {
  let r = new Set(),
    i = -t;
  if (
    (e.forEach((e) => {
      e.kind === `tool` && e.images && (i += e.images.length);
    }),
    i > 0)
  )
    for (let t = 0; t < e.length && i > 0; t++) {
      let n = e[t];
      n.kind === `tool` && n.images && n.images.length > 0 && (r.add(t), (i -= n.images.length));
    }
  let a = [];
  e.forEach((e, t) => {
    e.kind === `tool` && typeof e.output == `string` && e.output.length > 2e4 && a.push(t);
  });
  let o = new Set(a.slice(0, Math.max(0, a.length - n)));
  return r.size === 0 && o.size === 0
    ? e
    : e.map((e, t) => {
        if (e.kind !== `tool`) return e;
        let n = r.has(t),
          i = o.has(t);
        if (!n && !i) return e;
        let a = e.output;
        return (
          i ? (a = fo()) : n && (a = a ? `${a}\n${uo()}` : uo()),
          {
            ...e,
            ...(n
              ? {
                  images: void 0,
                }
              : {}),
            output: a,
          }
        );
      });
}
async function mo(e) {
  return typeof e.getKeys == `function` ? await e.getKeys() : Object.keys(await e.get(null));
}
async function ho() {
  return mo(chrome.storage.local);
}
var go = (e) => `conv:${e}`;
async function _o(e) {
  try {
    let t = go(e),
      n = (await chrome.storage.session.get(t))[t],
      r = Array.isArray(n) ? n : [],
      i = so(r);
    return (
      i !== r && vo(e, i),
      {
        items: i,
        repairedStaleRun: i !== r,
      }
    );
  } catch (t) {
    return (
      console.warn(`[storage] timeline load failed`, e, t),
      {
        items: [],
        repairedStaleRun: !1,
      }
    );
  }
}
async function vo(e, t, n = {}) {
  let r = po(t.filter((e) => e.kind !== `permission`).map(yo)),
    i;
  try {
    (await chrome.storage.session.set({
      [go(e)]: r,
    }),
      n.onSaveRecovered?.(e));
    return;
  } catch (t) {
    (console.warn(`[conversations] save failed`, e, t), (i = Ne(t) || (await xo())));
  }
  if (i) {
    try {
      await chrome.storage.session.set({
        [go(e)]: po(r, bo),
      });
      return;
    } catch (t) {
      console.warn(`[conversations] tighter-prune retry failed`, e, t);
    }
    n.onQuotaExceeded?.(e);
  }
}
function yo(e) {
  return e.kind !== `tool` || e.subagent === void 0 || e.subagent.items.length === 0
    ? e
    : {
        ...e,
        subagent: {
          ...e.subagent,
          items: [],
        },
      };
}
var bo = 2;
