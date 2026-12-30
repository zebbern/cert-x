function AM(e) {
  function t(t) {
    if (jM(t)) return MM(e, t);
    NM(e.emitLiveEvent, t);
  }
  return t;
}
function jM(e) {
  return (
    e.type === `step.begin` ||
    e.type === `step.end` ||
    e.type === `content.part` ||
    e.type === `tool.call` ||
    e.type === `tool.result`
  );
}
async function MM(e, t) {
  (await e.appendTranscriptRecord(t), NM(e.emitLiveEvent, t));
}
function NM(e, t) {
  if (e === void 0) return;
  let n;
  try {
    n = e(t);
  } catch {
    return;
  }
  n != null && typeof n.then == `function` && typeof n.catch == `function` && n.catch(() => {});
}
function PM(e) {
  return () => null;
}
function FM(e, t) {
  return e(t);
}
var IM = class extends Error {
    constructor(e) {
      (super(e), (this.name = `PathSecurityError`));
    }
  },
  LM = class {
    activeTasks = [];
    queuedTasks = [];
    add(e) {
      let t = deferredResult();
      t.catch(() => void 0);
      let n = {
        ...e,
        result: t,
      };
      return (this.isBlocked(e, this.queuedTasks) ? this.queuedTasks.push(n) : this.start(n), t);
    }
    isBlocked(e, t) {
      return this.conflictsWithAny(e, this.activeTasks) || this.conflictsWithAny(e, t);
    }
    conflictsWithAny(e, t) {
      return t.some((t) => wM.conflict(e.accesses, t.accesses));
    }
    start(e) {
      this.activeTasks.push(e);
      let t;
      try {
        t = e.start();
      } catch (t) {
        (e.result.reject(t), this.finish(e));
        return;
      }
      t.then(({ result: e }) => e)
        .then(e.result.resolve, e.result.reject)
        .finally(() => {
          this.finish(e);
        });
    }
    finish(e) {
      let t = this.activeTasks.indexOf(e);
      (t >= 0 && this.activeTasks.splice(t, 1), this.startQueuedTasks());
    }
    startQueuedTasks() {
      let e = [];
      for (let t of this.queuedTasks) this.isBlocked(t, e) ? e.push(t) : this.start(t);
      this.queuedTasks = e;
    }
  },
  RM = 2e3,
  zM = `Tool output is empty.`,
  BM = `Tool returned non-text content.`,
  VM = new WeakMap();
