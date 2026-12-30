function Ln() {
  let e = [],
    t = (e) => {
      if (e.shadowRoot) return e.shadowRoot;
      try {
        return chrome.dom?.openOrClosedShadowRoot?.(e) ?? null;
      } catch {
        return null;
      }
    },
    n = (r) => {
      for (let i of r.querySelectorAll(`*`)) {
        let r = t(i);
        if ((r && n(r), !/^(IFRAME|FRAME|EMBED|OBJECT)$/.test(i.tagName))) continue;
        let a = i,
          o = a.getBoundingClientRect(),
          s = getComputedStyle(a);
        e.push({
          src: a.src || (a.hasAttribute(`srcdoc`) ? `about:srcdoc` : `about:blank`),
          title: a.getAttribute(`title`) || a.getAttribute(`aria-label`) || a.getAttribute(`name`) || ``,
          x: o.left,
          y: o.top,
          w: o.width,
          h: o.height,
          hidden: s.visibility === `hidden` || s.display === `none` || Number(s.opacity) === 0,
        });
      }
    };
  return (
    n(document),
    {
      vw: window.innerWidth,
      vh: window.innerHeight,
      els: e,
    }
  );
}
function Rn() {
  return {
    chars: ((document.body && document.body.innerText) || ``).length,
    interactive: document.querySelectorAll(
      `a[href],button,[role="button"],input,textarea,select,[contenteditable="true"]`
    ).length,
    canvas: document.querySelectorAll(`canvas`).length,
  };
}
function zn() {
  return typeof window.PDFViewerApplication == `object` ? `pdfjs` : null;
}
function Bn() {
  return !!window.PDFViewerApplication?.pdfDocument;
}
var Vn = new Map(),
  Hn = !1;
