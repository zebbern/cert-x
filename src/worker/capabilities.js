function Pu(e) {
  return e === unknownCapability
    ? !0
    : !e.image_in &&
        !e.video_in &&
        !e.audio_in &&
        !e.thinking &&
        !e.tool_use &&
        e.dynamically_loaded_tools !== !0 &&
        e.max_context_tokens === 0;
}
var Fu = new Set([`snapshot`, `screenshot`, `network`, `list_tabs`, `find_tab`]),
  Iu = new Set([`await_user_action`]);
function Lu(e, t = 200) {
  return e.length > t ? `${e.slice(0, t)}…` : e;
}
function Ru(e) {
  if (e == null) return ``;
  if (typeof e != `object`) return Lu(String(e));
  let t = [];
  for (let [n, r] of Object.entries(e)) {
    if (r == null || r === ``) continue;
    let e = Lu(typeof r == `string` ? r : JSON.stringify(r));
    t.push(`${n}=${e}`);
  }
  return t.join(`, `);
}
function zu(e, t) {
  return e.status === `error` || e.isError
    ? ` ${k(t, `transcript.failed`)}`
    : e.status === `success`
      ? ` ${k(t, `transcript.ok`)}`
      : ``;
}
function Bu(e, t = A()) {
  let n = [];
  for (let r of e)
    switch (r.kind) {
      case `user`: {
        let e = r.text.trim();
        e && n.push(`${k(t, `transcript.user`)}: ${e}`);
        break;
      }
      case `assistant`: {
        let e = r.text.trim();
        e && n.push(`${k(t, `transcript.assistant`)}: ${e}`);
        break;
      }
      case `reasoning`: {
        let e = r.text.trim();
        e && n.push(`${k(t, `transcript.thinking`)}: ${e}`);
        break;
      }
      case `tool`: {
        if (Fu.has(r.name)) break;
        let e = Ru(r.args);
        if (Iu.has(r.name)) {
          n.push(`${k(t, `transcript.env`)} 等待用户操作(如登录/验证码/人工接管)${e ? `: ${e}` : ``}`);
          break;
        }
        n.push(`${k(t, `transcript.tool`)} ${r.name}(${e})${zu(r, t)}`);
        break;
      }
      case `permission`:
        n.push(`${k(t, `transcript.env`)} 权限确认: ${r.request.toolName}(${r.request.domain})`);
        break;
      case `handoff`:
        n.push(`${k(t, `transcript.env`)} 人工接管(登录/验证码等): ${r.request.reason ?? ``}`.trimEnd());
        break;
      default:
        break;
    }
  return n.join(`
`);
}
function Vu(e) {
  return e.some((e) => e.kind === `tool` && !Fu.has(e.name) && !Iu.has(e.name));
}
function Hu(e) {
  for (let t of e) {
    if (t.kind !== `tool` || t.name !== `navigate`) continue;
    let e = t.args?.url;
    if (typeof e == `string` && e) return e;
  }
}
function Uu(e, t = 6) {
  let n = [],
    r = null;
  for (let i of e)
    if (i.kind === `tool`) {
      if (Fu.has(i.name)) {
        let e = i.images?.[i.images.length - 1];
        e && (r = e);
        continue;
      }
      if (!Iu.has(i.name) && r && (n.push(r), (r = null), n.length >= t)) break;
    }
  return n;
}
var Wu = `你在把一段"AI 助手自主完成任务的对话记录"改写成一条可复用、可重新执行的技能。

这段记录里夹杂着助手的思考、工具调用(带成功/失败标记)、以及登录/验证码/权限等环境性事件。请提炼出"为达成目标实际走通的干净路径"。

规则:
- 只描述达成目标的成功路径。剔除所有标记 [失败] 的步骤、回头路、被放弃的尝试,以及纯粹查看页面的动作。
- 如果记录里包含把子任务委派给另一个 agent 的调用,把那个子任务真正要做的事并入计划(回放时需要复现)。
- 忽略登录、验证码、人工接管等环境性等待,以及权限确认——不要写进 <task>,而是作为"条件式前置提醒"汇总到 <notes>(例如"可能需要登录 X"、"含发送/发布等不可逆操作")。
- <task> 写成连贯的一段话或少量短句,描述从哪里开始、依次做什么、目标是什么;不要输出带编号的步骤清单,不要照抄 @ref 之类的临时标识。
- 抓住语义意图而非具体取值;具体值(关键词、数字、日期等)可保留为示例,但描述要能复用。
- 额外给这条技能起一个简短名称放进 <name>;名称用中文(除非是围绕英文专有名词的流程),让用户在列表里一眼看懂,不要生成英文或拼音名。
- <description> 写 1~2 句话的任务精简概括,让用户一眼看懂这个技能是做什么的;不要罗列步骤,不要和 <task> 重复同样的句子。

输出格式(严格遵守,不要解释):
<name>简短中文技能名</name>
<description>1~2 句话的任务精简概括</description>
<task>可复用的干净计划</task>
<notes>
- 可能需要登录 X
- 含发送/发布等不可逆操作
</notes>

若没有需要提醒的前置条件,<notes> 留空即可。`;
function Gu(e) {
  return [
    `以下是 AI 助手自主完成任务的对话记录:`,
    ``,
    e,
    ``,
    `请按系统消息的规则输出 <name>、<description>、<task> 和 <notes>。`,
  ].join(`
`);
}
