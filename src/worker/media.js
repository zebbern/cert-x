function Ku(e, t) {
  return (e.match(RegExp(`<${t}>([\\s\\S]*?)</${t}>`, `i`))?.[1] ?? ``).trim();
}
function qu(e, t) {
  let n = Ku(e, `name`),
    r = Ku(e, `description`),
    i = Ku(e, `task`) || e.trim() || t,
    a = Ku(e, `notes`);
  return (
    /^(无|none|n\/a|-)?$/i.test(a.trim()) && (a = ``),
    {
      name: n,
      description: r,
      task: i,
      notes: a,
    }
  );
}
async function Ju(e, t, n, r = []) {
  let i = {
    name: ``,
    description: ``,
    task: e,
    notes: ``,
  };
  if (!e.trim()) return i;
  try {
    let a = t.capability,
      o = !a || a.image_in !== !1 || Pu(a),
      s = [
        {
          type: `text`,
          text: Gu(e),
        },
      ];
    if (o)
      for (let e of r)
        s.push({
          type: `image_url`,
          imageUrl: {
            url: e,
          },
        });
    let c = ``,
      l = [
        {
          role: `user`,
          content: s,
          toolCalls: [],
        },
      ];
    return (
      await t.chat({
        messages: l,
        tools: [],
        signal: n,
        onTextDelta: (e) => {
          c += e;
        },
      }),
      c.trim() ? qu(c, e) : i
    );
  } catch {
    return i;
  }
}
function Yu(e, t) {
  return t[e.name] ?? e.default;
}
function Xu(e, t, n) {
  let r = e;
  for (let e of t) r = r.split(`{{${e.name}}}`).join(Yu(e, n));
  return r;
}
function Zu(e, t = A()) {
  return e
    .filter((e) => e.type === `input` && e.selector)
    .map((e, n) => ({
      name: `input_${n + 1}`,
      label:
        e.label ||
        k(t, `rec.paramInput`, {
          n: n + 1,
        }),
      default: e.value ?? ``,
    }));
}
var Qu = 3,
  $u = 0,
  ed = 1,
  td = {
    settleWindowMs: 1200,
    undoWindowMs: 1500,
  };
