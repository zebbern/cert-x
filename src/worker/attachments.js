var AF = {
  kind: `user`,
};
function jF(e) {
  let t = [],
    n = [];
  for (let r of e)
    if (r.kind === `image`)
      (r.payload &&
        t.push({
          type: `image_url`,
          imageUrl: {
            url: r.payload,
          },
        }),
        n.push(`[Image: ${r.fileName ?? `image`}${PF(r)}]`));
    else if (r.kind === `selection`) {
      if (!r.payload) continue;
      let e = r.source?.url ? ` — ${NF(r.source.url)}` : ``,
        t = r.source?.title ? `"${r.source.title}"` : `page`,
        i =
          r.context?.includes(`⟦`) === !0
            ? `[Page text around the selection, which is marked ⟦…⟧ (the marks are not part of the page — leave them out when quoting)]`
            : `[Page text around the selection]`,
        a = r.context && UP(r.context).trim() !== r.payload.trim() ? `\n\n${i}\n${r.context}` : ``;
      n.push(`[Selected from ${t}${e}]\n${r.payload}${a}`);
    } else {
      let e = r.payload ? `\n${r.payload}` : ``;
      n.push(`[File: ${r.fileName ?? `file`}${PF(r)}]${e}`);
    }
  return {
    imageParts: t,
    blocks: n,
  };
}
function MF(e) {
  return e.length === 0
    ? ``
    : `<context>\n${e.join(`

`)}\n</context>\n\n`;
}
function NF(e) {
  try {
    return decodeURI(e);
  } catch {
    return e;
  }
}
function PF(e) {
  let t = [e.mimeType || null, e.fileSize == null ? null : `${e.fileSize} bytes`]
    .filter((e) => e !== null)
    .join(`, `);
  return ` | attachment_id: ${e.id}${t ? ` | ${t}` : ``}`;
}
function messagesFromTimeline(e) {
  return LF(IF(e));
}
function IF(e) {
  let t = [];
  for (let n of e)
    if (n.kind === `user`) {
      let e = jF(
          (n.attachments ?? []).map((e) => ({
            ...e,
            payload: e.kind === `image` ? e.imageUrl : e.text,
          }))
        ),
        r = [...e.imageParts],
        i = MF(e.blocks);
      ((i += withoutMentions(n.text)),
        (i.trim().length > 0 || r.length === 0) &&
          r.push({
            type: `text`,
            text: i,
          }),
        t.push({
          role: `user`,
          content: r,
          toolCalls: [],
          origin: n.origin ?? AF,
        }));
    } else
      n.kind === `assistant` && n.text.length > 0
        ? t.push({
            role: `assistant`,
            content: [
              {
                type: `text`,
                text: n.text,
              },
            ],
            toolCalls: [],
          })
        : n.kind === `compaction` &&
          t.push({
            role: `user`,
            content: [
              {
                type: `text`,
                text: contextSummary(n.summary),
              },
            ],
            toolCalls: [],
            origin: {
              kind: `compaction_summary`,
            },
          });
  return t;
}
function LF(e) {
  let t = -1;
  for (let n = e.length - 1; n >= 0; n--)
    if (e[n].origin?.kind === `compaction_summary`) {
      t = n;
      break;
    }
  if (t === -1) return e;
  let n = e.slice(0, t),
    r = e[t],
    i = e.slice(t + 1),
    a = fitUserMessages(userMessages(n)),
    o = a.elided
      ? {
          role: `user`,
          content: [
            {
              type: `text`,
              text: omissionNotice(a.omittedTokens),
            },
          ],
          toolCalls: [],
          origin: {
            kind: `injection`,
            variant: elisionMarker,
          },
        }
      : null;
  return [...(o === null ? [...a.head, ...a.tail] : [...a.head, o, ...a.tail]), r, ...i];
}
function RF(e, t) {
  for (let n = e.length - 1; n >= 0; --n)
    if (e[n].kind === `user`) {
      let r = e.slice();
      return (
        (r[n] = {
          ...e[n],
          text: t,
        }),
        r
      );
    }
  return e;
}