function HM(e, t) {
  return isUserCancellation(t.reason)
    ? `The user manually interrupted "${e}" (and anything else running at the same time). This was a deliberate user action, not a system error, timeout, or capacity limit. Do not retry automatically or guess at the cause — wait for the user's next instruction.`
    : `Tool "${e}" was aborted`;
}
async function UM(e, t) {
  if (t.toolCalls.length === 0)
    return {
      stopTurn: !1,
    };
  let n = t.toolCalls.map((t) => WM(e, t)),
    r = new LM(),
    i = [],
    a = !1;
  kiPlanChatReads(n, i);
  try {
    for (let t = 0; t < n.length; t += 1) {
      let o = n[t],
        s = await qM(e, o);
      if ((i.push(r.add(s.task)), s.stopBatchAfterThis === !0)) {
        a = !0;
        for (let a of n.slice(t + 1)) {
          let t = await JM(e, a);
          i.push(r.add(t));
        }
        break;
      }
    }
    for (let t of i) {
      let n = await eN(e, await t);
      (n.stopTurn === !0 && (a = !0),
        await e.dispatchEvent({
          type: `tool.result`,
          parentUuid: n.toolCall.id,
          toolCallId: n.toolCall.id,
          result: n.result,
        }));
    }
  } finally {
    await Promise.allSettled(i);
  }
  return {
    stopTurn: a,
  };
}
function WM(e, t) {
  let n = t.name,
    r = GM(t.arguments),
    i = r.success ? r.data : {},
    a = e.tools?.find((e) => e.name === n) || kiSecurityLegacyLookup(e.tools, n);
  if (a === void 0)
    return {
      kind: `rejected`,
      toolCall: t,
      toolName: n,
      args: i,
      output: e.describeMissingTool?.(n) ?? `Tool "${n}" not found`,
    };
  if (!r.success)
    return {
      kind: `rejected`,
      toolCall: t,
      toolName: n,
      args: i,
      output: `Invalid args for tool "${n}": malformed JSON in arguments: ${r.error}`,
    };
  let o = KM(a, r.data);
  return o === null
    ? {
        kind: `runnable`,
        toolCall: t,
        toolName: n,
        tool: a,
        args: r.data,
      }
    : {
        kind: `rejected`,
        toolCall: t,
        toolName: n,
        args: r.data,
        output: `Invalid args for tool "${n}": ${o}`,
      };
}
function GM(e) {
  if (e === null || e.length === 0)
    return {
      success: !0,
      data: {},
    };
  try {
    return {
      success: !0,
      data: JSON.parse(e),
    };
  } catch (e) {
    return {
      success: !1,
      error: errorMessage(e),
    };
  }
}
function KM(e, t) {
  let n = VM.get(e);
  if (n === void 0)
    try {
      ((n = PM(e.parameters)), VM.set(e, n));
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  return FM(n, t);
}
async function qM(e, t) {
  let n = async (n, r, i) => (
      await lN(e, t, n, i),
      {
        task: YM(cN(t, n, r)),
      }
    ),
    r = async (n, r, i) => {
      let a = iN(r, t.toolName);
      return (
        await lN(e, t, n, i),
        {
          task: YM(oN(t, n, a)),
          stopBatchAfterThis: sN(a),
        }
      );
    };
  if (t.kind === `rejected`) return n(t.args, t.output);
  let i = await XM(e, t);
  if (i.kind === `blocked` || i.kind === `hookFailed`) return n(i.args, i.output);
  if (i.kind === `synthetic`) return r(i.args, i.result);
  let a = KM(t.tool, i.args);
  if (a !== null)
    return n(i.args, `Invalid args for tool "${t.toolName}" after prepareToolExecution hook: ${a}`);
  let o = i.args,
    s;
  try {
    s = await t.tool.resolveExecution(o);
  } catch (r) {
    return (
      r instanceof IM ||
        e.log?.warn(`tool execution setup failed`, {
          toolName: t.toolName,
          toolCallId: t.toolCall.id,
          error: r,
        }),
      n(o, r instanceof IM ? r.message : `Tool "${t.toolName}" failed to resolve execution: ${errorMessage(r)}`)
    );
  }
  let c = QM(s),
    l = () => n(o, HM(t.toolName, e.signal), c);
  if (e.signal.aborted) return l();
  if (s.isError === !0) return r(o, s, c);
  let u = await ZM(e, t, o, s);
  if (e.signal.aborted) return l();
  if (u?.block === !0) return n(o, u.reason ?? `Tool call "${t.toolName}" was blocked`, c);
  if (u?.syntheticResult !== void 0) return r(o, u.syntheticResult, c);
  let d = u?.executionMetadata ?? i.metadata;
  return (
    await lN(e, t, o, c),
    {
      task: {
        accesses: s.accesses ?? wM.all(),
        start: async () => ({
          result: $M(e, t, o, d, s),
        }),
      },
    }
  );
}
async function JM(e, t) {
  return (
    await lN(e, t, t.args),
    YM(cN(t, t.args, `Tool skipped because a previous tool call stopped the turn.`))
  );
}
function YM(e) {
  return {
    accesses: wM.none(),
    start: async () => ({
      result: Promise.resolve(e),
    }),
  };
}
async function XM(e, t) {
  let { hooks: n, signal: r, turnId: i, currentStep: a, llm: o } = e,
    { toolCall: s, args: c } = t;
  if (n?.prepareToolExecution === void 0)
    return {
      kind: `allowed`,
      args: c,
    };
  let l;
  try {
    l = await n.prepareToolExecution({
      toolCall: s,
      tool: t.tool,
      args: c,
      turnId: i,
      stepNumber: a,
      signal: r,
      llm: o,
    });
  } catch (e) {
    return isAbort(e) || r.aborted
      ? {
          kind: `hookFailed`,
          args: c,
          output: `Tool "${t.toolName}" was aborted during prepareToolExecution hook`,
        }
      : {
          kind: `hookFailed`,
          args: c,
          output: `prepareToolExecution hook failed for "${t.toolName}": ${errorMessage(e)}`,
        };
  }
  let u = l?.updatedArgs ?? c;
  return l?.block === !0
    ? {
        kind: `blocked`,
        args: u,
        output: l.reason ?? `Tool call "${t.toolName}" was blocked`,
      }
    : l?.syntheticResult === void 0
      ? {
          kind: `allowed`,
          args: u,
          metadata: l?.executionMetadata,
        }
      : {
          kind: `synthetic`,
          args: u,
          result: l.syntheticResult,
        };
}
async function ZM(e, t, n, r) {
  let { hooks: i, signal: a, turnId: o, currentStep: s, llm: c } = e;
  if (i?.authorizeToolExecution !== void 0)
    try {
      return await i.authorizeToolExecution({
        toolCall: t.toolCall,
        tool: t.tool,
        args: n,
        execution: r,
        turnId: o,
        stepNumber: s,
        signal: a,
        llm: c,
      });
    } catch (e) {
      return isAbort(e) || a.aborted
        ? {
            block: !0,
            reason: `Tool "${t.toolName}" was aborted during authorizeToolExecution hook`,
          }
        : {
            block: !0,
            reason: `authorizeToolExecution hook failed for "${t.toolName}": ${errorMessage(e)}`,
          };
    }
}
function QM(e) {
  if (e.isError === !0) return;
  let t = e.description,
    n = e.display;
  return {
    description: t !== void 0 && t.length > 0 ? t : void 0,
    display: n,
  };
}
async function $M(e, t, n, r, i) {
  let { signal: a } = e,
    { toolCall: o, toolName: s } = t;
  if (a.aborted) return cN(t, n, HM(s, a));
  let c;
  try {
    c = iN((await kiMark(s, n), await tN(e, i, o, s, r)), s);
  } catch (r) {
    let i = isAbort(r) || a.aborted;
    return (
      i ||
        e.log?.warn(`tool execution failed`, {
          toolName: s,
          toolCallId: o.id,
          error: r,
        }),
      cN(t, n, i ? HM(s, a) : `Tool "${s}" failed: ${errorMessage(r)}`)
    );
  }
  return oN(t, n, c);
}
async function eN(e, t) {
  let { hooks: n, signal: r, turnId: i, currentStep: a, llm: o } = e;
  if (n?.finalizeToolResult === void 0)
    return {
      ...t,
      result: aN(t.result),
    };
  try {
    let e = iN(
      (await n.finalizeToolResult({
        toolCall: t.toolCall,
        args: t.args,
        result: t.result,
        turnId: i,
        stepNumber: a,
        signal: r,
        llm: o,
      })) ?? t.result,
      t.toolName
    );
    return {
      ...t,
      stopTurn: t.stopTurn === !0 || sN(e),
      result: aN(e),
    };
  } catch (n) {
    let i = isAbort(n) || r.aborted;
    i ||
      e.log?.warn(`finalizeToolResult hook failed`, {
        toolName: t.toolName,
        toolCallId: t.toolCall.id,
        error: n,
      });
    let a = i
      ? `Tool "${t.toolName}" aborted during finalizeToolResult hook.`
      : `finalizeToolResult hook failed for "${t.toolName}": ${errorMessage(n)}`;
    return {
      ...t,
      stopTurn: t.stopTurn,
      result: {
        output: a,
        isError: !0,
      },
    };
  }
}
async function tN(e, t, n, r, i) {
  let { dispatchEvent: a, signal: kiO, turnId: s } = e,
    kiS = toolCallOwners.get(n.id);
  kiS && (await kiGate(kiS, kiO));
  kiO.throwIfAborted();
  let kiC = new AbortController(),
    o = AbortSignal.any([kiO, kiC.signal]);
  kiSkips.set(n.id, kiC);
  try {
    let x = await nN(
      t.execute({
        turnId: s,
        toolCallId: n.id,
        metadata: i,
        signal: o,
        onUpdate: (e) => {
          o.aborted ||
            a({
              type: `tool.progress`,
              toolCallId: n.id,
              update: e,
            });
        },
      }),
      o,
      r
    );
    return kiC.signal.aborted && !kiO.aborted ? kiSkipped(r) : x;
  } catch (x) {
    if (kiC.signal.aborted && !kiO.aborted) return kiSkipped(r);
    throw x;
  } finally {
    kiSkips.delete(n.id);
  }
}
async function nN(e, t, n) {
  let r,
    i,
    a = new Promise((e) => {
      let a = () => {
        r = setTimeout(() => {
          e({
            output: `Tool "${n}" aborted by grace timeout (${String(RM)}ms)`,
            isError: !0,
          });
        }, RM);
      };
      t.aborted
        ? a()
        : ((i = a),
          t.addEventListener(`abort`, i, {
            once: !0,
          }));
    });
  try {
    return await Promise.race([e, a]);
  } finally {
    if ((r !== void 0 && clearTimeout(r), i !== void 0))
      try {
        t.removeEventListener(`abort`, i);
      } catch {}
  }
}
function rN(e) {
  return e.type === `image_url` || e.type === `audio_url` || e.type === `video_url`;
}
function iN(e, t) {
  if (e == null)
    return {
      output: `Tool "${t}" returned no result.`,
      isError: !0,
    };
  if (typeof e != `object`)
    return {
      output: `Tool "${t}" returned a ${typeof e} instead of a tool result.`,
      isError: !0,
    };
  let n = e;
  return typeof n.output != `string` && !Array.isArray(n.output)
    ? {
        output: `Tool "${t}" returned a result with a missing or malformed "output" field.`,
        isError: !0,
      }
    : e;
}
function aN(e) {
  let t;
  if (typeof e.output == `string`) t = e.output.length > 0 ? e.output : zM;
  else if (e.output.length === 0) t = zM;
  else if (e.output.some(rN))
    t = e.output.some((e) => e.type === `text` && e.text.length > 0)
      ? e.output
      : [
          {
            type: `text`,
            text: BM,
          },
          ...e.output,
        ];
  else {
    let n = e.output
      .filter((e) => e.type === `text`)
      .map((e) => e.text)
      .join(``);
    t = n.length > 0 ? n : zM;
  }
  let n = {
    output: t,
  };
  return (
    typeof e.note == `string` && e.note.length > 0 && (n.note = e.note),
    e.truncated === !0 && (n.truncated = !0),
    e.isError === !0
      ? {
          ...n,
          isError: !0,
        }
      : n
  );
}
function oN(e, t, n) {
  return {
    toolCall: e.toolCall,
    toolName: e.toolName,
    args: t,
    result: n,
    stopTurn: sN(n),
  };
}
function sN(e) {
  return e.isError === !0 && e.stopTurn === !0;
}
function cN(e, t, n) {
  return oN(e, t, {
    output: n,
    isError: !0,
  });
}
async function lN(e, t, n, r) {
  let { toolCall: i, toolName: a } = t;
  await e.dispatchEvent({
    type: `tool.call`,
    uuid: i.id,
    turnId: e.turnId,
    step: e.currentStep,
    stepUuid: e.stepUuid,
    toolCallId: i.id,
    name: a,
    args: n,
    description: r?.description,
    display: r?.display,
    extras: i.extras,
  });
}