function Un() {
  Hn ||
    ((Hn = !0),
    chrome.tabs?.onRemoved?.addListener((e) => {
      Vn.delete(e);
    }));
}
function Wn(e) {
  return e.viewer !== null || e.interactive > 0 || e.chars >= 40;
}
function Gn(e) {
  return Wn(e) ? !0 : e.unreadable === !0 && e.url !== `` && !e.url.startsWith(`about:`);
}
function Kn(e, t) {
  let n = Math.max(e.x, t.x),
    r = Math.max(e.y, t.y);
  return {
    x: n,
    y: r,
    w: Math.min(e.x + e.w, t.x + t.w) - n,
    h: Math.min(e.y + e.h, t.y + t.h) - r,
  };
}
async function qn(e, t) {
  try {
    let [n] = await chrome.scripting.executeScript({
      target: {
        tabId: e,
        frameIds: [t],
      },
      world: `ISOLATED`,
      func: Ln,
    });
    return n?.result ?? null;
  } catch {
    return null;
  }
}
async function Jn(e) {
  let t =
      (await chrome.webNavigation.getAllFrames({
        tabId: e,
      })) ?? [],
    n = new Map();
  for (let e of t) {
    if (e.frameId === 0) continue;
    let t = n.get(e.parentFrameId);
    t ? t.push(e) : n.set(e.parentFrameId, [e]);
  }
  if (n.size === 0)
    return {
      found: [],
      viewport: null,
    };
  let r = new Map(),
    i = [],
    a = null,
    o = [0];
  for (let t = 1; t <= 3 && o.length > 0; t++) {
    let s = o.filter((e) => n.has(e));
    if (s.length === 0) break;
    let c = await Promise.all(s.map((t) => qn(e, t))),
      l = [];
    (s.forEach((e, o) => {
      let s = c[o];
      e === 0 &&
        s &&
        (a = {
          w: s.vw,
          h: s.vh,
        });
      let u =
          r.get(e) ??
          (e === 0 && s
            ? {
                originX: 0,
                originY: 0,
                clip: {
                  x: 0,
                  y: 0,
                  w: s.vw,
                  h: s.vh,
                },
              }
            : null),
        d = n.get(e) ?? [],
        f = new Set(),
        p = new Map();
      if (s) {
        for (let e of d) {
          let t = s.els.findIndex((t, n) => !f.has(n) && t.src === (e.url ?? ``));
          t >= 0 && (f.add(t), p.set(e.frameId, s.els[t]));
        }
        let e = s.els.filter((e, t) => !f.has(t));
        for (let t of d) {
          if (p.has(t.frameId)) continue;
          let n = e.shift();
          if (!n) break;
          p.set(t.frameId, n);
        }
      }
      for (let e of d) {
        let n = e.url ?? ``,
          a = p.get(e.frameId) ?? null,
          o =
            a && !a.hidden && u
              ? {
                  x: Math.round(u.originX + a.x),
                  y: Math.round(u.originY + a.y),
                  w: Math.round(a.w),
                  h: Math.round(a.h),
                }
              : null,
          s = o && u ? Kn(o, u.clip) : null,
          c = s !== null && s.w > 4 && s.h > 4;
        (i.push({
          handle: ``,
          frameId: e.frameId,
          parentFrameId: e.parentFrameId,
          url: n,
          title: a?.title ?? ``,
          depth: t,
          box: o,
          visibleArea: c && s ? s.w * s.h : 0,
          chars: 0,
          interactive: 0,
          canvas: 0,
          viewer: null,
          probed: !1,
          originX: o?.x ?? 0,
          originY: o?.y ?? 0,
          clip: s,
        }),
          c &&
            o &&
            s &&
            (r.set(e.frameId, {
              originX: o.x,
              originY: o.y,
              clip: s,
            }),
            l.push(e.frameId)));
      }
    }),
      (o = l));
  }
  return {
    found: i,
    viewport: a,
  };
}
function Yn(e) {
  let t = new Set();
  for (let n of e) {
    let r = e.find((e) => e.frameId === n.parentFrameId);
    r && n.visibleArea >= r.visibleArea * In && t.add(r.frameId);
  }
  return e.filter((e) => !t.has(e.frameId));
}
async function Xn(e, t) {
  t.probed = !0;
  let n;
  try {
    let [r] = await chrome.scripting.executeScript({
      target: {
        tabId: e,
        frameIds: [t.frameId],
      },
      world: `ISOLATED`,
      func: Rn,
    });
    n = r?.result;
  } catch {
    t.unreadable = !0;
    return;
  }
  if (!n) {
    t.unreadable = !0;
    return;
  }
  if (
    ((t.chars = n.chars),
    (t.interactive = n.interactive),
    (t.canvas = n.canvas),
    n.canvas > 0 || n.chars < 40)
  )
    try {
      let [n] = await chrome.scripting.executeScript({
        target: {
          tabId: e,
          frameIds: [t.frameId],
        },
        world: `MAIN`,
        func: zn,
      });
      t.viewer = n?.result ?? null;
    } catch {}
}
async function Zn(e) {
  Un();
  let { found: t, viewport: n } = await Jn(e),
    r = Yn(t.filter((e) => e.frameId !== 0 && !!e.url)).sort(
      (e, t) => t.visibleArea - e.visibleArea || e.frameId - t.frameId
    ),
    i = r.slice(0, 10);
  await Promise.all(i.map((t) => Xn(e, t)));
  let a = i.filter(Gn),
    o = a.slice(0, 5);
  o.forEach((e, t) => {
    e.handle = `#f${t + 1}`;
    e.offscreen = e.visibleArea <= 0;
  });
  let s = {
    frames: o,
    omitted: a.length - o.length + (r.length - i.length),
    all: t,
    viewport: n,
  };
  return (Vn.set(e, s), s);
}
async function Qn(e, t) {
  if ((t.probed || (await Xn(e, t)), t.unreadable)) return !1;
  if (t.viewer !== `pdfjs`) return !0;
  try {
    let [n] = await chrome.scripting.executeScript({
      target: {
        tabId: e,
        frameIds: [t.frameId],
      },
      world: `MAIN`,
      func: Bn,
    });
    return n?.result === !0;
  } catch {
    return !1;
  }
}
async function $n(e, t, n) {
  let r = t.trim(),
    i = Vn.get(e)?.frames.find((e) => e.handle === r);
  if (
    i &&
    (
      await chrome.webNavigation
        .getAllFrames({
          tabId: e,
        })
        .catch(() => null)
    )?.some((e) => e.frameId === i.frameId && (e.url ?? ``) === i.url)
  )
    return i;
  let a = await Zn(e),
    o = a.frames.find((e) => e.handle === r);
  if (o) return o;
  let s = r.replace(/^#/, ``).toLowerCase(),
    c = a.all.filter((e) => e.url.toLowerCase().includes(s));
  if (c.length === 1) {
    let t = c[0];
    return (t.probed || (await Xn(e, t)), t);
  }
  let shown = (a.all || a.frames).filter((e) => e.frameId !== 0 && e.url),
    l = shown
      .map(
        (e) => `${e.handle || `(no handle)`} ${e.url.slice(0, 80)}${e.visibleArea > 0 ? `` : ` off-screen`}`
      )
      .join(`; `);
  throw Error(
    c.length > 1
      ? `${n}: "${t}" matches ${c.length} frames — use a handle instead. Frames: ${l || `none`}`
      : `${n}: no frame matches "${t}". Frames found: ${l || `none`}`
  );
}
async function er(e, t, n) {
  let target = {
    tabId: e,
    frameIds: [t.frameId],
  };
  try {
    await chrome.scripting.executeScript({
      target,
      world: `MAIN`,
      func: wbExpandClosed,
    });
  } catch {}
  let [i] = await chrome.scripting.executeScript({
    target,
    world: `MAIN`,
    func: Fr,
    args: [n],
  });
  return i?.result;
}
async function tr(e, t, n, r) {
  let [i] = await chrome.scripting.executeScript({
    target: {
      tabId: e,
      frameIds: [t.frameId],
    },
    world: `MAIN`,
    func: n,
    args: r,
  });
  return i?.result;
}
var nr = class extends Error {
    constructor(e, t, n) {
      (super(`${n}: ${t} locator matched ${e} elements; narrow it to exactly one`), (this.count = e));
    }
  },
  rr = new Set([
    `textbox`,
    `searchbox`,
    `combobox`,
    `checkbox`,
    `radio`,
    `switch`,
    `slider`,
    `spinbutton`,
    `listbox`,
    `button`,
  ]);
function ir(e) {
  return typeof e == `object` && !!e && !Array.isArray(e) && typeof e.kind == `string`;
}
function ar(e, t, n = 0) {
  if (n > 6) throw Error(`${t}: locator nesting is too deep`);
  if (!new Set([`role`, `label`, `placeholder`, `text`, `testId`, `css`, `ref`]).has(e.kind))
    throw Error(`${t}: unknown locator kind ${String(e.kind)}`);
  if (e.exact !== void 0 && typeof e.exact != `boolean`) throw Error(`${t}: locator exact must be a boolean`);
  if (e.kind === `role`) {
    if (typeof e.role != `string` || !e.role.trim())
      throw Error(`${t}: role locator requires a non-empty role`);
    if (e.name !== void 0 && typeof e.name != `string`)
      throw Error(`${t}: role locator name must be a string`);
  } else if (typeof e.value != `string` || !e.value.trim())
    throw Error(`${t}: ${e.kind} locator requires a non-empty value`);
  if (e.kind === `ref` && !/^@e\d+$/.test(e.value))
    throw Error(`${t}: ref locator requires an @e number from a snapshot`);
  if (e.within !== void 0) {
    if (!ir(e.within)) throw Error(`${t}: within must be a locator`);
    ar(e.within, t, n + 1);
  }
}
var or = (e) => e.replace(/\s+/g, ` `).trim(),
  sr = (e, t, n) => (n ? or(e) === or(t) : or(e).toLowerCase().includes(or(t).toLowerCase()));
function cr(e, t) {
  let n = [],
    r = t.value ?? ``,
    i = (e) => e.replace(/\s+/g, ` `).trim(),
    a = (e) =>
      t.exact === !0 || t.kind === `testId` ? i(e) === i(r) : i(e).toLowerCase().includes(i(r).toLowerCase()),
    o = (e) => {
      for (let i of e.querySelectorAll(`*`))
        (i.shadowRoot && o(i.shadowRoot),
          t.kind === `placeholder` &&
            i.hasAttribute(`placeholder`) &&
            a(i.getAttribute(`placeholder`) ?? ``) &&
            n.push(i),
          t.kind === `testId` &&
            i.hasAttribute(`data-testid`) &&
            a(i.getAttribute(`data-testid`) ?? ``) &&
            n.push(i),
          t.kind === `css` && i.matches(r) && n.push(i),
          t.kind === `text` &&
            ![`SCRIPT`, `STYLE`, `NOSCRIPT`].includes(i.tagName) &&
            i.getClientRects().length > 0 &&
            a(i.innerText ?? ``) &&
            n.push(i));
    };
  return (o(e), t.kind === `text` ? n.filter((e) => !n.some((t) => t !== e && e.contains(t))) : n);
}
async function lr(e, t, n, r) {
  let i = `(${cr.toString()})`,
    a = r
      ? await E(e, `Runtime.callFunctionOn`, {
          objectId: r,
          functionDeclaration: `function(target) { return ${i}(this, target); }`,
          arguments: [
            {
              value: t,
            },
          ],
          returnByValue: !1,
        })
      : await E(e, `Runtime.evaluate`, {
          expression: `${i}(document, ${JSON.stringify(t)})`,
          returnByValue: !1,
        });
  if (a.exceptionDetails) throw Error(`${n}: invalid locator: ${a.exceptionDetails.text}`);
  let o = a.result?.objectId;
  if (!o) throw Error(`${n}: could not inspect locator matches`);
  let s = (
    await E(e, `Runtime.getProperties`, {
      objectId: o,
      ownProperties: !0,
    })
  ).result
    .filter((e) => /^\d+$/.test(e.name) && e.value?.objectId)
    .map((e) => e.value.objectId);
  if (s.length !== 1) throw new nr(s.length, t.kind, n);
  return s[0];
}
async function ur(e, t, n) {
  let { object: r } = await E(e, `DOM.resolveNode`, {
    backendNodeId: n,
  });
  return r?.objectId ? dr(e, t, r.objectId) : !1;
}
async function dr(e, t, n) {
  return (
    (
      await E(e, `Runtime.callFunctionOn`, {
        objectId: t,
        functionDeclaration: `function(node) {
      for (let n = node; n; ) {
        if (n === this) return true;
        const root = n.getRootNode?.();
        n = n.parentElement || (root instanceof ShadowRoot ? root.host : null);
      }
      return false;
    }`,
        arguments: [
          {
            objectId: n,
          },
        ],
        returnByValue: !0,
      })
    ).result?.value === !0
  );
}
async function fr(e, t, n, r) {
  let i = await sn(e, async (n) => {
    let i = n.filter((e) => {
      if (e.ignored || e.backendDOMNodeId == null) return !1;
      let n = e.role?.value ?? ``,
        r = e.name?.value ?? ``;
      return t.kind === `role`
        ? n === t.role && (t.name === void 0 || sr(r, t.name, t.exact === !0))
        : rr.has(n) && sr(r, t.value, t.exact === !0);
    });
    if (!r) return i;
    let a = [];
    for (let t of i) (await ur(e, r, t.backendDOMNodeId)) && a.push(t);
    return a;
  });
  if (i.length !== 1) throw new nr(i.length, t.kind, n);
  let { object: a } = await E(e, `DOM.resolveNode`, {
    backendNodeId: i[0].backendDOMNodeId,
  });
  if (!a?.objectId) throw Error(`${n}: target changed while resolving; read the page again`);
  return a.objectId;
}
async function pr(e, t, n, r) {
  ar(t, n);
  let i = t.within ? await pr(e, t.within, n, r) : void 0;
  if (t.kind === `ref`) {
    let a = await r(t.value);
    if (i && !(await dr(e, i, a))) throw Error(`${n}: target is outside its locator scope`);
    return a;
  }
  return t.kind === `role` || t.kind === `label` ? fr(e, t, n, i) : lr(e, t, n, i);
}
// Chrome returns "Uncaught" at the top level for a malformed selector.
// Distinguish a query syntax error from a missing element or a page error.
function selectorError(action, details) {
  const description = details.exception?.description ?? details.text;
  if (/SyntaxError.*(?:querySelector|valid selector)/i.test(description)) {
    const error = new Error(action + ": invalid CSS selector. No page action was taken.");
    error.name = "InvalidSelectorError";
    error.recovery = "Use the matching ref from the latest snapshot or find result, or supply standard CSS.";
    return error;
  }
  return new Error(action + ": " + (description?.split("\n")[0] || "element lookup failed"));
}

async function mr(e, t, n) {
  if (ir(t)) return pr(e, t, n, (t) => mr(e, t, n));
  if (typeof t != `string` || !t) throw Error(`${n}: expected a CSS selector, @e ref, or semantic locator`);
  if (me(t)) {
    let r = pe(e, t);
    if (!r) throw Error(`${n}: unknown ref "${t}". Run snapshot first to get refs.`);
    if (!r.documentKey) throw Error(`${n}: expired ref "${t}". Read the page again.`);
    let i = le(e);
    if ((await on(e, r.documentKey), le(e) !== i)) throw Error(`${n}: expired ref. Read the page again.`);
    let { object: a } = await E(e, `DOM.resolveNode`, {
      backendNodeId: r.backendDOMNodeId,
    });
    if (!a?.objectId) throw Error(`${n}: could not resolve ref "${t}" to DOM element`);
    if ((await on(e, r.documentKey), le(e) !== i)) throw Error(`${n}: expired ref. Read the page again.`);
    if (!(await gr(e, a.objectId, `function() { return this.isConnected; }`, n)))
      throw Error(`${n}: ref "${t}" is no longer on the page. Read the page again.`);
    return (await kiRefGuard(e, t, n, r), a.objectId);
  }
  let r = await E(e, `Runtime.evaluate`, {
    expression: `document.querySelector(${JSON.stringify(t)})`,
    returnByValue: !1,
  });
  if (r.exceptionDetails) throw selectorError(n, r.exceptionDetails);
  if (r.result.subtype === `null` || !r.result.objectId) throw Error(`${n}: element not found: ${t}`);
  return r.result.objectId;
}
async function hr(e, t, n, r = ``) {
  await E(e, `Runtime.callFunctionOn`, {
    objectId: t,
    functionDeclaration: `function() {
      this.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      return new Promise((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(null); } };
        requestAnimationFrame(finish);
        setTimeout(finish, 100);
      });
    }`,
    awaitPromise: !0,
  });
  let i;
  try {
    i = await E(e, `DOM.getBoxModel`, {
      objectId: t,
    });
  } catch (e) {
    throw Error(
      `${n}: element has no layout box (display:none / detached / zero-size).${r} (CDP: ${e.message})`
    );
  }
  let a = i.model?.content;
  if (!a || a.length < 8)
    throw Error(`${n}: element has no layout box (display:none / detached / zero-size).${r}`);
  let o = (a[0] + a[2] + a[4] + a[6]) / 4,
    s = (a[1] + a[3] + a[5] + a[7]) / 4,
    c = await gr(e, t, `function() { return { w: window.innerWidth, h: window.innerHeight }; }`, n);
  if (!c || o < 0 || s < 0 || o >= c.w || s >= c.h)
    throw Error(
      `${n}: element center (${Math.round(o)}, ${Math.round(s)}) is outside the viewport` +
        (c ? ` (${c.w}×${c.h})` : ``) +
        ` even after scrolling it into view — the element sits in a clipped/non-scrolling container, is mid re-render, or the ref is stale. Re-run snapshot for a fresh ref.${r}`
    );
  return {
    x: o,
    y: s,
  };
}
async function gr(e, t, n, r, i) {
  let a = await E(e, `Runtime.callFunctionOn`, {
    objectId: t,
    functionDeclaration: `function(...args) {
      if (!this.isConnected) throw new Error('The element is no longer on the page. Read the page again.');
      return (${n}).apply(this, args);
    }`,
    returnByValue: !0,
    awaitPromise: !0,
    ...(i
      ? {
          arguments: i,
        }
      : {}),
  });
  if (a.exceptionDetails)
    throw Error(`${r}: ${a.exceptionDetails.exception?.description ?? a.exceptionDetails.text}`);
  let o = a.result.value;
  if (o && typeof o == `object` && typeof o.error == `string`) throw Error(o.error);
  return a.result.value;
}
var _r = 4e6,
  vr = 8e6,
  yr = 8,
  br = 5 * 6e4,
  xr = new Map(),
  Sr = () =>
    Error(`snapshot: unknown or expired cursor (page, connection, or cache changed). Start a new snapshot.`);
