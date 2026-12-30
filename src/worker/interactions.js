function ua() {
  oa ||
    ((oa = !0),
    chrome.tabs.onRemoved.addListener(la),
    kiBrowserChrome.debugger.onDetach.addListener((e) => {
      e.tabId !== void 0 && la(e.tabId);
    }),
    kiBrowserChrome.debugger.onEvent.addListener((e, t, n) => {
      if (e.tabId === void 0) return;
      let r = n;
      if (
        (t === `Page.navigatedWithinDocument` && r?.frameId === ia.get(e.tabId)?.frameId) ||
        (t === `Page.frameNavigated` && r?.frame && !r.frame.parentId)
      ) {
        sa.delete(e.tabId);
        let t = ia.get(e.tabId)?.id;
        t && fa(e.tabId, t).catch(() => {});
      }
    }));
}
function da(e, t, n) {
  return (
    ua(),
    ca(e, async () => {
      let r = {};
      sa.set(e, r);
      let { frameTree: i } = await E(e, `Page.getFrameTree`);
      if (
        (await E(e, `DOM.enable`),
        await E(e, `Overlay.enable`),
        await E(e, `Overlay.highlightNode`, {
          objectId: t,
          highlightConfig: {
            showInfo: !1,
            showStyles: !1,
            contentColor: {
              r: 36,
              g: 126,
              b: 255,
              a: 0.1,
            },
            borderColor: {
              r: 36,
              g: 126,
              b: 255,
              a: 0.95,
            },
            paddingColor: {
              r: 36,
              g: 126,
              b: 255,
              a: 0.1,
            },
          },
        }),
        sa.get(e) !== r)
      )
        throw (
          await E(e, `Overlay.hideHighlight`).catch(() => {}),
          Error(`highlight_region: page or debugger changed. Inspect the current page again.`)
        );
      la(e);
      let a = crypto.randomUUID(),
        o = setTimeout(() => {
          fa(e, a).catch(() => {});
        }, n);
      return (
        ia.set(e, {
          id: a,
          timer: o,
          frameId: i.frame.id,
        }),
        a
      );
    })
  );
}
function fa(e, t) {
  return ca(e, async () => (ia.get(e)?.id === t ? (await E(e, `Overlay.hideHighlight`), la(e), !0) : !1));
}
function pa(e, t, n) {
  return ca(e, async () => {
    let r = ia.get(e);
    return !r || r.id !== t
      ? !1
      : (clearTimeout(r.timer),
        (r.timer = setTimeout(() => {
          fa(e, t).catch(() => {});
        }, n)),
        !0);
  });
}
function ma() {
  if (!(this instanceof Element) || !this.isConnected)
    return {
      error: `Target is no longer an element on the page.`,
    };
  if (this.ownerDocument !== document || window !== window.top)
    return {
      error: `Region inspection currently supports the main document only.`,
    };
  let e = this.getBoundingClientRect(),
    t = getComputedStyle(this),
    n = this.getClientRects().length > 0 && e.width > 0 && e.height > 0,
    r = n && t.visibility === `visible` && Number(t.opacity) !== 0,
    i = Math.max(0, e.left),
    a = Math.max(0, e.top),
    o = Math.min(innerWidth, e.right),
    s = Math.min(innerHeight, e.bottom),
    c = this.parentElement ?? this.getRootNode().host;
  for (; c;) {
    let e = getComputedStyle(c),
      t = c.getBoundingClientRect();
    (e.overflowX !== `visible` && ((i = Math.max(i, t.left)), (o = Math.min(o, t.right))),
      e.overflowY !== `visible` && ((a = Math.max(a, t.top)), (s = Math.min(s, t.bottom))),
      (c = c.parentElement ?? c.getRootNode().host));
  }
  let l = (e) => e.replace(/\s+/g, ` `).trim(),
    u =
      this.getAttribute(`aria-label`) ||
      this.querySelector(`h1,h2,h3,h4,h5,h6`)?.textContent ||
      this.getAttribute(`title`) ||
      ``;
  return {
    tag: this.tagName.toLowerCase(),
    role: this.getAttribute(`role`) || ``,
    label: l(u).slice(0, 160),
    text: l(this.innerText ?? this.textContent ?? ``).slice(0, 600),
    has_layout: n,
    rect: {
      x: e.x,
      y: e.y,
      width: e.width,
      height: e.height,
    },
    visible_rect:
      r && o > i && s > a
        ? {
            x: i,
            y: a,
            width: o - i,
            height: s - a,
          }
        : null,
    viewport: {
      width: innerWidth,
      height: innerHeight,
    },
  };
}
function ha(e) {
  if (e.target !== void 0 && e.selector !== void 0) throw Error(`Use target or selector, not both.`);
  let t = e.target ?? e.selector;
  if (ir(t) || (typeof t == `string` && t.trim())) return t;
  throw Error(`A non-empty selector, observed @e ref, or semantic target is required.`);
}
async function ga(e, t, n) {
  let r = ha(e),
    i = await D(e._tabId);
  if (e._tabId !== void 0 && i.id !== e._tabId)
    throw Error(`The requested tab is unavailable. Select the target tab again.`);
  (await T(i.id), await te());
  let a = await rn(i.id);
  de(i.id, a);
  let o = await mr(i.id, r, t),
    s = new Set([o]);
  try {
    let e = await E(i.id, `Runtime.callFunctionOn`, {
        objectId: o,
        functionDeclaration: `function() { return this.nodeType === 3 ? this.parentElement : this; }`,
      }),
      t = e.result?.objectId;
    if (e.exceptionDetails || !t) throw Error(`Region target is no longer on the page. Inspect again.`);
    return (s.add(t), await on(i.id, a), await n(i.id, t, a));
  } finally {
    await Promise.all(
      [...s].map((e) =>
        E(i.id, `Runtime.releaseObject`, {
          objectId: e,
        }).catch(() => {})
      )
    );
  }
}
var _a = class {
    name = `inspect_region`;
    async execute(e) {
      if (e.capabilities === !0) {
        if (e.selector !== void 0 || e.target !== void 0 || e.max_ancestors !== void 0)
          throw Error(`inspect_region: capabilities cannot be combined with a target.`);
        return {
          version: 1,
          scope: `main-document`,
          renew_highlight: !0,
          coordinate_space: `main-frame-viewport-css`,
          tools: [`inspect_region`, `highlight_region`, `clear_highlight`],
        };
      }
      if (e.capabilities !== void 0) throw Error(`inspect_region: capabilities must be true when provided.`);
      let t = e.max_ancestors ?? 5;
      if (!Number.isInteger(t) || Number(t) < 0 || Number(t) > 8)
        throw Error(`inspect_region: max_ancestors must be an integer from 0 to 8.`);
      return ga(e, this.name, async (e, n, r) => {
        let i = [],
          a = [],
          o = n;
        try {
          for (let n = 0; o && n <= Number(t); n++) {
            let s = await gr(e, o, ma.toString(), this.name),
              { node: c } = await E(e, `DOM.describeNode`, {
                objectId: o,
              });
            await on(e, r);
            let l = `@` + fe(e, c.backendNodeId, s.role || s.tag, s.label || s.text.slice(0, 160), !0);
            if (
              (s.has_layout &&
                i.push({
                  ref: l,
                  depth: n,
                  ...s,
                }),
              s.tag === `body` || s.tag === `html` || n === t)
            )
              break;
            let u = await E(e, `Runtime.callFunctionOn`, {
              objectId: o,
              functionDeclaration: `function() { return this.parentElement || this.getRootNode().host || null; }`,
            });
            if (u.exceptionDetails)
              throw Error(`inspect_region: could not read the parent element. Read the page again.`);
            ((o = u.result.objectId), o && a.push(o));
          }
          return (
            await on(e, r),
            {
              version: 1,
              coordinate_space: `main-frame-viewport-css`,
              candidates: i,
            }
          );
        } finally {
          await Promise.all(
            a.map((t) =>
              E(e, `Runtime.releaseObject`, {
                objectId: t,
              }).catch(() => {})
            )
          );
        }
      });
    }
  },
  va = class {
    name = `highlight_region`;
    async execute(e) {
      let t = e.duration_ms ?? 3e4;
      if (!Number.isInteger(t) || Number(t) < 1e3 || Number(t) > 12e4)
        throw Error(`highlight_region: duration_ms must be an integer from 1000 to 120000.`);
      if (e.highlight_id !== void 0) {
        if (
          typeof e.highlight_id != `string` ||
          !e.highlight_id ||
          e.selector !== void 0 ||
          e.target !== void 0
        )
          throw Error(`highlight_region: renewal requires only highlight_id and optional duration_ms.`);
        let n = await D(e._tabId);
        if (e._tabId !== void 0 && n.id !== e._tabId)
          throw Error(`The requested tab is unavailable. Select the target tab again.`);
        return {
          renewed: await pa(n.id, e.highlight_id, Number(t)),
          highlight_id: e.highlight_id,
        };
      }
      return ga(e, this.name, async (e, n, r) => {
        let i = await gr(e, n, ma.toString(), this.name);
        if (!i.visible_rect)
          throw Error(
            `highlight_region: target is outside the viewport. Scroll explicitly if needed, then inspect again.`
          );
        await on(e, r);
        let a = await da(e, n, Number(t));
        try {
          await on(e, r);
        } catch (t) {
          throw (await fa(e, a), t);
        }
        return {
          version: 1,
          highlight_id: a,
          duration_ms: t,
          coordinate_space: `main-frame-viewport-css`,
          ...i,
        };
      });
    }
  },
  ya = class {
    name = `clear_highlight`;
    async execute(e) {
      if (typeof e.highlight_id != `string` || !e.highlight_id)
        throw Error(`clear_highlight: highlight_id is required.`);
      let t = await D(e._tabId);
      if (e._tabId !== void 0 && t.id !== e._tabId)
        throw Error(`The requested tab is unavailable. Select the target tab again.`);
      return {
        cleared: await fa(t.id, e.highlight_id),
      };
    }
  },
  ba = `data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M4.8739%204.99573C4.68111%202.59553%207.36173%201.04788%209.34396%202.41493L21.1558%2010.561C23.3276%2012.0589%2022.4824%2015.4485%2019.8616%2015.7513L15.9008%2016.2089C14.9599%2016.3176%2014.106%2016.8107%2013.5414%2017.5711L11.1647%2020.7725C9.59208%2022.8908%206.23393%2021.9279%206.0227%2019.2981L4.8739%204.99573Z%22%20fill%3D%22%233B7CD7%22%20stroke%3D%22%23ffffff%22%20stroke-width%3D%221.71429%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E`;
