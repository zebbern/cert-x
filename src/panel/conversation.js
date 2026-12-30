var rM = new Map();
function iM(e) {
  rM.delete(e);
}
function aM(e) {
  rM.delete(e);
}
var oM = new Set();
var sM = new Map();
var cM = new Set();
var lM = null;
chrome.tabs.onRemoved.addListener((e) => {
  oM.delete(e);
  sM.delete(e);
  cM.delete(e);
  aM(e);
  if (lM === e) {
    lM = null;
  }
});
chrome.debugger.onDetach.addListener((e) => {
  if (e.tabId) {
    oM.delete(e.tabId);
    cM.delete(e.tabId);
    iM(e.tabId);
  }
});
function rememberActiveTab(e) {
  lM = e;
}
function dM(e) {
  return (e.kind === "assistant" || e.kind === "reasoning") && e.streaming === true;
}
function reduceTimeline(e, t, n = currentLanguage()) {
  switch (t.type) {
    case "reset":
      return [];
    case "hydrate":
      return t.items;
    case "user_message":
      return [
        ...e,
        {
          kind: "user",
          id: t.id,
          text: t.text,
          attachments: t.attachments,
          mentionedTabs: t.mentionedTabs,
          origin: t.origin,
        },
      ];
    case "permission_requested":
      return [
        ...e,
        {
          kind: "permission",
          id: t.id,
          request: t.request,
        },
      ];
    case "permission_resolved":
      return e.filter((e) => !(e.kind === "permission" && e.request.toolCallId === t.toolCallId));
    case "handoff_requested":
      return [
        ...e,
        {
          kind: "handoff",
          id: t.id,
          request: t.request,
        },
      ];
    case "handoff_resolved":
      return e.filter((e) => !(e.kind === "handoff" && e.request.id === t.handoffId));
    case "notice":
      return [
        ...e,
        {
          kind: "notice",
          id: t.id,
          level: t.level,
          text: t.text,
          ...(t.action === undefined
            ? {}
            : {
                action: t.action,
              }),
          ...(t.variant === undefined
            ? {}
            : {
                variant: t.variant,
              }),
          ...(t.collapseWhenReady === undefined
            ? {}
            : {
                collapseWhenReady: t.collapseWhenReady,
              }),
          ...(t.failureClass === undefined
            ? {}
            : {
                failureClass: t.failureClass,
              }),
        },
      ];
    case "notice_resolved":
      return e.filter((e) => !(e.kind === "notice" && e.id === t.noticeId));
    case "compaction":
      return [
        ...e,
        {
          kind: "compaction",
          id: t.id,
          summary: t.summary,
          tokensBefore: t.tokensBefore,
          tokensAfter: t.tokensAfter,
          compactedCount: t.compactedCount,
        },
      ];
    case "undo_turn": {
      let n = e;
      for (let e = 0; e < t.count; e += 1) {
        let e = -1;
        for (let t = n.length - 1; t >= 0; --t) {
          const r = n[t];
          if (r?.kind === "compaction") return n;
          if (r?.kind === "user") {
            e = t;
            break;
          }
        }
        if (e === -1) return n;
        n = n.slice(0, e);
      }
      return n;
    }
    case "replay_start":
      return [
        ...e,
        {
          kind: "replay",
          id: t.id,
          workflowName: t.workflowName,
          steps: t.steps,
          activeIndex: 0,
          status: "running",
        },
      ];
    case "replay_progress":
      return e.map((e) =>
        e.kind === "replay" && e.id === t.id
          ? {
              ...e,
              activeIndex: t.index,
            }
          : e
      );
    case "replay_finish":
      return e.map((e) =>
        e.kind === "replay" && e.id === t.id
          ? {
              ...e,
              status: t.status,
              error: t.error,
              activeIndex: t.status === "success" ? -1 : e.activeIndex,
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
    case "loop_event":
      return pM(e, t.event, t.at, n);
    case "subagent_event":
      return xM(e, t.parentToolCallId, t.event, t.at, n);
    default:
      return e;
  }
}
function pM(e, t, n, r = currentLanguage()) {
  switch (t.type) {
    case "text.delta": {
      const n = hM(e, "assistant");
      if (n >= 0) {
        const r = [...e];
        const i = r[n];
        r[n] = {
          ...i,
          text: i.text + t.delta,
          streaming: true,
        };
        return r;
      }
      return [
        ...e,
        {
          kind: "assistant",
          id: `a-${Date.now()}-${e.length}`,
          stepUuid: "",
          text: t.delta,
          streaming: true,
        },
      ];
    }
    case "thinking.delta": {
      const n = hM(e, "reasoning");
      if (n >= 0) {
        const r = [...e];
        const i = r[n];
        r[n] = {
          ...i,
          text: i.text + t.delta,
          streaming: true,
        };
        return r;
      }
      return [
        ...e,
        {
          kind: "reasoning",
          id: `r-${Date.now()}-${e.length}`,
          stepUuid: "",
          text: t.delta,
          streaming: true,
        },
      ];
    }
    case "content.part": {
      const n = t.part;
      if (n.type === "text") {
        const r = hM(e, "assistant");
        if (r >= 0) {
          const i = [...e];
          const a = i[r];
          i[r] = {
            ...a,
            stepUuid: t.stepUuid,
            text: a.text.length > 0 ? a.text : n.text,
          };
          return i;
        }
        return [
          ...e,
          {
            kind: "assistant",
            id: `a-${t.stepUuid}`,
            stepUuid: t.stepUuid,
            text: n.text,
            streaming: true,
          },
        ];
      }
      if (n.type === "think") {
        if (n.think.length === 0) return e;
        const r = hM(e, "reasoning");
        if (r >= 0) {
          const i = [...e];
          const a = i[r];
          i[r] = {
            ...a,
            stepUuid: t.stepUuid,
            text: a.text.length > 0 ? a.text : n.think,
          };
          return i;
        }
        return [
          ...e,
          {
            kind: "reasoning",
            id: `r-${t.stepUuid}`,
            stepUuid: t.stepUuid,
            text: n.think,
            streaming: true,
          },
        ];
      }
      return e;
    }
    case "tool.call":
      return e.some((e) => e.kind === "tool" && e.toolCallId === t.toolCallId)
        ? e
        : [
            ...e,
            {
              kind: "tool",
              id: `t-${t.toolCallId}`,
              toolCallId: t.toolCallId,
              kiResponseId: t.stepUuid,
              name: t.name,
              args: t.args,
              status: "running",
              isError: false,
              ...(n === undefined
                ? {}
                : {
                    startedAt: n,
                  }),
              ...(t.name === "agent"
                ? {
                    subagent: bM(),
                  }
                : {}),
            },
          ];
    case "tool.result": {
      const n = e.findIndex((e) => e.kind === "tool" && e.toolCallId === t.toolCallId);
      if (n < 0) return e;
      const r = [...e];
      const i = r[n];
      const a = t.result.isError === true;
      const { text: o, images: s } = mM(t.result.output);
      r[n] = {
        ...i,
        kiCardReady: false,
        ...(t.result.note === kiDialogNote
          ? {
              kiDialog: true,
            }
          : {}),
        status: a ? "error" : "success",
        output: o,
        images: s,
        isError: a,
        endedAt: i.endedAt ?? Date.now(),
      };
      return r;
    }
    case "step.retrying": {
      const t = new Set();
      for (let n = e.length - 1; n >= 0; --n) {
        const r = e[n];
        if (dM(r)) {
          t.add(n);
          continue;
        }
        if (!(r.kind === "notice" || r.kind === "compaction")) break;
      }
      return t.size === 0 ? e : e.filter((e, n) => !t.has(n));
    }
    case "step.end": {
      const n = (e) => ({
        ...e,
        streaming: false,
      });
      const r = e.map((e) =>
        (e.kind === "assistant" || e.kind === "reasoning") && e.stepUuid === t.uuid ? n(e) : e
      );
      if (!r.some((e) => (e.kind === "assistant" || e.kind === "reasoning") && e.stepUuid === t.uuid))
        for (let e = r.length - 1; e >= 0; e--) {
          const t = r[e];
          if (t !== undefined && dM(t)) {
            r[e] = n(t);
            break;
          }
        }
      return r;
    }
    case "turn.interrupted": {
      const n = _M();
      const i = t.interruptReason === "user_cancelled";
      return [
        ...vM(e, r),
        {
          kind: "notice",
          id: n,
          level: i ? "info" : "warn",
          text: i
            ? translateMessage(r, "run.stopped")
            : translateMessage(r, "run.interrupted", {
                reason: gM(t.reason, r),
              }),
          ...(i
            ? {
                variant: "status",
              }
            : {}),
        },
      ];
    }
    default:
      return e;
  }
}
function mM(e) {
  if (typeof e == "string")
    return {
      text: e,
    };
  if (Array.isArray(e)) {
    const t = [];
    const n = [];
    for (let r of e) {
      if (!r || typeof r != "object") continue;
      const e = r;
      if (e.type === "text" && typeof e.text == "string") {
        t.push(e.text);
      } else {
        if (e.type === "image_url" && typeof e.imageUrl?.url == "string") {
          n.push(e.imageUrl.url);
        }
      }
    }
    return {
      text:
        t.length > 0
          ? t.join(`
`)
          : undefined,
      images: n.length > 0 ? n : undefined,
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
function hM(e, t) {
  for (let n = e.length - 1; n >= 0; n--) {
    const r = e[n];
    if (r.kind === t && r.streaming) return n;
    if (
      (r.kind === t && !r.streaming) ||
      r.kind === "tool" ||
      r.kind === "user" ||
      r.kind === "permission" ||
      r.kind === "handoff"
    )
      return -1;
  }
  return -1;
}
function gM(e, t = currentLanguage()) {
  switch (e) {
    case "aborted":
      return translateMessage(t, "run.reasonAborted");
    case "max_steps":
      return translateMessage(t, "run.reasonStepLimit");
    case "error":
      return translateMessage(t, "run.reasonError");
    default:
      return e;
  }
}
function _M() {
  return `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}
function vM(e, t = currentLanguage()) {
  const n = (e) => e.kind === "tool" && e.status === "running";
  return e.some((e) => dM(e) || n(e))
    ? e.map((e) =>
        dM(e)
          ? {
              ...e,
              streaming: false,
            }
          : e.kind === "tool" && e.status === "running"
            ? {
                ...e,
                status: "error",
                isError: true,
                output: translateMessage(t, "tool.interrupted"),
              }
            : e
      )
    : e;
}
function yM(e, t = currentLanguage()) {
  const n = vM(e, t);
  return n === e
    ? e
    : [
        ...n,
        {
          kind: "notice",
          id: _M(),
          level: "warn",
          text: translateMessage(t, "run.stale"),
          action: "retry",
        },
      ];
}
function bM() {
  return {
    phase: "queued",
    steps: 0,
    items: [],
  };
}
function xM(e, t, n, r, i) {
  const a = e.findIndex((e) => e.kind === "tool" && e.toolCallId === t);
  if (a < 0) return e;
  const o = e[a];
  if (o.subagent === undefined) return e;
  const s = o.subagent;
  const c =
    n.type === "subagent.started"
      ? {
          ...s,
          phase: "running",
        }
      : {
          phase: "running",
          steps: n.type === "step.begin" ? s.steps + 1 : s.steps,
          items: pM(s.items, n, r, i),
        };
  const l = [...e];
  l[a] = {
    ...o,
    subagent: c,
  };
  return l;
}
function SM() {
  return translateMessage(currentLanguage(), "bg.prunedScreenshot");
}
function CM() {
  return translateMessage(currentLanguage(), "bg.prunedSnapshot");
}
function wM(e, t = 3, n = 1) {
  const r = new Set();
  let i = -t;
  e.forEach((e) => {
    if (e.kind === "tool" && e.images) {
      i += e.images.length;
    }
  });
  if (i > 0)
    for (let t = 0; t < e.length && i > 0; t++) {
      const n = e[t];
      n.kind === `tool` && n.images && n.images.length > 0 && (r.add(t), (i -= n.images.length));
    }
  const a = [];
  e.forEach((e, t) => {
    if (e.kind === "tool" && typeof e.output == "string" && e.output.length > 2e4) {
      a.push(t);
    }
  });
  const o = new Set(a.slice(0, Math.max(0, a.length - n)));
  return r.size === 0 && o.size === 0
    ? e
    : e.map((e, t) => {
        if (e.kind !== "tool") return e;
        const n = r.has(t);
        const i = o.has(t);
        if (!n && !i) return e;
        let a = e.output;
        if (i) {
          a = CM();
        } else {
          if (n) {
            a = a ? `${a}\n${SM()}` : SM();
          }
        }
        return {
          ...e,
          ...(n
            ? {
                images: undefined,
              }
            : {}),
          output: a,
        };
      });
}
async function TM(e) {
  return typeof e.getKeys == "function" ? await e.getKeys() : Object.keys(await e.get(null));
}
async function EM() {
  return TM(chrome.storage.local);
}
var DM = (e) => `conv:${e}`;
async function loadTimeline(e) {
  try {
    const t = DM(e);
    const n = (await chrome.storage.session.get(t))[t];
    const r = Array.isArray(n) ? n : [];
    const i = yM(r);
    if (i !== r) {
      kM(e, i);
    }
    return {
      items: i,
      repairedStaleRun: i !== r,
    };
  } catch (t) {
    console.warn("[storage] timeline load failed", e, t);
    return {
      items: [],
      repairedStaleRun: false,
    };
  }
}
async function kM(e, t, n = {}) {
  const r = wM(t.filter((e) => e.kind !== "permission").map(AM));
  let i;
  try {
    await chrome.storage.session.set({
      [DM(e)]: r,
    });
    n.onSaveRecovered?.(e);
    return;
  } catch (t) {
    console.warn("[conversations] save failed", e, t);
    i = isQuotaError(t) || (await MM());
  }
  if (i) {
    try {
      await chrome.storage.session.set({
        [DM(e)]: wM(r, jM),
      });
      return;
    } catch (t) {
      console.warn("[conversations] tighter-prune retry failed", e, t);
    }
    n.onQuotaExceeded?.(e);
  }
}
function AM(e) {
  return e.kind !== "tool" || e.subagent === undefined || e.subagent.items.length === 0
    ? e
    : {
        ...e,
        subagent: {
          ...e.subagent,
          items: [],
        },
      };
}
var jM = 2;
async function MM() {
  try {
    return (
      (await chrome.storage.session.getBytesInUse(null)) >=
      chrome.storage.session.QUOTA_BYTES * quotaThreshold
    );
  } catch (e) {
    console.warn("[storage] quota probe failed", e);
    return false;
  }
}
