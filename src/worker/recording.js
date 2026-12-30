function lD(e, t) {
  recordProviderFailure({
    source: `recording`,
    cls: e.failureCls ?? `unexpected`,
    ...(e.failureStatus === void 0
      ? {}
      : {
          status: e.failureStatus,
        }),
    bodyExcerpt: t,
  });
}
async function uD(e, t) {
  let n = ju();
  try {
    await dD(e, t);
  } finally {
    n();
  }
}
async function dD(e, t) {
  let n = {
      prompt: t.prompt,
      inputs: t.inputs,
      description: _d(t.prompt),
    },
    r = await cD(e);
  if (!r.draft && r.failure === `analysis-failed` && r.usedImages) {
    lD(r, `summary multimodal attempt failed; auto-retrying text-only`);
    let t = await cD(e, {
      forceTextOnly: !0,
    });
    (t.draft || (lD(t, `summary text-only auto-retry failed`), (t.failure = `analysis-failed`)), (r = t));
  } else !r.draft && r.failure === `analysis-failed` && lD(r, `summary text-only attempt failed`);
  let { draft: i, failure: a } = r;
  if (i) {
    let t = gd(i, YE(e.steps), qE(e.steps));
    n = {
      prompt: t.prompt,
      inputs: t.inputs,
      name: t.name,
      steps: t.steps,
      notes: t.notes || void 0,
      description: t.description || _d(t.prompt),
      ...(e.hadModelGap && QE(e.steps)
        ? {
            degradeReason: `partial-enrichment`,
          }
        : {}),
    };
  } else n.degradeReason = a === `no-model` ? `no-model` : `analysis-failed`;
  let o = $E(await readRecordingReview(), e.sessionName, n);
  o && (await saveRecordingReview(o));
}
async function fD(e, t) {
  try {
    let r = await chooseChatModel(e, await mu());
    return r ? await pD(r, t) : null;
  } catch {
    return null;
  }
}
async function pD(e, t) {
  let i = (await fu()).find((t) => t.id === e.connectionId);
  if (!i) return null;
  return i.apiKey
    ? createChatModel({
        route: e.route,
        baseUrl: Dc(i, e.route),
        apiKey: i.apiKey,
        model: e.modelId,
        systemPrompt: t,
      }).llm
    : null;
}
async function mD(e) {
  let t = await readRecordingReview();
  return !t || t.session === e.session
    ? e
    : (t.session && vs(t.session),
      {
        ...e,
        replacedDraft: {
          name: t.name,
          stepCount: t.steps.length,
        },
      });
}
async function hD(e, t) {
  if (e.steps.length === 0) return !1;
  let n = await mD(ZE(e, t));
  return (await saveRecordingReview(n), uD(e, n), !0);
}
function gD(e) {
  let t = e.steps.map((e, t) => ({
    id: `retry-${t}`,
    type: e.target?.value === void 0 ? `click` : `input`,
    ts: t,
    description: e.description,
    tabHandle: 0,
    ...(e.target?.selector
      ? {
          selector: e.target.selector,
        }
      : {}),
    ...(e.target?.label
      ? {
          label: e.target.label,
        }
      : {}),
    ...(e.target?.accessibleName
      ? {
          accessibleName: e.target.accessibleName,
        }
      : {}),
    ...(e.target?.elementText
      ? {
          elementText: e.target.elementText,
        }
      : {}),
    ...(e.target?.role
      ? {
          role: e.target.role,
        }
      : {}),
    ...(e.target?.value === void 0
      ? {}
      : {
          value: e.target.value,
        }),
  }));
  return {
    status: `paused`,
    sessionName: e.session ?? ``,
    scope: {
      groupId: -1,
      windowId: -1,
    },
    nextHandle: 1,
    tabs: {},
    steps: t,
    startedAt: 0,
  };
}
async function _D() {
  let e = await readRecordingReview();
  if (!e || e.status !== `distill_failed`) return;
  let t = {
    ...e,
    status: `distilling`,
  };
  if ((await saveRecordingReview(t), e.source === `agent`)) {
    bD(e.session ?? ``, e.prompt, [], t);
    return;
  }
  uD(gD(e), t);
}
async function vD() {
  let e = await readRecordingReview();
  if (!e || e.status !== `ready` || (e.degradeReason !== `no-model` && e.degradeReason !== `analysis-failed`))
    return;
  let t = {
    ...e,
    status: `distilling`,
  };
  (delete t.degradeReason, await saveRecordingReview(t), uD(gD(e), t));
}
function yD(e, t, n, r, i, a = ``) {
  return !e || e.session !== t || e.source !== `agent`
    ? null
    : {
        ...e,
        name: n.trim() || e.name,
        prompt: r,
        notes: i,
        description: a.trim() || e.description,
        status: `ready`,
      };
}
async function bD(e, t, n, r) {
  let i = ju();
  try {
    await xD(e, t, n, r);
  } finally {
    i();
  }
}
async function xD(e, t, n, r) {
  let i = r.name,
    a = r.prompt,
    o = r.notes ?? ``,
    s = r.description ?? ``,
    c = await fD(e, Wu);
  if (c) {
    let e = new AbortController(),
      r = setTimeout(() => e.abort(), KE);
    try {
      let r = await Ju(t, c, e.signal, n);
      (r.name.trim() && (i = r.name), (a = r.task), (o = r.notes), (s = r.description.trim() || _d(a)));
    } catch (e) {
      let t = classifyFailure(e);
      recordProviderFailure({
        source: `recording`,
        cls: t.cls,
        ...(t.status === void 0
          ? {}
          : {
              status: t.status,
            }),
        bodyExcerpt: `agent-skill distill failed`,
      });
    } finally {
      clearTimeout(r);
    }
  }
  s.trim() || (s = _d(a));
  let l = yD(await readRecordingReview(), e, i, a, o, s);
  l && (await saveRecordingReview(l));
}
async function SD(e, t, n) {
  if (!Vu(t)) return;
  let r = Bu(t),
    i = await mD({
      session: e,
      sourceUrl: Hu(t) ?? n,
      name: k(A(), `rec.aiSkill`),
      prompt: r,
      inputs: [],
      inputValues: {},
      steps: [],
      source: `agent`,
      notes: ``,
      status: `distilling`,
    });
  (await saveRecordingReview(i), bD(e, r, Uu(t), i));
}
var CD = 2e4,
  wD = `你在给"用户录制浏览器操作"的每一步写一句话,说明这一步做了什么。

我会给你一张操作瞬间的截图:点击类步骤是被点位置附近的局部放大图,半透明蓝色圆圈标出被点击的控件。辅助信息里可能给出一个"控件标签提示"。

规则:
- 只描述蓝圈圈住的那一个控件,忽略画面里其它按钮、区域或页面别处的内容。
- 控件称呼:蓝圈圈住的控件本身有可见文字(如按钮上的文案)时,以画面上的可见文字为准;标签提示只作参考,当它与画面文字不一致时(提示可能是机器名),以画面为准。只有控件本身没有可见文字(图标、开关这类)时,才用标签提示、或蓝圈紧邻的行内文字来称呼它。
- 动作:说清动作(点击、勾选、切换、展开、收起、输入等)作用在哪个控件上。
- 不要断定开关或勾选之后的最终状态(是开还是关):截图是点击前的画面,状态留待后续环节判定,这类步骤写成"切换某控件"即可。
- 描述用户看到的对象,不要提底层标签名(div、span、button 之类)。
- 只输出一句话,不要编号、不要解释,也不要照搬本说明里的任何措辞。

严格按以下格式输出:
<description>一句话说明这一步做了什么</description>`,
  TD = new Set([
    `span`,
    `div`,
    `a`,
    `button`,
    `svg`,
    `i`,
    `li`,
    `ul`,
    `ol`,
    `p`,
    `img`,
    `path`,
    `g`,
    `section`,
    `label`,
    `input`,
  ]);