function xa(e = ba) {
  return `(() => {
  try {
    var status = 'already-marked';
    if (!document.querySelector('link[data-wb-cursor]')) {
      var saved = [];
      document.querySelectorAll('link[rel*="icon"]').forEach(function (l) {
        saved.push({ node: l, parent: l.parentNode, next: l.nextSibling });
      });
      saved.forEach(function (s) {
        s.node.remove();
      });
      window.__wbSavedIcons = saved;
      var link = document.createElement('link');
      link.rel = 'icon';
      link.href = ${JSON.stringify(e)};
      link.setAttribute('data-wb-cursor', '1');
      (document.head || document.documentElement).appendChild(link);
      status = 'marked';
    }
    ${Kr()};
    return status;
  } catch (e) {
    return 'error: ' + e;
  }
})()`;
}
function Sa() {
  return `(() => {
  try {
    ${qr()};
    document.querySelectorAll('link[data-wb-cursor]').forEach(function (l) {
      l.remove();
    });
    var saved = window.__wbSavedIcons;
    delete window.__wbSavedIcons;
    if (Array.isArray(saved)) {
      var head = document.head || document.documentElement;
      if (saved.length === 0) {
        var fallback = document.createElement('link');
        fallback.rel = 'icon';
        fallback.href = '/favicon.ico';
        head.appendChild(fallback);
      }
      for (var i = saved.length - 1; i >= 0; i--) {
        var s = saved[i];
        var parent = s.parent && s.parent.isConnected ? s.parent : head;
        var next = s.next && s.next.parentNode === parent ? s.next : null;
        parent.insertBefore(s.node, next);
      }
    }
    return 'restored';
  } catch (e) {
    return 'error: ' + e;
  }
})()`;
}
var Ca = new Map(),
  wa = !1;
