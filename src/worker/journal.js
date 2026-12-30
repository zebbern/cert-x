async function $F(e, t) {
  if (e.type !== "tool.result") return e;
  const n = e.result.output;
  if (!Array.isArray(n) || !n.some((e) => e.type === "image_ref")) return e;
  const r = [];
  for (let e of n) {
    const n = e;
    if (n.type !== "image_ref" || typeof n.blobId != "string") {
      r.push(e);
      continue;
    }
    const i = await t(n.blobId);
    r.push(
      i === undefined
        ? {
            type: "text",
            text: earlierScreenshot,
          }
        : {
            type: "image_url",
            media:n.media,
            imageUrl: {
              url: i,
            },
          }
    );
  }
  return {
    ...e,
    result: {
      ...e.result,
      output: r,
    },
  };
}
function eI(e) {
  return `${e}:context`;
}
async function tI(e, t, n, r) {
  const i = [];
  for (let e of t)
    i.push({
      ...e,
      payload: await r(e.id),
      ...(e.kind === "selection"
        ? {
            context: await r(eI(e.id)),
          }
        : {}),
    });
  const a = jF(i);
  const o = [...a.imageParts];
  let s = MF(a.blocks);
  s += referenceText(withoutMentions(e), n);
  if (s.trim().length > 0 || o.length === 0) {
    o.push({
      type: "text",
      text: s,
    });
  }
  return o;
}
