async function replayTranscript(records, options = {}) {
  const n = options.resolveAttachment ?? (async () => undefined);
  const r = [];
  const i = [];
  for (let t of records)
    switch (t.type) {
      case "turn.prompt": {
        if (t.reuse === true && i.some((e) => e.kind === "user")) break;
        const e = await tI(t.text, t.attachments ?? [], t.mentionedTabs ?? [], n);
        i.push({
          kind: "user",
          parts: e,
          origin: t.origin ?? AF,
        });
        break;
      }
      case "context.append_loop_event":
        i.push({
          kind: "loop",
          event: await $F(t.event, n),
        });
        break;
      case "context.append_message":
        i.push({
          kind: "message",
          message: t.message,
        });
        break;
      case "context.apply_compaction":
        i.push({
          kind: "compact",
          input: t.result,
        });
        break;
      case "context.undo":
        i.push({
          kind: "undo",
          count: t.count,
        });
        break;
      case "metadata":
      case "turn.ended":
      case "full_compaction.cancel":
      case "config.update":
      case "permission.record_approval_result":
        break;
      default:
        r.push(t.type);
    }
  const a = new Transcript();
  for (let e of i)
    if (e.kind === "user") {
      a.appendUserMessage(e.parts, e.origin);
    } else {
      if (e.kind === "compact") {
        a.applyCompaction(e.input);
      } else {
        if (e.kind === "undo") {
          a.undo(e.count);
        } else {
          if (e.kind === "message") {
            a.appendMessage(e.message);
          } else {
            a.appendLoopEvent(e.event);
          }
        }
      }
    }
  a.closeAbandonedToolExchange(
    "Tool execution was interrupted before its result was recorded. Do not assume the tool completed successfully."
  );
  return {
    accumulator: a,
    ignored: r,
  };
}
async function rI(records, options = {}) {
  const n = options.resolveAttachment;
  let r = [];
  let i = 0;
  const a = [];
  for (let t of records) {
    switch (((i += 1), t.type)) {
      case "turn.prompt": {
        if (t.reuse === true && r.some((e) => e.kind === "user")) break;
        const e = [];
        for (let r of t.attachments ?? []) {
          const t = n === undefined ? undefined : await n(r.id);
          e.push({
            id: r.id,
            kind: r.kind,
            ...(r.nativePdf && {nativePdf:true}),
            ...(r.media && {media:r.media}),
            ...(r.fileName === undefined
              ? {}
              : {
                  fileName: r.fileName,
                }),
            ...(r.mimeType === undefined
              ? {}
              : {
                  mimeType: r.mimeType,
                }),
            ...(r.source === undefined
              ? {}
              : {
                  source: r.source,
                }),
            ...(r.fileSize === undefined
              ? {}
              : {
                  fileSize: r.fileSize,
                }),
            ...(t === undefined
              ? {}
              : r.kind === "image"
                ? {
                    imageUrl: t,
                  }
                : {
                    text: t,
                  }),
          });
        }
        r = reduceTimeline(r, {
          type: "user_message",
          id: t.itemId ?? `u-r${i}`,
          text: t.text,
          ...(e.length > 0
            ? {
                attachments: e,
              }
            : {}),
          ...(t.mentionedTabs === undefined
            ? {}
            : {
                mentionedTabs: [...t.mentionedTabs],
              }),
          ...(t.origin === undefined
            ? {}
            : {
                origin: t.origin,
              }),
        });
        break;
      }
      case "context.append_loop_event":
        r = reduceTimeline(r, {
          type: "loop_event",
          event: n === undefined ? t.event : await $F(t.event, n),
          at: t.time,
        });
        break;
      case "context.apply_compaction":
        r = reduceTimeline(r, {
          type: "compaction",
          id: t.itemId ?? `cmp-r${i}`,
          summary: t.result.summary,
          automatic: t.result.automatic,
          pendingQuestion: t.result.pendingQuestion,
          tokensBefore: t.result.tokensBefore,
          tokensAfter: t.result.tokensAfter ?? 0,
          compactedCount: t.result.compactedCount,
        });
        break;
      case "context.undo":
        r = reduceTimeline(r, {
          type: "undo_turn",
          count: t.count,
        });
        break;
      case "metadata":
      case "context.append_message":
      case "turn.ended":
      case "full_compaction.cancel":
      case "config.update":
      case "permission.record_approval_result":
        break;
      default:
        break;
    }
    a.push(r.length);
  }
  return {
    items: r,
    marks: a,
  };
}
function iI(e, t) {
  const n = A();
  const r = [];
  let i = 0;
  let a = -1;
  const o = [];
  for (let s of e)
    switch (((i += 1), s.type)) {
      case "turn.prompt":
        a = i;
        if (s.reuse !== true) {
          o.push(i);
        }
        break;
      case "context.append_loop_event":
        // A checkpoint can only survive if Chrome closed before the
        // provider finished. A completed text part replaces it on disk.
        if (s.checkpoint) {
          const notice = failureNotice({cls:"partial-reply"});
          r.push({...notice,id:failureNoticeId(s.event.turnId),level:"error",afterRecord:i});
          a = -1;
        }
        break;
      case "context.undo": {
        let e;
        for (let t = 0; t < s.count; t += 1) {
          const t = o.pop();
          if (t === undefined) break;
          e = t;
        }
        if (e === undefined) break;
        for (let t = r.length - 1; t >= 0; --t) {
          const n = r[t];
          if (n !== undefined && n.afterRecord >= e) {
            r.splice(t, 1);
          }
        }
        if (a >= e) {
          a = -1;
        }
        break;
      }
      case "turn.ended":
        a = -1;
        if (s.reason === `aborted`)
          r.push({...stoppedReplyNotice(s.turnId ?? i,s.partial),afterRecord:i});
        else if (s.reason === `failed` && s.failure !== void 0) {
          const e = failureNotice(s.failure, t);
          r.push({
            id: failureNoticeId(s.turnId ?? i),
            level: `error`,
            text: e.text,
            ...(e.action === void 0
              ? {}
              : {
                  action: e.action,
                }),
            afterRecord: i,
          });
        }
        break;
      case "context.apply_compaction": {
        const pending = s.result.pendingQuestion && o.at(-1);
        o.length = 0;
        if (pending) o.push(pending);
        break;
      }
      case "full_compaction.cancel":
        r.push({
          id: `n-r${i}`,
          level: s.aborted ? "warn" : "error",
          text:
            s.failure === undefined
              ? k(n, "bg.compactFailed", {
                  message: "",
                })
              : failureNotice(s.failure, t).text,
          afterRecord: i,
        });
        break;
      default:
        break;
    }
  if (a !== -1) {
    r.push({
      id: `n-r${a}-stale`,
      level: "warn",
      text: k(n, "run.stale"),
      action: "retry",
      afterRecord: e.length,
    });
  }
  return r;
}
var aI = {
  "provider.usage": true,
  "media.omitted": true,
  "value.mistyped": true,
  "step.begin": true,
  "step.end": true,
  "content.part": true,
  "tool.call": true,
  "tool.result": true,
};
function isTranscriptEvent(event) {
  return Object.prototype.hasOwnProperty.call(aI, event.type);
}
