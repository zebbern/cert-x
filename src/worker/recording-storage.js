var Jo = `rec:`,
  Yo = (e) => `rec:${e}:`,
  Xo = (e, t) => `${Yo(e)}shot:${t}`,
  Zo = (e) => `${Yo(e)}rrweb:`,
  Qo = (e, t, n) => `${Zo(e)}${t}:${String(n).padStart(6, `0`)}`,
  $o = (e) => {
    if (!e.startsWith(Jo)) return null;
    let t = e.slice(4),
      n = t.indexOf(`:`);
    return n > 0 ? t.slice(0, n) : null;
  },
  es = 300 * 1024 * 1024,
  ts = new Map(),
  ns = new Set(),
  rs = null;
function is(e) {
  rs = e;
}
function as(e, t) {
  t < es || ns.has(e) || (ns.add(e), rs?.(e));
}
function os(e, t) {
  let n = $o(e);
  if (!n) return;
  let r = (ts.get(n) ?? 0) + t;
  (ts.set(n, r), as(n, r));
}
async function restoreRecordingBytes(e) {
  try {
    let t = Yo(e),
      n = (await ho()).filter((e) => e.startsWith(t));
    if (n.length === 0) return;
    let r = await chrome.storage.local.getBytesInUse(n);
    (ts.set(e, r), as(e, r));
  } catch (t) {
    console.warn(`[storage] recording-bytes usage rebuild failed`, e, t);
  }
}
function cs(e) {
  let t = ``,
    n = 32768;
  for (let r = 0; r < e.length; r += n) t += String.fromCharCode(...e.subarray(r, r + n));
  return btoa(t);
}
function ls(e) {
  let t = atob(e),
    n = new Uint8Array(t.length);
  for (let e = 0; e < t.length; e++) n[e] = t.charCodeAt(e);
  return n;
}
async function us(e) {
  let t = new Blob([e]).stream().pipeThrough(new CompressionStream(`gzip`)),
    n = await new Response(t).arrayBuffer();
  return cs(new Uint8Array(n));
}
async function ds(e) {
  let t = ls(e),
    n = new Blob([t]).stream().pipeThrough(new DecompressionStream(`gzip`));
  return new Response(n).text();
}
async function fs(e, t) {
  try {
    let n = await us(t);
    (await chrome.storage.local.set({
      [e]: n,
    }),
      os(e, n.length));
  } catch (t) {
    console.warn(`[storage] recording-bytes put failed`, e, t);
  }
}
async function ps(e) {
  try {
    let t = (await chrome.storage.local.get(e))[e];
    return typeof t == `string` ? await ds(t) : null;
  } catch (t) {
    return (console.warn(`[storage] recording-bytes get failed`, e, t), null);
  }
}
async function ms(e, t, n) {
  await fs(Xo(e, t), n);
}
async function hs(e, t) {
  return ps(Xo(e, t));
}
async function gs(e, t, n, r) {
  await fs(Qo(e, t, n), r);
}
async function _s(e) {
  try {
    let t = Zo(e),
      n = (await ho()).filter((e) => e.startsWith(t)),
      r = await chrome.storage.local.get(n);
    return (
      await Promise.all(
        n.map(async (e) => {
          let [n, i] = e.slice(t.length).split(`:`),
            a = r[e];
          if (typeof a != `string`) return null;
          let o = await ds(a).catch(() => null);
          return o == null
            ? null
            : {
                tabHandle: Number(n) || 0,
                seq: Number(i) || 0,
                json: o,
              };
        })
      )
    )
      .filter((e) => e !== null)
      .sort((e, t) => e.tabHandle - t.tabHandle || e.seq - t.seq);
  } catch (t) {
    return (console.warn(`[storage] recording-bytes loadRrwebChunks failed`, e, t), []);
  }
}
async function vs(e) {
  try {
    let t = Yo(e),
      n = (await ho()).filter((e) => e.startsWith(t));
    n.length > 0 && (await chrome.storage.local.remove(n));
  } catch (t) {
    console.warn(`[storage] recording-bytes sweep failed`, e, t);
  }
  (ts.delete(e), ns.delete(e));
}
async function pruneRecordingData() {
  try {
    let [e, t] = await Promise.all([readRecordingState(), readRecordingReview()]),
      n = [];
    (e && n.push(Yo(e.sessionName)), t?.session && n.push(Yo(t.session)));
    let r = (await ho()).filter((e) => e.startsWith(Jo) && !n.some((t) => e.startsWith(t)));
    r.length > 0 && (await chrome.storage.local.remove(r));
  } catch (e) {
    console.warn(`[storage] recording-bytes orphan sweep failed`, e);
  }
}