function nd(e) {
  return !!e && typeof e == `object`;
}
function rd(e) {
  if (e.type !== Qu || !nd(e.data)) return null;
  let t = e.data.source;
  return typeof t == `number` ? t : null;
}
function id(e) {
  if (rd(e) !== $u || !nd(e.data)) return !1;
  let t = e.data,
    n = (e) => (Array.isArray(e) ? e.length : 0);
  return n(t.adds) + n(t.removes) + n(t.texts) + n(t.attributes) > 0;
}
var ad = [`aria-checked`, `checked`];
function od(e) {
  for (let t of e) {
    if (rd(t) !== $u || !nd(t.data)) continue;
    let e = t.data.attributes;
    if (Array.isArray(e)) {
      for (let t of e)
        if (!(!nd(t) || !nd(t.attributes)))
          for (let e of ad) {
            if (!(e in t.attributes)) continue;
            let n = t.attributes[e];
            return `此步切换了开关,操作后为「${n === null || n === !1 || n === `false` ? `关` : `开`}」`;
          }
    }
  }
}
function sd(e) {
  let t = 0,
    n = 0,
    r = null;
  for (let i of e) {
    if (rd(i) !== ed || !nd(i.data)) continue;
    let e = i.data.positions;
    if (Array.isArray(e))
      for (let i of e)
        !nd(i) ||
          typeof i.x != `number` ||
          typeof i.y != `number` ||
          (n++,
          r && (t += Math.hypot(i.x - r.x, i.y - r.y)),
          (r = {
            x: i.x,
            y: i.y,
          }));
  }
  return {
    pathLength: Math.round(t),
    samples: n,
  };
}
function cd(e) {
  let t = [];
  return (
    e.stateChange
      ? t.push(e.stateChange)
      : e.abandoned
        ? t.push(`点击后页面无变化,随即转向下一步——疑似误触`)
        : e.noReaction
          ? t.push(`点击后页面无明显变化`)
          : e.domReacted && t.push(`点击后页面有更新`),
    e.dwellMs >= 1500 && t.push(`此步前停顿约 ${Math.round(e.dwellMs / 1e3)}s`),
    e.pathLength > 0 && e.moveSamples >= 3 && t.push(`光标移动到目标后点击`),
    t.join(`;`) || `常规交互`
  );
}
function ld(e, t, n = {}) {
  let r = {
      ...td,
      ...n,
    },
    i = [...e].sort((e, t) => e.timestamp - t.timestamp),
    a = [...t].sort((e, t) => e.ts - t.ts);
  return t.map((e) => {
    let t = a.findIndex((t) => t.id === e.id),
      n = t > 0 ? a[t - 1].ts : -1 / 0,
      o = t >= 0 && t < a.length - 1 ? a[t + 1].ts : 1 / 0,
      s = i.filter((t) => t.timestamp > n && t.timestamp <= e.ts),
      c = i.filter((t) => t.timestamp > e.ts && t.timestamp <= e.ts + r.settleWindowMs),
      { pathLength: l, samples: u } = sd(s),
      d = c.some(id),
      f = !d,
      p = f && o - e.ts <= r.undoWindowMs,
      m = {
        pathLength: l,
        moveSamples: u,
        dwellMs: n === -1 / 0 ? 0 : Math.max(0, e.ts - n),
        domReacted: d,
        noReaction: f,
        abandoned: p,
        stateChange: od(c),
      };
    return {
      stepId: e.id,
      features: m,
      annotation: cd(m),
    };
  });
}
var ud = `你在把"用户手动演示的一次浏览器操作"提炼成一条可复用、可重跑的技能。目标不是罗列点了哪些按钮、填了哪些字,而是读懂用户想达成什么、每个关键动作在当前页面与任务里的用意,再用意图把它讲清楚。

我会按操作顺序给你:每一步的界面动作描述、部分步骤的截图、以及少量"行为标注"(比如某步点了却没反应、疑似误触、开关切换后的状态);当某步切换了页面或标签页时,会标出该步所在页面的地址。请把每个动作放回整页和任务语义里理解它想达成什么,而不是照搬 UI 操作。

要求:
0. name:简短技能名,用中文命名(除非流程围绕英文专有名词),让用户在列表里一眼看懂;不要生成英文或拼音名。
1. prompt:一段连贯的自然语言,写清用户要完成的整体目标,以及为达成目标所做关键选择的用意;写成意图而非操作清单,让另一个 agent 读完就明白要达成什么、能面向当前页面自行完成,不必逐字复刻控件点击。把用户填入的可变值替换成 {{机器名}} 占位符。这段 prompt 是真正交给 agent 驱动执行的内容,要把执行所需的关键意图讲完整。
2. description:1~2 句话的精简概括,让"人"一眼看懂这个技能是做什么的(例如"在小红书搜索关键词并整理前 10 条笔记标题")。不要罗列步骤,不要写具体可变取值(用「中文标签」指代),不要和 prompt 重复同样的句子。
3. inputs:列出 prompt 里每个 {{占位符}} 对应的可变输入。name=英文小写下划线,label=中文标签,default=录制时原始值(不填即复现);密码/令牌类 kind 设为 secret 且 default 留空;写死不该变的值排除。
4. steps:拆成少数几条"意图要点",每条讲这一步在达成什么(用意,而非机械的"点了哪个控件"),按顺序排列;并如实反映录制到哪一步为止(它界定了目标边界)。不要写入具体的可变取值。
5. 开关/勾选类动作的方向(打开还是关闭)以该步的 [行为:…] 标注为准;标注没给出方向时不要臆断。
6. 剔除被标注为"疑似误触/点了没反应"的步骤,以及回头路。
7. notes:登录、验证码、含发送/提交等不可逆操作等前置提醒;没有就留空。
8. 如实反映录制在哪一步结束:若最后一步是取消/放弃/关闭这类"不保存就离开"的操作,就不要臆造成提交或保存。
9. 当整个流程跨越多个页面或标签页时,在 prompt 与 steps 里明确每个关键动作发生在哪个页面——以站点或页面用途指明所在页面,不要用标签页编号;让接管的 agent 知道该在对应页面完成对应动作。全程只在单一页面内完成时不必强调页面。

必须通过调用 emit_skill 工具输出结果,不要用普通文本回复。`,
  dd = {
    name: `emit_skill`,
    description: `输出蒸馏后的可复用技能(名称、以意图叙述的提示词、输入 schema、意图要点、注意事项)。`,
    parameters: {
      type: `object`,
      properties: {
        name: {
          type: `string`,
          description: `简短中文技能名`,
        },
        description: {
          type: `string`,
          description: `1~2 句话的任务精简概括,给人看(不罗列步骤、不含具体可变取值)`,
        },
        prompt: {
          type: `string`,
          description: `以用户意图叙述、带 {{name}} 占位符的可复用提示词;真正交给 agent 驱动执行的指令`,
        },
        inputs: {
          type: `array`,
          description: `每个 {{占位符}} 对应的可变输入`,
          items: {
            type: `object`,
            properties: {
              name: {
                type: `string`,
                description: `占位符机器名(英文小写下划线)`,
              },
              label: {
                type: `string`,
                description: `中文标签`,
              },
              default: {
                type: `string`,
                description: `录制时的原始值;secret 留空`,
              },
              description: {
                type: `string`,
              },
              kind: {
                type: `string`,
                enum: [`text`, `secret`],
              },
            },
            required: [`name`, `label`, `default`],
          },
        },
        steps: {
          type: `array`,
          description: `少数几条意图要点(每条讲用意,而非机械动作)`,
          items: {
            type: `object`,
            properties: {
              description: {
                type: `string`,
              },
            },
            required: [`description`],
          },
        },
        notes: {
          type: `string`,
          description: `前置条件 / 不可逆操作提醒;没有则空`,
        },
      },
      required: [`name`, `description`, `prompt`, `inputs`, `steps`],
    },
  };
function fd(e) {
  return typeof e == `string` ? e : ``;
}
function pd(e) {
  if (!e || typeof e != `object`) return null;
  let t = e,
    n = fd(t.name).trim(),
    r = fd(t.label).trim();
  if (!n) return null;
  let i = t.kind === `secret` ? `secret` : `text`,
    a = {
      name: n,
      label: r || n,
      default: i === `secret` ? `` : fd(t.default),
    },
    o = fd(t.description).trim();
  return (o && (a.description = o), i === `secret` && (a.kind = `secret`), a);
}
function md(e) {
  if (!e) return null;
  let t;
  try {
    t = JSON.parse(e);
  } catch {
    return null;
  }
  if (!t || typeof t != `object`) return null;
  let n = t,
    r = fd(n.prompt).trim();
  if (!r) return null;
  let i = Array.isArray(n.inputs) ? n.inputs.map(pd).filter((e) => e !== null) : [],
    a = Array.isArray(n.steps)
      ? n.steps
          .map((e) => ({
            description: fd(e?.description).trim(),
          }))
          .filter((e) => e.description)
      : [];
  return {
    name: fd(n.name).trim(),
    description: fd(n.description).trim(),
    prompt: r,
    inputs: i,
    steps: a,
    notes: fd(n.notes).trim(),
  };
}
