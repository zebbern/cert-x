function rF(e, t, n) {
  const r = Math.max(e, t);
  if (r <= n || r === 0)
    return {
      width: e,
      height: t,
    };
  const i = n / r;
  return {
    width: Math.max(1, Math.round(e * i)),
    height: Math.max(1, Math.round(t * i)),
  };
}
async function iF(e, t = "image/png", n = {}) {
  const r = n.maxLongEdge ?? 1568;
  const i = n.maxBytes ?? 1e6;
  const a = await createImageBitmap(
    new Blob([oF(e)], {
      type: t,
    })
  );
  const { width: o, height: s } = rF(a.width, a.height, r);
  const c = new OffscreenCanvas(o, s);
  const l = c.getContext("2d");
  if (!l) throw (a.close(), Error("encodeClampedJpeg: 2D canvas context unavailable"));
  l.drawImage(a, 0, 0, o, s);
  a.close();
  let u = eF;
  let d = "";
  for (;;) {
    const e = await c.convertToBlob({
      type: "image/jpeg",
      quality: u,
    });
    d = sF(new Uint8Array(await e.arrayBuffer()));
    if (d.length * 0.75 <= i || u <= 0.4) break;
    u = Math.max(tF, u - nF);
  }
  return {
    mimeType: "image/jpeg",
    data: d,
    width: o,
    height: s,
  };
}
function aF(e) {
  const t = /^data:([^;,]+);base64,(.*)$/s.exec(e);
  return t
    ? {
        mimeType: t[1],
        data: t[2],
      }
    : null;
}
function oF(e) {
  const t = atob(e);
  const n = new Uint8Array(t.length);
  for (let e = 0; e < t.length; e += 1) n[e] = t.charCodeAt(e);
  return n;
}
function sF(e) {
  let t = "";
  const n = 32768;
  for (let r = 0; r < e.length; r += n) t += String.fromCharCode(...e.subarray(r, r + n));
  return btoa(t);
}
