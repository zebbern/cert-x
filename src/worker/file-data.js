function DN(e) {
  return `${e}:original`;
}
function ON(e) {
  return JSON.stringify(e);
}
function kN(e) {
  try {
    let t = JSON.parse(e);
    return typeof t.name != `string` || typeof t.data != `string`
      ? null
      : {
          name: t.name,
          type: typeof t.type == `string` ? t.type : ``,
          data: t.data,
        };
  } catch {
    return null;
  }
}
async function AN(e, t) {
  let n = await transcripts.readAttachment(e, DN(t));
  return n === void 0 ? null : kN(n);
}