function Ta() {
  wa ||
    ((wa = !0),
    chrome.tabs.onRemoved.addListener((e) => {
      for (let [t, n] of Ca) n.delete(e) && n.size === 0 && Ca.delete(t);
    }),
    chrome.tabs.onUpdated.addListener((e, t) => {
      if (t.status === `complete`) {
        for (let t of Ca.values())
          if (t.has(e)) {
            Ea(e, xa()).catch(() => {});
            return;
          }
      }
    }));
}
async function Ea(e, t) {
  await E(e, `Runtime.evaluate`, {
    expression: t,
    returnByValue: !0,
  });
}
async function Da(e, t) {
  Ta();
  try {
    await Ea(t, xa());
    let n = Ca.get(e) ?? new Set();
    (n.add(t), Ca.set(e, n));
  } catch {}
}
async function Oa(e) {
  let t = [...Ca.keys()].filter((t) => t.startsWith(e));
  await Promise.all(t.map((e) => ka(e)));
}
async function ka(e) {
  let t = Ca.get(e);
  t === void 0 ||
    t.size === 0 ||
    (Ca.delete(e),
    await Promise.all(
      [...t].map(async (e) => {
        try {
          await Ea(e, Sa());
        } catch {}
      })
    ));
}
var Aa = `daemon:`,
  ja = 6e4,
  Ma = new Map();
function Na(e) {
  return Aa + (e ?? `default`);
}
function Pa(e) {
  let t = Ma.get(e);
  t !== void 0 && (clearTimeout(t), Ma.delete(e));
}
function Fa(e, t) {
  let n = Na(e);
  (Da(n, t),
    Pa(n),
    Ma.set(
      n,
      setTimeout(() => {
        (Ma.delete(n), ka(n));
      }, ja)
    ));
}
function Ia(e) {
  let t = Na(e);
  (Pa(t), ka(t));
}
function La() {
  for (let e of Ma.values()) clearTimeout(e);
  (Ma.clear(), Oa(Aa));
}
var Ra = new Map();
function O(e) {
  Ra.set(e.name, e);
}