function ED(e) {
  let t = (e.accessibleName || e.elementText || e.label || ``).trim();
  return !t || TD.has(t.toLowerCase()) ? `` : t;
}
function DD(e) {
  let t = e.type === `input` ? `一次文本输入` : e.type === `key` ? `一次按键(${e.key ?? ``})` : `一次点击`,
    n = ED(e),
    r = [`这是${t}。`];
  return (
    n
      ? r.push(`控件标签提示(可能是机器名,仅供参考):「${n}」。以画面上蓝圈控件的可见文字为准。`)
      : r.push(`未能可靠识别控件的文字标签,请结合截图里蓝圈标出的位置谨慎判断。`),
    e.role && r.push(`控件 role: ${e.role}`),
    e.value && r.push(`输入的值: ${e.value}`),
    e.url && r.push(`当前页面: ${e.url}`),
    r.push(
      `附操作瞬间的截图(点击时为被点位置的局部放大,蓝圈标出被点控件)。请用 <description> 输出这一步做了什么。`
    ),
    r.join(`
`)
  );
}
function OD(e) {
  return {
    source: e.x != null && e.y != null ? `crop` : `overview`,
  };
}
async function kD(e, t, n) {
  try {
    let r = OD(t),
      i = null;
    if (r.source === `crop`) {
      let e = await SE(n.base64, n.mime, t.x, t.y, n.cssWidth);
      e && (i = (await fE(e, `image/png`)).data);
    }
    i ||= (await fE(await bE(n.base64, n.mime, t.x, t.y, n.cssWidth), `image/png`)).data;
    try {
      await ms(e, `${t.id}:marked`, `data:image/jpeg;base64,${i}`);
    } catch {}
    let a = await fD(e, wD);
    if (!a) return null;
    let o = a.capability;
    if (o && o.image_in === !1 && !Pu(o)) return null;
    let s = [
        {
          type: `text`,
          text: DD(t),
        },
        {
          type: `image_url`,
          imageUrl: {
            url: `data:image/jpeg;base64,${i}`,
          },
        },
      ],
      c = new AbortController(),
      l = setTimeout(() => c.abort(), CD);
    try {
      let e = ``,
        t = [
          {
            role: `user`,
            content: s,
            toolCalls: [],
          },
        ];
      return (
        await a.chat({
          messages: t,
          tools: [],
          signal: c.signal,
          onTextDelta: (t) => {
            e += t;
          },
        }),
        e.match(/<description>([\s\S]*?)<\/description>/i)?.[1]?.trim() || null
      );
    } finally {
      clearTimeout(l);
    }
  } catch {
    return null;
  }
}
var AD = chrome.tabGroups?.TAB_GROUP_ID_NONE ?? -1,
  jD = Promise.resolve();
function MD(e) {
  let t = jD.then(e, e);
  return ((jD = t.catch(() => {})), t);
}
var ND = new Map(),
  PD = 6e3,
  FD = 3,
  ID = 0,
  LD = [];
