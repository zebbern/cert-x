const earlierScreenshot = "[earlier screenshot omitted to save context]";
const earlierSnapshot = "[earlier snapshot omitted to save context]";
// Preserve user attachments and the last three tool screenshots for visual comparisons.
function omitOlderScreenshots(e, t = 3) {
  let n = [];
  if (
    (e.forEach((e, t) => {
      e.role !== `user` &&
        e.content.forEach((e, r) => {
          e.type === `image_url` &&
            n.push({
              message: t,
              part: r,
            });
        });
    }),
    n.length <= t)
  )
    return e;
  let r = new Set(n.slice(0, n.length - t).map((e) => `${e.message}:${e.part}`));
  return e.map((e, t) => {
    if (!e.content.some((e, n) => e.type === `image_url` && r.has(`${t}:${n}`))) return e;
    let n = e.content.map((e, n) =>
      e.type === `image_url` && r.has(`${t}:${n}`)
        ? {
            type: `text`,
            text: earlierScreenshot,
          }
        : e
    );
    return {
      ...e,
      content: n,
    };
  });
}
// Retain the newest long snapshot. The existing 20,000-character threshold
// keeps normal replies intact when the transcript contains repeated page dumps.
function omitOlderSnapshots(e, t = 1, n = 20_000) {
  let r = (e) => e.role === `tool` && e.content.some((e) => e.type === `text` && e.text.length > n),
    i = [];
  if (
    (e.forEach((e, t) => {
      r(e) && i.push(t);
    }),
    i.length <= t)
  )
    return e;
  let a = new Set(i.slice(0, i.length - t));
  return e.map((e, t) => {
    if (!a.has(t)) return e;
    let r = e.content.map((e) =>
      e.type === `text` && e.text.length > n
        ? {
            type: `text`,
            text: earlierSnapshot,
          }
        : e
    );
    return {
      ...e,
      content: r,
    };
  });
}
function EN(e) {
  let { data: t, mimeType: n, dataLength: r, ...i } = e;
  return typeof t == `string` && t.length > 0 && typeof n == `string` && n.startsWith(`image/`)
    ? {
        images: [
          {
            mimeType: n,
            data: t,
          },
        ],
        rest: i,
      }
    : {
        images: [],
        rest: e,
      };
}
