var fO = (e, t) => `att:${e}:${t}`,
  pO = (e) => `att:${e}:`;
async function mO(e, t) {
  try {
    let n = fO(e, t),
      r = (await chrome.storage.session.get(n))[n];
    return typeof r == `string` ? r : null;
  } catch (n) {
    return (console.warn(`[storage] attachment bytes get failed`, e, t, n), null);
  }
}
async function hO(e, t) {
  try {
    await chrome.storage.session.remove(fO(e, t));
  } catch (n) {
    console.warn(`[storage] attachment bytes delete failed`, e, t, n);
  }
}
async function gO(e) {
  try {
    let t = pO(e),
      n = (await mo(chrome.storage.session)).filter((e) => e.startsWith(t));
    n.length > 0 && (await chrome.storage.session.remove(n));
  } catch (t) {
    console.warn(`[storage] attachment bytes sweep failed`, e, t);
  }
}
var _O = (e) => `q:${e}`;
function vO(e) {
  return e.imageUrl === void 0 && e.text === void 0;
}
function yO(e) {
  return {
    id: e.id,
    kind: e.kind,
    ...(e.fileName
      ? {
          fileName: e.fileName,
        }
      : {}),
    ...(e.mimeType
      ? {
          mimeType: e.mimeType,
        }
      : {}),
    ...(e.source
      ? {
          source: e.source,
        }
      : {}),
    ...(e.fileSize == null
      ? {}
      : {
          fileSize: e.fileSize,
        }),
    size: (e.imageUrl ?? e.text ?? ``).length,
  };
}
async function bO(e, t) {
  return Promise.all(
    t.map(async (t) => {
      if (!vO(t)) return t;
      let n = await mO(e, t.id),
        r = {
          id: t.id,
          kind: t.kind,
          ...(t.fileName
            ? {
                fileName: t.fileName,
              }
            : {}),
          ...(t.mimeType
            ? {
                mimeType: t.mimeType,
              }
            : {}),
          ...(t.source
            ? {
                source: t.source,
              }
            : {}),
          ...(t.fileSize == null
            ? {}
            : {
                fileSize: t.fileSize,
              }),
        };
      return n == null
        ? (console.warn(`[queued-messages] staged bytes missing for`, t.id), r)
        : t.kind === `image`
          ? {
              ...r,
              imageUrl: n,
            }
          : {
              ...r,
              text: n,
            };
    })
  );
}
async function xO(e) {
  try {
    let t = _O(e),
      n = (await chrome.storage.session.get(t))[t];
    return Array.isArray(n) ? n : [];
  } catch (t) {
    return (console.warn(`[storage] queued-messages load failed`, e, t), []);
  }
}
async function SO(e, t) {
  try {
    let n = t.map((e) => ({
      ...e,
      ...(e.attachments
        ? {
            attachments: e.attachments.map((e) => (vO(e) ? e : yO(e))),
          }
        : {}),
    }));
    await updateStorage(`session`, _O(e), {
      merge: () => n,
    });
  } catch (t) {
    (console.warn(`[queued-messages] save failed`, e, t), Be(t));
  }
}
async function CO(e) {
  try {
    await chrome.storage.session.remove(_O(e));
  } catch (t) {
    console.warn(`[storage] queued-messages clear failed`, e, t);
  }
}
var wO = (e) => `vs:${e}`;
async function TO(e) {
  try {
    await chrome.storage.session.remove(wO(e));
  } catch (t) {
    console.warn(`[storage] viewstate clear failed`, e, t);
  }
}
var EO = `recordings`;
function DO(e) {
  if (!e || typeof e != `object`) return !1;
  let t = e;
  return (
    typeof t.id == `string` &&
    typeof t.prompt == `string` &&
    Array.isArray(t.inputs) &&
    Array.isArray(t.steps)
  );
}
function OO(e) {
  return Array.isArray(e)
    ? e
        .filter(DO)
        .slice()
        .sort((e, t) => t.createdAt - e.createdAt)
    : [];
}
async function kO() {
  try {
    return OO((await chrome.storage.local.get(EO))[EO]);
  } catch (e) {
    return (console.warn(`[storage] recordings load failed`, e), []);
  }
}
var AO = `<执行框架>
- 上面的 <recorded_steps> 是这条流程上次的做法与顺序,作为达成目标的参考计划。
- 面向当前页面达成同样的目标;页面结构变化时自行调整,不必逐字照搬上次的具体操作。
- 录制到最后一步即为目标边界——做到该处为止,不擅自补做录制之外的「提交 / 创建 / 保存 / 删除 / 支付 / 发送」等不可逆动作。
- 确需执行录制中没有的不可逆动作时,交由权限确认门处理,不要静默执行。
- 若下方有「调整」,按调整偏离;调整与录制冲突时以调整为准。
</执行框架>`;
function jO(e) {
  let t = e.trim();
  return t ? `<注意事项>(可能遇到的前置条件 / 副作用,供参考)\n${t}\n</注意事项>` : ``;
}
function MO(e, t = []) {
  return e.map((e, n) => {
    let r = `${n + 1}. ${e.description}`,
      i = e.target;
    if (!i) return r;
    let a = [],
      o = i.accessibleName || i.label;
    if (
      (o && a.push(`「${o}」`),
      i.elementText && i.elementText !== o && i.elementText !== i.label && a.push(`文本「${i.elementText}」`),
      i.role && a.push(`role=${i.role}`),
      i.selector && a.push(`css=${i.selector}`),
      a.length > 0 && (r += ` [定位: ${a.join(` > `)}]`),
      i.value !== void 0)
    ) {
      let e = i.label ? t.find((e) => e.label === i.label && e.default === i.value) : void 0,
        n = t.filter((e) => e.default !== `` && e.default === i.value),
        a = e ?? (n.length === 1 ? n[0] : void 0);
      r += a ? ` [值: {{${a.name}}}(默认 "${i.value}")]` : ` [值: "${i.value}"]`;
    }
    return r;
  }).join(`
`);
}
function NO(e, t) {
  return e.length === 0 ? `` : `<recorded_steps>\n${MO(e, t)}\n</recorded_steps>`;
}
function PO(e) {
  let t = e.trim();
  return t
    ? `<起始页>\n本流程从「${t}」开始。若当前已在该页面或同一站点的对应位置,直接继续;否则先打开它,再执行后续步骤。\n</起始页>`
    : ``;
}
function FO(e) {
  let t = e.trim();
  return t
    ? `请按上述目标执行,但根据以下调整稍作修改:\n${t}\n\n注意:这只是本次执行的临时调整,不要改动原流程本身。`
    : ``;
}
function IO(e) {
  return [
    Xu(e.prompt, e.inputs ?? [], e.values ?? {}).trim(),
    PO(e.sourceUrl ?? ``),
    NO(e.steps, e.inputs ?? []),
    FO(e.adjustment ?? ``),
    jO(e.notes ?? ``),
    AO,
  ].filter(Boolean).join(`

`);
}
function LO(e, t) {
  return {
    seed: IO({
      prompt: t.prompt?.trim() || e.prompt,
      inputs: e.inputs,
      values: t.inputValues,
      steps: e.steps,
      notes: e.notes,
      sourceUrl: e.sourceUrl,
      adjustment: t.adjustment,
    }),
  };
}
