function Cr() {
  for (let [e, t] of xr) (t.expires <= Date.now() || le(t.tabId) !== t.generation) && xr.delete(e);
}
function wr(e, t, n, r, i) {
  let a = Math.min(n + r, e.text.length),
    o = (t) =>
      t > 0 &&
      t < e.text.length &&
      /[\uD800-\uDBFF]/.test(e.text[t - 1]) &&
      /[\uDC00-\uDFFF]/.test(e.text[t]);
  if (o(n)) throw Sr();
  if ((o(a) && a--, a === n && a < e.text.length))
    throw Error(`snapshot: max_chars is too small for the next Unicode character; use at least 2.`);
  return {
    url: e.url,
    title: e.title,
    tree_text: e.text.slice(n, a),
    ...(e.filter
      ? {
          filter: e.filter,
        }
      : {}),
    ...(e.scope
      ? {
          scope: e.scope,
        }
      : {}),
    ref_policy: `stable-node`,
    ...(i
      ? {
          continued: !0,
        }
      : {}),
    ...(a < e.text.length
      ? {
          truncated: !0,
          next_cursor: `${t}:${a}`,
          note: `More text remains. Call snapshot with format:"aria", cursor:next_cursor and optional max_chars to continue this saved observation. Chunks may split a line; concatenate tree_text without adding separators. Use find(query) and snapshot(ref) for a fresh focused read.`,
        }
      : {}),
  };
}
function Tr(e, t, n, r) {
  Cr();
  let i = ue(e),
    a = le(e);
  if (!i || !a) throw Sr();
  let o = {
    tabId: e,
    document: i,
    generation: a,
    text: t,
    ...r,
    expires: Date.now() + br,
  };
  if (t.length <= n) return wr(o, ``, 0, n, !1);
  if (t.length > 4e6)
    throw Error(
      `snapshot: observation exceeds the 4000000-character storage limit. Use find(query), then snapshot(ref) to narrow the read.`
    );
  let s = crypto.randomUUID(),
    c = [...xr.values()].reduce((e, t) => e + t.text.length, 0);
  for (; xr.size >= yr || c + t.length > vr;) {
    let e = xr.keys().next().value;
    ((c -= xr.get(e).text.length), xr.delete(e));
  }
  return (xr.set(s, o), wr(o, s, 0, n, !1));
}
async function Er(e, t, n) {
  Cr();
  let r = /^([0-9a-f-]{36}):([1-9][0-9]*)$/.exec(t),
    i = r ? xr.get(r[1]) : void 0,
    a = r ? Number(r[2]) : NaN;
  if (!i || i.tabId !== e || !Number.isSafeInteger(a) || a >= i.text.length) throw Sr();
  try {
    if ((await on(e, i.document), le(e) !== i.generation || i.expires <= Date.now())) throw Sr();
  } catch {
    throw (xr.delete(r[1]), Sr());
  }
  return wr(i, r[1], a, n, !0);
}
var Dr = class {
  name = `snapshot`;
  async execute(e) {
    let t = e.format ?? `json`;
    if (t !== `json` && t !== `aria`)
      throw Error(`snapshot: unknown format "${String(t)}" — use "aria" for text, or leave it out for JSON.`);
    if (e.interactive !== void 0 && typeof e.interactive != `boolean`)
      throw Error(`snapshot: interactive must be a boolean when provided.`);
    if (
      t === `aria` &&
      Object.prototype.hasOwnProperty.call(e, `ref`) &&
      (typeof e.ref != `string` || e.ref.trim().length === 0)
    )
      throw Error(`snapshot: ref must be a non-empty string when provided.`);
    if (e.target !== void 0 && !ir(e.target)) throw Error(`snapshot: target must be a semantic locator`);
    if (e.target !== void 0 && e.ref !== void 0) throw Error(`snapshot: target and ref cannot be combined`);
    let n = Object.prototype.hasOwnProperty.call(e, `cursor`);
    if (n) {
      if (t !== `aria`) throw Error(`snapshot: cursor is supported only with format "aria".`);
      if (typeof e.cursor != `string` || !e.cursor.trim())
        throw Error(`snapshot: cursor must be a non-empty string.`);
      if (Object.prototype.hasOwnProperty.call(e, `ref`) || e.target !== void 0)
        throw Error(`snapshot: cursor cannot be combined with ref or target.`);
    }
    let r = e.max_chars;
    if (r !== void 0) {
      if (t !== `aria`) throw Error(`snapshot: max_chars is supported only with format "aria".`);
      if (typeof r != `number` || !Number.isInteger(r) || r < 1 || r > 6e4)
        throw Error(`snapshot: max_chars must be an integer from 1 to 60000.`);
    }
    let i = await D(e._tabId),
      a = i.id;
    if ((await T(i.id), n)) return Er(a, e.cursor, r ?? 6e4);
    let o;
    if (ir(e.target)) {
      let { node: t } = await E(a, `DOM.describeNode`, {
        objectId: await mr(a, e.target, `snapshot`),
      });
      if (((o = t?.backendNodeId), o == null)) throw Error(`snapshot: target has no DOM node`);
    }
    return sn(a, async (n, s) => {
      let c = typeof e.ref == `string` ? e.ref : ``,
        l = o;
      if (c) {
        let e = pe(a, c);
        if (!e) throw Error(`snapshot: unknown or expired ref "${c}". Read the page again.`);
        l = e.backendDOMNodeId;
      }
      let u;
      if (l != null) {
        let e = n.find((e) => e.backendDOMNodeId === l);
        if (!e) throw Error(`snapshot: ref "${c}" is no longer on the page; run snapshot again.`);
        u = e.nodeId;
      }
      if (t === `aria`) {
        let { text: t, truncated: o } = Mn(n, {
          tabId: a,
          rootNodeId: u,
          maxChars: _r + 1,
          interactiveOnly: e.interactive === !0,
        });
        if (o || t.length > 4e6)
          throw Error(
            `snapshot: observation exceeds the 4000000-character storage limit. Use find(query), then snapshot(ref) to narrow the read.`
          );
        return Tr(a, t, r ?? 6e4, {
          url: i.url,
          title: i.title,
          ...(e.interactive === !0
            ? {
                filter: `interactive`,
              }
            : {}),
          ...(e.target === void 0
            ? {}
            : {
                scope: `target`,
              }),
        });
      }
      let { tree: d, truncated: f } = Tn(n, {
          rootNodeId: u,
          interactiveOnly: e.interactive === !0,
          tabId: a,
        }),
        p = 0;
      if (l == null)
        try {
          let e = await Fn(a, Or(a, d), s);
          (d.push(...e.entries), (p = e.omitted));
        } catch {}
      let m = [],
        h = 0;
      if (l == null)
        try {
          let e = await Zn(a);
          for (let t of e.frames)
            m.push({
              frame: t.handle,
              url: t.url.slice(0, 200),
              ...(t.offscreen
                ? {
                    offscreen: !0,
                  }
                : {}),
              ...(t.title
                ? {
                    title: t.title.slice(0, 80),
                  }
                : {}),
              size: t.box ? `${t.box.w}×${t.box.h}` : `unknown`,
              ...(t.viewer
                ? {
                    viewer: t.viewer,
                  }
                : {}),
              ...(t.chars > 0
                ? {
                    chars: t.chars,
                  }
                : {}),
              ...(t.interactive > 0
                ? {
                    interactive: t.interactive,
                  }
                : {}),
              ...(t.unreadable
                ? {
                    unreadable: !0,
                  }
                : {}),
            });
          h = e.omitted;
        } catch {}
      return {
        url: i.url,
        title: i.title,
        tree: d,
        ...(e.interactive === !0
          ? {
              filter: `interactive`,
            }
          : {}),
        ...(e.target === void 0
          ? {}
          : {
              scope: `target`,
            }),
        ...(m.length > 0
          ? {
              frames: m,
              framesNote: `These frames are separate documents — their content is NOT in the tree above. Read one with read_page(frame:"#f1").`,
              ...(h > 0
                ? {
                    framesOmitted: h,
                  }
                : {}),
            }
          : {}),
        ...(p > 0
          ? {
              fileInputsOmitted: p,
            }
          : {}),
        ...(f
          ? {
              truncated: !0,
              note: `Output was truncated to fit context. A "collapsed" element carries a ref — call snapshot with that ref to read just that part.`,
            }
          : {}),
      };
    });
  }
};
function Or(e, t) {
  let n = new Set(),
    r = (t) => {
      for (let i of t) {
        let t = i;
        if (t.ref) {
          let r = pe(e, t.ref);
          r && n.add(r.backendDOMNodeId);
        }
        t.children && r(t.children);
      }
    };
  return (r(t), n);
}
function kr() {
  let e = document.scrollingElement || document.documentElement;
  if (e && e.scrollHeight > e.clientHeight + 1) return e;
  let t = null,
    n = 0;
  for (let e of document.querySelectorAll(`*`)) {
    if (e.scrollHeight <= e.clientHeight + 100) continue;
    let r = e.getBoundingClientRect();
    if (r.height < 150 || r.width < 200 || r.bottom <= 0 || r.top >= window.innerHeight) continue;
    let i = r.width * r.height;
    i > n && ((n = i), (t = e));
  }
  return t || e;
}
var Ar = `
  const __wbFindScrollRoot = ${kr.toString()};
`,
  jr = {
    maxScreens: 40,
    stepTimeoutMs: 400,
  };
