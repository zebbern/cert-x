var sE = 0.75,
  cE = 0.4,
  lE = 0.1,
  uE = 0.045;
function dE(e, t, n) {
  let r = Math.max(e, t);
  if (r <= n || r === 0)
    return {
      width: e,
      height: t,
    };
  let i = n / r;
  return {
    width: Math.max(1, Math.round(e * i)),
    height: Math.max(1, Math.round(t * i)),
  };
}
async function fE(e, t = `image/png`, n = {}) {
  let r = n.maxLongEdge ?? 1568,
    i = n.maxBytes ?? 1e6,
    a = await createImageBitmap(
      new Blob([gE(e)], {
        type: t,
      })
    ),
    { width: o, height: s } = dE(a.width, a.height, r),
    c = new OffscreenCanvas(o, s),
    l = c.getContext(`2d`);
  if (!l) throw (a.close(), Error(`encodeClampedJpeg: 2D canvas context unavailable`));
  (l.drawImage(a, 0, 0, o, s), a.close());
  let u = sE,
    d = ``;
  for (;;) {
    let e = await c.convertToBlob({
      type: `image/jpeg`,
      quality: u,
    });
    if (((d = _E(new Uint8Array(await e.arrayBuffer()))), d.length * 0.75 <= i || u <= 0.4)) break;
    u = Math.max(cE, u - lE);
  }
  return {
    mimeType: `image/jpeg`,
    data: d,
    width: o,
    height: s,
  };
}
function pE(e) {
  let t = /^data:([^;,]+);base64,(.*)$/s.exec(e);
  return t
    ? {
        mimeType: t[1],
        data: t[2],
      }
    : null;
}
function mE(e, t) {
  return `data:${e};base64,${t}`;
}
async function hE(e, t = {}) {
  try {
    let n = pE(e);
    if (!n) return e;
    let r = await fE(n.data, n.mimeType, t);
    return mE(r.mimeType, r.data);
  } catch {
    return e;
  }
}
function gE(e) {
  let t = atob(e),
    n = new Uint8Array(t.length);
  for (let e = 0; e < t.length; e += 1) n[e] = t.charCodeAt(e);
  return n;
}
function _E(e) {
  let t = ``,
    n = 32768;
  for (let r = 0; r < e.length; r += n) t += String.fromCharCode(...e.subarray(r, r + n));
  return btoa(t);
}
function vE(e, t) {
  return Math.min(110, Math.max(34, Math.round(Math.max(e, t) * uE)));
}
function yE(e, t, n, r) {
  (e.beginPath(),
    e.arc(t, n, r, 0, Math.PI * 2),
    (e.fillStyle = `rgba(37, 99, 235, 0.18)`),
    e.fill(),
    (e.lineWidth = Math.max(3, Math.round(r * 0.14))),
    (e.strokeStyle = `rgba(37, 99, 235, 0.95)`),
    e.stroke());
}
async function bE(e, t, n, r, i) {
  if (n == null || r == null) return e;
  try {
    let a = await createImageBitmap(
        new Blob([gE(e)], {
          type: t,
        })
      ),
      o = new OffscreenCanvas(a.width, a.height),
      s = o.getContext(`2d`);
    if (!s) return (a.close(), e);
    s.drawImage(a, 0, 0);
    let c = i && i > 0 ? a.width / i : 1;
    (yE(s, n * c, r * c, vE(a.width, a.height)), a.close());
    let l = await o.convertToBlob({
      type: `image/png`,
    });
    return _E(new Uint8Array(await l.arrayBuffer()));
  } catch {
    return e;
  }
}
var xE = 0.72;
async function SE(e, t, n, r, i) {
  if (n == null || r == null) return null;
  try {
    let a = await createImageBitmap(
        new Blob([gE(e)], {
          type: t,
        })
      ),
      o = i && i > 0 ? a.width / i : 1,
      s = n * o,
      c = r * o,
      l = Math.min(a.width, Math.round(720 * o)),
      u = Math.min(a.height, Math.round(460 * o)),
      d = Math.max(0, Math.min(Math.round(s - l * xE), a.width - l)),
      f = Math.max(0, Math.min(Math.round(c - u / 2), a.height - u)),
      p = new OffscreenCanvas(l, u),
      m = p.getContext(`2d`);
    if (!m) return (a.close(), null);
    (m.drawImage(a, d, f, l, u, 0, 0, l, u), yE(m, s - d, c - f, vE(a.width, a.height)), a.close());
    let h = await p.convertToBlob({
      type: `image/png`,
    });
    return _E(new Uint8Array(await h.arrayBuffer()));
  } catch {
    return null;
  }
}
