function qE(e) {
  return new Set(e.map((t, n) => aD(e, e[n].tabHandle ?? 0, n)).filter(Boolean)).size > 1;
}
function JE(e) {
  if (e.type !== `click` && e.type !== `input` && e.type !== `key`) return;
  let t = {};
  return (
    e.accessibleName && (t.accessibleName = e.accessibleName.slice(0, 80)),
    e.label && (t.label = e.label.slice(0, 80)),
    e.role && (t.role = e.role),
    e.elementText && e.elementText !== e.accessibleName && (t.elementText = e.elementText.slice(0, 80)),
    e.selector && (t.selector = e.selector),
    e.type === `input` && e.value !== void 0 && e.value !== `` && (t.value = e.value),
    Object.keys(t).length > 0 ? t : void 0
  );
}
function YE(e) {
  let t = qE(e);
  return e.map((n, r) => {
    let i = n.description || wu(n),
      a = JE(n);
    if (!t || n.type === `navigate` || n.type === `create_tab`)
      return a
        ? {
            description: i,
            target: a,
          }
        : {
            description: i,
          };
    let o = oD(aD(e, n.tabHandle ?? 0, r)),
      s = o
        ? `${k(A(), `rec.stepPrefix`, {
            label: o,
          })}${i}`
        : i;
    return a
      ? {
          description: s,
          target: a,
        }
      : {
          description: s,
        };
  });
}
function XE(e) {
  return Object.fromEntries(e.map((e) => [e.name, e.default]));
}
function ZE(e, t) {
  let n = e.steps,
    r = YE(n),
    i = r.map((e, t) => `${t + 1}. ${e.description}`).join(`
`),
    a = Zu(n);
  return {
    session: e.sessionName,
    sourceUrl: n.find((e) => e.type === `navigate` || e.type === `create_tab`)?.url,
    name: n.find((e) => e.label)?.label?.slice(0, 40) || k(A(), `rec.unnamed`),
    prompt: i,
    description: ``,
    inputs: a,
    inputValues: XE(a),
    steps: r,
    status: `distilling`,
    ...(t
      ? {
          stopReason: t,
        }
      : {}),
  };
}
function QE(e) {
  return e.some((e) => (e.type === `click` || e.type === `input` || e.type === `key`) && !e.description);
}
function $E(e, t, n) {
  if (!e || e.session !== t) return null;
  let r = {
    ...e,
    prompt: n.prompt,
    inputs: n.inputs,
    inputValues: XE(n.inputs),
    name: n.name?.trim() || e.name,
    steps: n.steps ?? e.steps,
    notes: n.notes ?? e.notes,
    description: n.description ?? e.description,
    status: `ready`,
  };
  return (n.degradeReason ? (r.degradeReason = n.degradeReason) : delete r.degradeReason, r);
}
async function eD(e) {
  let t = new Map(),
    n = await _s(e.sessionName);
  if (n.length === 0) return t;
  let r = new Map();
  for (let e of n) {
    let t;
    try {
      t = JSON.parse(e.json);
    } catch {
      continue;
    }
    if (!Array.isArray(t)) continue;
    let n = r.get(e.tabHandle) ?? [];
    (n.push(...t), r.set(e.tabHandle, n));
  }
  for (let [n, i] of r) {
    let r = e.steps
      .filter((e) => (e.tabHandle ?? 0) === n)
      .map((e) => ({
        id: e.id,
        ts: e.ts,
      }));
    for (let e of ld(i, r))
      (e.features.abandoned || e.features.noReaction || e.features.stateChange) &&
        t.set(e.stepId, e.annotation);
  }
  return t;
}
var tD = {
  maxLongEdge: 1280,
  maxBytes: 35e4,
};
function nD(e) {
  if (e <= 0) return [];
  let t = Math.max(1, Math.ceil(Math.log2(e))),
    n = 2 ** t,
    r = new Set(),
    i = [];
  for (let a = 0; a < n && i.length < e; a++) {
    let o = 0;
    for (let e = a, n = 0; n < t; n++, e >>= 1) o = (o << 1) | (e & 1);
    let s = Math.floor((o * e) / n);
    r.has(s) || (r.add(s), i.push(s));
  }
  for (let t = 0; t < e; t++) r.has(t) || i.push(t);
  return i;
}
function rD(e) {
  let t = e.filter((e) => e.screenshotRef),
    n = new Set(),
    r = [],
    i = (e) => {
      n.has(e.id) || (n.add(e.id), r.push(e.id));
    };
  for (let e of t) (e.type === `click` || e.type === `input` || e.type === `key`) && !e.description && i(e);
  let a = new Set();
  for (let e of t) {
    let t = e.tabHandle ?? 0;
    a.has(t) || (a.add(t), i(e));
  }
  let o = t.filter((e) => !n.has(e.id));
  for (let e of nD(o.length)) i(o[e]);
  return r;
}
async function iD(e, t) {
  let n = rD(t),
    r = new Map(),
    i = 0;
  for (let t = 0; t < n.length; t++) {
    let a = n[t],
      o = (await hs(e.sessionName, `${a}:react`)) ?? (await hs(e.sessionName, a));
    if (!o) continue;
    let s = await hE(o, tD);
    if (i + s.length > 4e6)
      return {
        images: r,
        dropped: n.length - t,
      };
    ((i += s.length), r.set(a, s));
  }
  return {
    images: r,
    dropped: 0,
  };
}
function aD(e, t, n) {
  for (let r = n; r >= 0; r--) {
    let n = e[r];
    if ((n.tabHandle ?? 0) === t && (n.type === `navigate` || n.type === `create_tab`) && n.url) return n.url;
  }
  return ``;
}
function oD(e) {
  if (!e) return ``;
  try {
    return new URL(e).hostname.replace(/^www\./, ``) || e;
  } catch {
    return e;
  }
}
async function sD(e, t, n) {
  let r = e.steps,
    i = vd(r),
    { images: a, dropped: o } = n
      ? await iD(e, r)
      : {
          images: new Map(),
          dropped: 0,
        },
    s = qE(r),
    c = [
      {
        type: `text`,
        text: [
          `以下是按顺序记录的操作步骤(含意图描述、行为标注、部分截图)。`,
          s
            ? `
本次操作跨多个页面/标签页。每步开头的 [页面 …] 标明该步在哪个页面完成,切到新页面的那一步还附上完整地址;请在输出里以站点/页面用途讲清每个动作在哪个页面做。`
            : ``,
          i.length
            ? `\n检测到的候选可变输入(用户打字填入的值):\n${i.map((e) => `- ${e.label}: ${e.default}`).join(`
`)}`
            : ``,
          `
请判定哪些是真正可变的输入,按系统消息调用 emit_skill 输出技能。`,
        ].filter(Boolean).join(`
`),
      },
    ],
    l = null;
  for (let e = 0; e < r.length; e++) {
    let n = r[e],
      i = n.tabHandle ?? 0,
      o = i !== l;
    l = i;
    let u = ``;
    if (s) {
      let t = aD(r, i, e),
        n = oD(t) || `标签页#${i}`;
      u = o && t ? ` [页面 ${n} — ${t}]` : ` [页面 ${n}]`;
    }
    let d = n.description || wu(n),
      f = t.get(n.id),
      p = n.value ? ` (输入值: ${n.value})` : ``;
    c.push({
      type: `text`,
      text: `步骤 ${e + 1}${u}: ${d}${f ? ` [行为: ${f}]` : ``}${p}`,
    });
    let m = a.get(n.id);
    m &&
      c.push({
        type: `image_url`,
        imageUrl: {
          url: m,
        },
      });
  }
  return (
    o > 0 &&
      c.push({
        type: `text`,
        text: `(另有 ${o} 张截图因预算未附上)`,
      }),
    c
  );
}
async function cD(e, t = {}) {
  let n = await fD(e.sessionName, ud);
  if (!n)
    return {
      draft: null,
      failure: `no-model`,
      usedImages: !1,
    };
  let r = n.capability,
    i = !t.forceTextOnly && (!r || r.image_in !== !1 || Pu(r)),
    a = await sD(e, await eD(e), i),
    o = a.some((e) => e.type === `image_url`),
    s = new AbortController(),
    c = setTimeout(() => s.abort(), GE);
  try {
    let e = await n.chat({
        messages: [
          {
            role: `user`,
            content: a,
            toolCalls: [],
          },
        ],
        tools: [dd],
        signal: s.signal,
      }),
      t = e.toolCalls.find((e) => e.name === `emit_skill`) ?? e.toolCalls[0],
      r = t ? md(t.arguments) : null;
    return r
      ? {
          draft: r,
          failure: null,
          usedImages: o,
        }
      : {
          draft: null,
          failure: `analysis-failed`,
          usedImages: o,
          failureCls: `empty-response`,
        };
  } catch (e) {
    let t = classifyFailure(e);
    return {
      draft: null,
      failure: `analysis-failed`,
      usedImages: o,
      failureCls: t.cls,
      ...(t.status === void 0
        ? {}
        : {
            failureStatus: t.status,
          }),
    };
  } finally {
    clearTimeout(c);
  }
}