function Mr(e, t = {}) {
  let n = t.maxScreens ?? jr.maxScreens,
    r = t.stepTimeoutMs ?? jr.stepTimeoutMs;
  return `(async () => {
  ${Ar}
  const needle = ${JSON.stringify(e.toLowerCase())};
  const findHit = () => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent || !n.textContent.toLowerCase().includes(needle)) continue;
      const el = n.parentElement;
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      return el;
    }
    return null;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const root = __wbFindScrollRoot();
  const isDoc = root === (document.scrollingElement || document.documentElement);
  const vh = isDoc ? window.innerHeight : root.clientHeight;
  let el = findHit();
  let screens = 0;
  if (!el) {
    root.scrollTop = 0;
    await sleep(${r});
    for (; screens < ${n}; screens++) {
      el = findHit();
      if (el) break;
      const before = root.scrollTop;
      root.scrollBy(0, Math.round(vh * 0.9));
      await sleep(${r});
      if (root.scrollTop === before) break;
    }
    if (!el) el = findHit();
  }
  if (!el) {
    return { found: false, screens, note: 'text not found on the page (scanned top to bottom)' };
  }
  el.scrollIntoView({ block: 'center' });
  const y = Math.round(isDoc ? (window.scrollY || root.scrollTop || 0) : root.scrollTop);
  return { found: true, screens, scrollY: y, match: (el.textContent || '').trim().slice(0, 160) };
})()`;
}
function Nr(e, t) {
  return `(() => {
  ${Ar}
  const el = __wbFindScrollRoot();
  const isDoc = el === (document.scrollingElement || document.documentElement);
  const vh = isDoc ? window.innerHeight : el.clientHeight;
  ${t === `top` ? `el.scrollTo(0, 0);` : t === `bottom` ? `el.scrollTo(0, el.scrollHeight);` : `el.scrollBy(0, ${e === `up` ? `-` : ``}Math.round(vh * 0.9));`}
  const y = Math.round(isDoc ? (window.scrollY || el.scrollTop || 0) : el.scrollTop);
  const maxY = Math.max(0, el.scrollHeight - vh);
  return { scrollY: y, scrollHeight: el.scrollHeight, viewportHeight: vh, atTop: y <= 1, atBottom: y >= maxY - 1 };
})()`;
}
var Pr = {
  maxChars: 6e4,
  maxScreens: 60,
  stepTimeoutMs: 400,
  start: 0,
  budgetMs: 25e3,
  feedEscapeLimit: 3,
};
async function Fr(e, t) {
  if (typeof t != `function`)
    t = function () {
      let e = document.scrollingElement || document.documentElement;
      if (e && e.scrollHeight > e.clientHeight + 1) return e;
      let t = null,
        n = 0;
      for (let e of document.querySelectorAll(`*`)) {
        if (e.scrollHeight <= e.clientHeight + 100) continue;
        let r = e.getBoundingClientRect();
        if (r.height < 150 || r.width < 200 || r.bottom <= 0 || r.top >= window.innerHeight) continue;
        let i = r.width * r.height;
        i > n && ((n = i), (t = e));
      }
      return t || e;
    };
  let { maxChars: n, maxScreens: r, stepTimeoutMs: i, start: a, budgetMs: o, feedEscapeLimit: s } = e,
    c = Date.now(),
    l = t(),
    u = l === (document.scrollingElement || document.documentElement),
    d = () => (u ? window.innerHeight : l.clientHeight),
    f = () => (u ? document.body : l).innerText || ``,
    p = new Set(),
    m = [],
    h = 0,
    g = () => {
      let e = 0;
      for (let t of f().split(`
`)) {
        let n = t.trim();
        !n || p.has(n) || (p.add(n), m.push(n), (h += n.length + 1), (e += 1));
      }
      return e;
    },
    _ = (e) => new Promise((t) => setTimeout(t, e)),
    v = !1,
    y = async (e) => {
      let t = Date.now() + i;
      for (; Date.now() < t;) {
        if (f().length !== e) {
          v = !0;
          return;
        }
        await _(60);
      }
    },
    b = !1;
  await new Promise((e) => {
    (requestAnimationFrame(() => {
      ((b = !0), e());
    }),
      setTimeout(e, 150));
  });
  let x = l.scrollTop,
    S = Math.max(200, Math.round(d() * 0.85));
  ((l.scrollTop = 0), await _(150), g());
  let C = l.scrollHeight,
    ee = 0,
    w = 0,
    te = 0,
    ne = !1,
    re = !1,
    ie = !1;
  for (; w < r;) {
    let e = l.scrollTop,
      t = f().length;
    ((l.scrollTop = e + S), await y(t));
    let r = g();
    if (((w += 1), h >= a + n)) break;
    let i = l.scrollTop + d() >= l.scrollHeight - 2,
      u = l.scrollTop > e + 1;
    if (r === 0 && i) {
      ne = !0;
      break;
    }
    if (l.scrollTop + d() >= C - 2 && l.scrollHeight > C + 40 && ((ee += 1), (C = l.scrollHeight), ee >= s)) {
      re = !0;
      break;
    }
    if (Date.now() - c > o) {
      ie = !0;
      break;
    }
    if (r === 0 && !u) {
      if (((te += 1), te >= 2)) break;
    } else te = 0;
  }
  l.scrollTop = x;
  let gated = 0,
    labels = [];
  try {
    let seen = new Set();
    let add = (el) => {
      let host = el.closest ? el.closest(`dt`) || el : el;
      if (seen.has(host)) return;
      seen.add(host);
      gated++;
      let label = ((el.getAttribute && el.getAttribute(`aria-label`)) || el.innerText || el.textContent || ``)
        .replace(/\s+/g, ` `)
        .trim()
        .slice(0, 80);
      if (label && labels.length < 8) labels.push(label);
    };
    for (let el of document.querySelectorAll(`[aria-expanded="false"]`)) {
      if (el.closest(`nav, header, [role="navigation"], [role="banner"], [role="menu"], [role="menubar"]`))
        continue;
      if ([`menu`, `listbox`, `true`].includes(el.getAttribute(`aria-haspopup`) || ``)) continue;
      add(el);
    }
    for (let n of document.querySelectorAll(`dt`)) {
      let e = n.nextElementSibling;
      if ((!e || e.tagName !== `DD`) && !seen.has(n)) add(n);
    }
  } catch {}
  let ae = m.join(`
`),
    oe = ae.slice(a, a + n),
    se = a + oe.length < ae.length,
    ce = !b && !v && l.scrollHeight > d() * 2 && ae.length / Math.max(1, l.scrollHeight) < 0.5,
    le = 0;
  if (ae.length < 200) {
    let e = document.querySelectorAll(`*`),
      t = Math.min(e.length, 1500);
    for (let n = 0; n < t; n++) {
      let i = e[n];
      if (i.id === `zebbern-webbridge-agent-visuals` || i.closest?.(`#zebbern-webbridge-agent-visuals`))
        continue;
      i.shadowRoot && (le += 1);
    }
  }
  return {
    text: oe,
    complete: ne && !se && !ce && !(ae.length < 200 && le > 0) && gated === 0 && a === 0,
    truncated: se,
    screens: w,
    chars: oe.length,
    totalChars: ae.length,
    nextStart: se && !re ? a + oe.length : null,
    startOutOfRange: a > 0 && a >= ae.length,
    coversFrom: a,
    ...(gated > 0
      ? {
          gatedContent: gated,
          note: `Some content is not mounted. ${gated} collapsed control(s) are still closed${labels.length ? `: ` + labels.map((s) => `'${s.replace(/'/g, ``)}'`).join(`, `) : ``}. Expand them and read again.`,
        }
      : {}),
    scrollHeight: l.scrollHeight,
    backgroundTab: document.hidden === !0,
    stalled: te >= 2,
    renderFrozen: ce,
    endlessFeed: re,
    budgetExhausted: ie,
    shadowHosts: le,
  };
}
function Ir(e) {
  return `(async()=>{try{await (${wbExpandClosed.toString()})()}catch(err){}return await (${Fr.toString()})(${JSON.stringify(e)}, ${kr.toString()})})()`;
}
function Lr(e, t) {
  if (!t) return e;
  let n = t.slice(0, 200);
  return e === `` ? `Source: ${n}` : `${e}\n\nSource: ${n}`;
}
async function Rr(e) {
  let t = {
      ok: !1,
      text: ``,
      totalChars: 0,
      pages: 0,
      pagesRead: 0,
      truncated: !1,
    },
    n = () => window.PDFViewerApplication?.pdfDocument,
    r = n(),
    i = Date.now() + (e.waitMs ?? 4e3);
  for (; !r && Date.now() < i;) (await new Promise((e) => setTimeout(e, 150)), (r = n()));
  if (!r) return t;
  let a = [],
    o = 0,
    s = 0;
  for (let t = 1; t <= r.numPages; t++) {
    let n = await (await r.getPage(t)).getTextContent(),
      i = [],
      c = ``;
    for (let e of n.items) typeof e.str == `string` && ((c += e.str), e.hasEOL && (i.push(c), (c = ``)));
    c && i.push(c);
    let l = i
      .join(
        `
`
      )
      .trim();
    if ((a.push(`[page ${t}/${r.numPages}]\n${l}`), (o += l.length), (s = t), o >= e.start + e.maxChars))
      break;
  }
  let c = a.join(`

`),
    l = c.slice(e.start, e.start + e.maxChars);
  return {
    ok: !0,
    text: l,
    totalChars: c.length,
    pages: r.numPages,
    pagesRead: s,
    truncated: e.start + l.length < c.length || s < r.numPages,
  };
}
