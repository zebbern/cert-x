function exportMessages(e, t) {
  const n = [];
  const cutOff = kiCutOffReplies(e);
  for (let t of e)
    if (t.kind === "user")
      n.push({
        id: t.id,
        user: t,
        answers: [],
        complete: true,
      });
    else if (t.kind === "assistant") {
      const e = t.text.trim();
      if (e) {
        n[n.length - 1]?.answers.push(e);
      }
      if (n.length && cutOff.has(t.id)) n[n.length - 1].cutOff = true;
    }
  const r = n[n.length - 1];
  if (t && r) {
    r.complete = false;
  }
  return n;
}
function qw(e, t, n) {
  return e.filter((e) => t.has(e.id)).map((e) => Zw(e, n)).join(`

---

`);
}
function Jw(e, t, n) {
  return `# ${rT(e)}\n\n> ${n.exportedAt} · ${n.aiDisclaimer}\n\n${t}\n`;
}
function Yw(e, t) {
  const n =
    rT(e)
      .replace(/[\\/:*?"<>|]/g, "_")
      .slice(0, 60)
      .trim() || "cert-x";
  const r = (e) => String(e).padStart(2, "0");
  return `${n}-${`${t.getFullYear()}${r(t.getMonth() + 1)}${r(t.getDate())}-${r(t.getHours())}${r(t.getMinutes())}`}.md`;
}
function Xw(e) {
  const t =
    $w(e.user, false)
      .split(
        `
`
      )
      .find((e) => e.trim())
      ?.trim() ?? "";
  return t.length > Gw ? `${t.slice(0, Gw)}…` : t;
}
function Zw(e, t) {
  const n = $w(e.user, true).trim();
  const r = Xw(e);
  const i = [`## ${r || "…"}`];
  if (e.cutOff) i.push("> " + t.cutOff);
  if (n && n !== r) {
    i.push(n);
  }
  for (let n of e.user.attachments ?? []) {
    const e = tT(n, t);
    if (e) {
      i.push(e);
    }
  }
  i.push(...e.answers.map(Qw));
  return i.join(`

`);
}
function Qw(e) {
  let t = null;
  return e
    .split(
      `
`
    )
    .map((e) => {
      const n = /^\s{0,3}(`{3,}|~{3,})/.exec(e);
      if (n) {
        const r = n[1];
        if (t === null) {
          t = r[0].repeat(r.length);
        } else {
          if (r[0] === t[0] && r.length >= t.length) {
            t = null;
          }
        }
        return e;
      }
      return t === null
        ? e.replace(
            /^(\s{0,3})(#{1,6})(?=\s|$)/,
            (e, t, n) => `${t}${"#".repeat(Math.min(6, n.length + 2))}`
          )
        : e;
    }).join(`
`);
}
function $w(e, t) {
  const n = e.mentionedTabs ?? [];
  let r = 0;
  let i = "";
  for (let a of e.text)
    if (a === "￼") {
      const e = n[r];
      r += 1;
      if (e) {
        i += t ? eT(e) : `@${e.title}`;
      }
    } else i += a;
  return i;
}
function eT(e) {
  return e.url ? `@[${nT(e.title)}](${e.url})` : `@${e.title}`;
}
function tT(e, t) {
  if (e.kind === "selection") {
    const n = e.text?.trim();
    if (!n) return null;
    const r = n
      .split(
        `
`
      )
      .map((e) => (e.trim() ? `> ${e}` : ">")).join(`
`);
    const i = e.source;
    if (!i?.url && !i?.title) return r;
    const a = nT(i.title || i.url || "");
    const o = i.url ? `[${a}](${i.url})` : a;
    return `${r}\n>\n> ${t.source}${o}`;
  }
  return `[${e.kind === "image" ? t.image : t.file}: ${e.fileName ?? "—"}]`;
}
function nT(e) {
  return e.replace(/[[\]]/g, (e) => `\\${e}`);
}
function rT(e) {
  return e.replace(/\s+/g, " ").trim();
}
