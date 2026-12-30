function YN(e) {
  const t = atob(e);
  const n = new Uint8Array(t.length);
  for (let e = 0; e < t.length; e++) n[e] = t.charCodeAt(e);
  return n;
}
async function XN(e) {
  const t = YN(e);
  const n = new Blob([t]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(n).text();
}
async function ZN(e) {
  try {
    const t = (await chrome.storage.local.get(e))[e];
    return typeof t == "string" ? await XN(t) : null;
  } catch (t) {
    console.warn("[storage] recording-bytes get failed", e, t);
    return null;
  }
}
async function QN(e, t) {
  return ZN(KN(e, t));
}
async function $N(e) {
  try {
    const t = GN(e);
    const n = (await EM()).filter((e) => e.startsWith(t));
    if (n.length > 0) {
      await chrome.storage.local.remove(n);
    }
  } catch (t) {
    console.warn("[storage] recording-bytes sweep failed", e, t);
  }
  qN.delete(e);
  JN.delete(e);
}
function eP(e, t) {
  return t[e.name] ?? e.default;
}
function tP(e, t, n) {
  let r = e;
  for (let e of t) r = r.split(`{{${e.name}}}`).join(eP(e, n));
  return r;
}
var nP = `<执行框架>
- 上面的 <recorded_steps> 是这条流程上次的做法与顺序,作为达成目标的参考计划。
- 面向当前页面达成同样的目标;页面结构变化时自行调整,不必逐字照搬上次的具体操作。
- 录制到最后一步即为目标边界——做到该处为止,不擅自补做录制之外的「提交 / 创建 / 保存 / 删除 / 支付 / 发送」等不可逆动作。
- 确需执行录制中没有的不可逆动作时,交由权限确认门处理,不要静默执行。
- 若下方有「调整」,按调整偏离;调整与录制冲突时以调整为准。
</执行框架>`;
function rP(e) {
  const t = e.trim();
  return t ? `<注意事项>(可能遇到的前置条件 / 副作用,供参考)\n${t}\n</注意事项>` : "";
}
function iP(e, t = []) {
  return e.map((e, n) => {
    let r = `${n + 1}. ${e.description}`;
    const i = e.target;
    if (!i) return r;
    const a = [];
    const o = i.accessibleName || i.label;
    if (o) {
      a.push(`「${o}」`);
    }
    if (i.elementText && i.elementText !== o && i.elementText !== i.label) {
      a.push(`文本「${i.elementText}」`);
    }
    if (i.role) {
      a.push(`role=${i.role}`);
    }
    if (i.selector) {
      a.push(`css=${i.selector}`);
    }
    if (a.length > 0) {
      r += ` [定位: ${a.join(" > ")}]`;
    }
    if (i.value !== void 0) {
      let e = i.label ? t.find((e) => e.label === i.label && e.default === i.value) : void 0,
        n = t.filter((e) => e.default !== `` && e.default === i.value),
        a = e ?? (n.length === 1 ? n[0] : void 0);
      r += a ? ` [值: {{${a.name}}}(默认 "${i.value}")]` : ` [值: "${i.value}"]`;
    }
    return r;
  }).join(`
`);
}
function aP(e, t) {
  return e.length === 0 ? "" : `<recorded_steps>\n${iP(e, t)}\n</recorded_steps>`;
}
function oP(e) {
  const t = e.trim();
  return t
    ? `<起始页>\n本流程从「${t}」开始。若当前已在该页面或同一站点的对应位置,直接继续;否则先打开它,再执行后续步骤。\n</起始页>`
    : "";
}
function sP(e) {
  const t = e.trim();
  return t
    ? `请按上述目标执行,但根据以下调整稍作修改:\n${t}\n\n注意:这只是本次执行的临时调整,不要改动原流程本身。`
    : "";
}
function cP(e) {
  return [
    tP(e.prompt, e.inputs ?? [], e.values ?? {}).trim(),
    oP(e.sourceUrl ?? ""),
    aP(e.steps, e.inputs ?? []),
    sP(e.adjustment ?? ""),
    rP(e.notes ?? ""),
    nP,
  ].filter(Boolean).join(`

`);
}
function workflowInstructions(e, t) {
  return cP({
    prompt: e.prompt,
    inputs: e.inputs,
    steps: e.steps,
    notes: e.notes,
    sourceUrl: e.sourceUrl,
    adjustment: t,
  });
}
function shadowsBuiltInSkill(e, t) {
  return e.recipe ? false : t.has(e.name.trim().toLowerCase());
}
function dP(e, t) {
  const n = t.trim().toLowerCase();
  return e.find((e) => e.origin === "recording" && !e.recipe && e.name.trim().toLowerCase() === n);
}
function fP(e) {
  return Object.fromEntries(e.map((e) => [e.name, e.default]));
}
async function pP(e) {
  try {
    await addSkill({
      name: e.name,
      description: e.description ?? e.name,
      body: e.prompt + (e.steps.length ? `\n\n${iP(e.steps, e.inputs)}` : ""),
      origin: "recording",
    });
  } catch (e) {
    console.warn("[webbridge] agent-skill mirror of the saved recording failed:", e);
  }
}
