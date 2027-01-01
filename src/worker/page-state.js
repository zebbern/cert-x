var Xt = class {
    name = `find_tab`;
    async execute(e) {
      let t = e.url;
      if (!t) throw Error(`find_tab: url is required`);
      let n = e.active,
        r = e._tabIds ?? [];
      if (n) {
        let e = (
          await chrome.windows
            .getLastFocused({
              populate: !0,
              windowTypes: [`normal`, `popup`],
            })
            .catch((e) => {
              throw Wt(e)
                ? Error(
                    `find_tab(active:true): the browser has no open window, so there is no foreground tab matching ${t} — the user isn't viewing any page right now`
                  )
                : e;
            })
        ).tabs?.find((e) => e.active && e.url && Yt(e.url, t));
        if (!e?.id)
          throw Error(
            `find_tab(active:true): no foreground tab matching ${t} — the user isn't viewing that page right now`
          );
        return (
          await T(e.id),
          je(e.id),
          {
            success: !0,
            url: e.url ?? t,
            tabId: e.id,
            borrowed: !0,
          }
        );
      }
      for (let e of r) {
        let n;
        try {
          n = await chrome.tabs.get(e);
        } catch {
          continue;
        }
        if (n.url && Yt(n.url, t))
          return (
            await T(e),
            je(e),
            {
              success: !0,
              url: n.url,
              tabId: e,
              borrowed: !1,
            }
          );
      }
      throw Error(
        `find_tab: no tab matching ${t} in this session — use navigate to open it, or pass active:true to act on a tab you already have open`
      );
    }
  },
  Zt = 120,
  Qt = 40,
  $t = 6,
  en = 128,
  tn = new Set([`none`, `generic`, `RootWebArea`, `WebArea`, `InlineTextBox`]);
function nn(e, t, n, r = 20) {
  let i = t.toLowerCase(),
    a = new Map(),
    o = new Map();
  for (let t of e) a.set(t.nodeId, t);
  for (let t of e) for (let e of t.childIds ?? []) o.set(e, t.nodeId);
  let s = (e) => (typeof e == `string` ? e : e == null ? `` : String(e)),
    c = (e) =>
      s(e.name?.value).toLowerCase().includes(i)
        ? `name`
        : s(e.value?.value).toLowerCase().includes(i)
          ? `value`
          : s(e.description?.value).toLowerCase().includes(i)
            ? `description`
            : null,
    l = (e) => {
      let t = o.get(e.nodeId);
      for (let e = 0; t && e < en; e++) {
        let e = a.get(t);
        if (!e) return;
        if (!tn.has(e.role?.value ?? ``)) return e;
        t = o.get(t);
      }
    },
    u = (e) => {
      let t = [],
        n = o.get(e.nodeId);
      for (let e = 0; n && t.length < $t && e < en; e++) {
        let e = a.get(n);
        if (!e) break;
        let r = e.role?.value ?? ``;
        if (!tn.has(r)) {
          let n = e.name?.value;
          t.push(n ? `${r} "${n.slice(0, Qt)}"` : r);
        }
        n = o.get(n);
      }
      return t.reverse().join(` > `);
    },
    d = (e) => {
      let t = o.get(e.nodeId);
      for (let e = 0; t && e < en; e++) {
        let e = a.get(t);
        if (!e) return;
        if (ae.has(e.role?.value ?? ``) && e.backendDOMNodeId != null)
          return `@${fe(n, e.backendDOMNodeId, e.role?.value ?? ``, e.name?.value ?? ``)}`;
        t = o.get(t);
      }
    },
    f = 0,
    p = [];
  for (let t of e) {
    let e = t.role?.value ?? ``;
    if (tn.has(e)) continue;
    let i = c(t);
    if (!i) continue;
    if (e === `StaticText`) {
      let e = l(t);
      if (e && c(e)) continue;
    }
    if (((f += 1), p.length >= r)) continue;
    let a = {
      role: e,
      matchedField: i,
      path: u(t),
    };
    (t.name?.value && (a.name = t.name.value.slice(0, Zt)),
      t.backendDOMNodeId != null && (a.ref = `@${fe(n, t.backendDOMNodeId, e, t.name?.value ?? ``)}`));
    let o = d(t);
    (o && (a.interactiveAncestorRef = o), p.push(a));
  }
  let m = {
    query: t,
    totalMatches: f,
    matches: p,
  };
  return (
    f > p.length && (m.note = `Showing first ${p.length} of ${f} matches — narrow the query for the rest.`),
    m
  );
}
async function rn(e) {
  let { frameTree: t } = await E(e, `Page.getFrameTree`),
    n = t?.frame;
  if (!n?.id || !n.loaderId)
    throw Error(`Cannot identify the page document. Read the page again before using element refs.`);
  return JSON.stringify([n.id, n.loaderId, n.url, n.urlFragment ?? ``]);
}
var an = () =>
  Error(`The page or debugger connection changed. Read the page again before using element refs.`);
async function on(e, t) {
  let n = await rn(e);
  if (ue(e) !== t) throw an();
  if (n !== t) throw (de(e, n), an());
}
async function sn(e, t) {
  await te();
  let n = await rn(e);
  de(e, n);
  let r = le(e),
    i = () => {
      if (le(e) !== r) throw an();
    },
    { nodes: a } = await E(e, `Accessibility.getFullAXTree`);
  (i(), await on(e, n), i());
  let o = await t(a, i);
  return (i(), await on(e, n), i(), o);
}
var cn = class {
    name = `find`;
    async execute(e) {
      let t = typeof e.query == `string` ? e.query.trim() : ``;
      if (!t) throw Error(`find: query is required`);
      let n = await D(e._tabId),
        r = n.id;
      return (
        await T(r),
        await E(r, `Runtime.evaluate`, {
          expression: kiExpandClosedJs,
          awaitPromise: !0,
          returnByValue: !0,
        }).catch(() => {}),
        sn(r, (e) => {
          let i = nn(e, t, r);
          return {
            url: n.url,
            title: n.title,
            ...i,
            ref_policy: `stable-node`,
          };
        })
      );
    }
  },
  ln = 2048;
function un(e, t) {
  return `(async () => {
    const __value = await (
${e}
    );
    if (typeof __value === 'function') throw new Error('evaluate: expression evaluated to a function rather than calling it — invoke it with trailing (), for example (async () => {...})()');
    let __json;
    try {
      __json = JSON.stringify(__value);
    } catch {
      __json = undefined;
    }
    if (typeof __json !== 'string') __json = String(__value);
    return { json: __json.slice(0, ${t}), total: __json.length };
  })()`;
}
function dn(e, t, n, type) {
  let r = n + ln,
    kind = type === `object` ? `object` : type || `string`,
    i = (e) => ({
      type: kind,
      value: e,
      truncated: !0,
      totalChars: t,
      note:
        kind === `object`
          ? `Result truncated: serialized object was ${t} chars, showing first ${e.length}. Re-query a smaller slice (counts, keys, or a range).`
          : `Result truncated: total ${t} chars, showing first ${e.length}. The page is still live — re-query with a narrower probe (return counts/lengths/slices instead of raw text).`,
    }),
    a = e,
    o = i(a),
    s = JSON.stringify(o).length;
  for (; s > r && a.length > 0;)
    ((a = a.slice(0, Math.max(0, a.length - (s - r)))), (o = i(a)), (s = JSON.stringify(o).length));
  return o;
}
function fn(e) {
  return e ? (e.exception?.description ?? e.text ?? ``).startsWith(`SyntaxError`) : !1;
}
var pn = class {
    name = `evaluate`;
    async execute(e) {
      let t = e.code;
      if (!t) throw Error(`evaluate: code is required`);
      let n = e._maxResultChars ?? e.max_chars,
        r = typeof n == `number` && n > 0 ? n : void 0,
        i = await D(e._tabId),
        a = i.id;
      if (kiHungScripts.has(a))
        throw Error(
          `evaluate refused: the script of an earlier evaluate timed out and may still be running in this tab. Reload the tab (navigate to its URL), then evaluate again.`
        );
      await T(i.id);
      let o = (e) =>
          E(a, `Runtime.evaluate`, {
            expression: e,
            returnByValue: !0,
            awaitPromise: !0,
          }),
        s = r != null,
        kiStarted = Date.now(),
        c = await o(r == null ? t : un(t, r));
      if ((s && fn(c.exceptionDetails) && ((s = !1), (c = await o(t))), c.exceptionDetails)) {
        let e = c.exceptionDetails.exception?.description || c.exceptionDetails.text;
        throw Error(`evaluate: ${e}`);
      }
      if (c.result.type === `function`)
        throw Error(
          `evaluate: expression evaluated to a function rather than calling it — invoke it with trailing (), for example (async () => {...})()`
        );
      // Twenty seconds is far past a page script's normal run: the slow sequential probes in
      // the XBOW ledgers ran 30 s or more, and a note on every longer script would be noise.
      const kiElapsed = Math.round((Date.now() - kiStarted) / 1e3),
        kiDetail =
          kiElapsed < 20
            ? {}
            : {
                detailHint: `This script ran ${kiElapsed} s. If it awaited requests one after another, send independent ones together (Promise.all) to finish in the time of the slowest.`,
              };
      if (!s || r == null)
        return {
          type: c.result.type,
          value: c.result.value,
          ...kiDetail,
        };
      let l = c.result.value,
        u = typeof l?.json == `string` ? l.json : ``,
        d = typeof l?.total == `number` ? l.total : u.length;
      if (d > u.length)
        return {
          ...dn(u, d, r, typeof l === `object` && l && !Array.isArray(l) ? `object` : c.result.type),
          ...kiDetail,
        };
      try {
        let e = JSON.parse(u);
        return {
          type: c.result.type,
          value: e,
          ...kiDetail,
        };
      } catch {
        return {
          type: c.result.type,
          value: u,
          ...kiDetail,
        };
      }
    }
  },
  mn = new Set(),
  hn = new Map();
function gn(e) {
  let t = hn.get(e);
  return (
    t ||
      ((t = {
        requests: new Map(),
        wireHeaders: new Map(),
      }),
      hn.set(e, t)),
    t
  );
}
function _n(e, t) {
  let n = {};
  for (let [r, i] of [...Object.entries(e.headers), ...Object.entries(t ?? {})]) {
    let e = r.toLowerCase();
    e.startsWith(`:`) || (n[e] = i);
  }
  return n;
}
function vn(e) {
  try {
    return JSON.parse(e);
  } catch {
    return e;
  }
}
function yn(e) {
  return e instanceof Error ? e.message : String(e);
}
var bn = `capture was stopped, which releases the bodies Chrome was holding. Call cmd="detail" before cmd="stop".`;
function xn(e, t, n) {
  let r = e.tabId;
  if (!r || !mn.has(r)) return;
  let { requests: i, wireHeaders: a } = gn(r);
  if (
    (t === `Network.requestWillBeSent` &&
      i.set(n.requestId, {
        requestId: n.requestId,
        url: n.request.url,
        method: n.request.method,
        headers: n.request.headers ?? {},
        postData: n.request.postData,
        hasPostData: n.request.hasPostData,
        timestamp: n.timestamp,
      }),
    t === `Network.requestWillBeSentExtraInfo` && a.set(n.requestId, n.headers ?? {}),
    t === `Network.responseReceived`)
  ) {
    let e = i.get(n.requestId);
    e && ((e.status = n.response.status), (e.mimeType = n.response.mimeType));
  }
  if (t === `Network.loadingFinished`) {
    let e = i.get(n.requestId);
    e && (e.completed = !0);
  }
}
var Sn = class e {
    name = `network`;
    async execute(e) {
      let t = e.cmd;
      if (!t) throw Error(`network: cmd is required (start/stop/list/detail)`);
      let n = (await D(e._tabId)).id;
      switch (t) {
        case `start`:
          return this.start(n);
        case `stop`:
          return this.stop(n);
        case `list`:
          return this.list(n, e.filter);
        case `detail`:
          return this.detail(n, e.requestId);
        default:
          throw Error(`network: unknown cmd "${t}"`);
      }
    }
    async start(t) {
      return (
        await T(t),
        hn.delete(t),
        mn.add(t),
        await E(t, `Network.enable`),
        (e._listenerAdded ||= (kiBrowserChrome.debugger.onEvent.addListener(xn), !0)),
        {
          success: !0,
          message: `network capture started`,
        }
      );
    }
    async stop(e) {
      mn.delete(e);
      try {
        await E(e, `Network.disable`);
      } catch {}
      return {
        success: !0,
        message: `network capture stopped`,
      };
    }
    list(e, t) {
      let n = [...gn(e).requests.values()];
      return (
        t && (n = n.filter((e) => e.url.includes(t))),
        {
          count: n.length,
          requests: n.map((e) => ({
            requestId: e.requestId,
            url: e.url,
            method: e.method,
            status: e.status,
            mimeType: e.mimeType,
            completed: e.completed ?? !1,
          })),
        }
      );
    }
    async detail(e, t) {
      if (!t) throw Error(`network: requestId is required for detail`);
      let { requests: n, wireHeaders: r } = gn(e),
        i = n.get(t);
      if (!i) throw Error(`network: request "${t}" not found`);
      let a = mn.has(e),
        o = {
          requestId: i.requestId,
          url: i.url,
          method: i.method,
          status: i.status,
          mimeType: i.mimeType,
          completed: i.completed ?? !1,
          requestHeaders: _n(i, r.get(t)),
        };
      if (i.postData !== void 0) o.requestBody = vn(i.postData);
      else if (i.hasPostData)
        if (!a) o.requestBodyError = bn;
        else
          try {
            let { postData: n } = await E(e, `Network.getRequestPostData`, {
              requestId: t,
            });
            o.requestBody = vn(n);
          } catch (e) {
            o.requestBodyError = yn(e);
          }
      if (!a) return ((o.bodyError = bn), o);
      try {
        let n = await E(e, `Network.getResponseBody`, {
          requestId: t,
        });
        ((o.base64Encoded = n.base64Encoded), (o.body = n.base64Encoded ? n.body : vn(n.body)));
      } catch (e) {
        let msg = yn(e);
        o.bodyError =
          o.status === 200
            ? `Response succeeded (${o.status}${o.mimeType ? `, ${o.mimeType}` : ``}) but Chrome could not return the body (${msg}). The url field is still the resolved request.`
            : msg;
      }
      return o;
    }
  },
  Cn = new Set([
    `paragraph`,
    `listitem`,
    `LabelText`,
    `Legend`,
    `rowgroup`,
    `LayoutTable`,
    `LayoutTableRow`,
    `LayoutTableCell`,
  ]);
function wn(e) {
  let t = new Map();
  for (let n of e) t.set(n.nodeId, n);
  let n = new Set(),
    r = new Set(),
    i = (e) => {
      if (n.has(e)) return !0;
      if (r.has(e)) return !1;
      let a = t.get(e);
      if (!a) return !1;
      r.add(e);
      let o = ae.has(a.role?.value ?? ``);
      for (let e of a.childIds ?? []) i(e) && (o = !0);
      return (r.delete(e), o && n.add(e), o);
    };
  for (let t of e) i(t.nodeId);
  return n;
}
function Tn(e, t) {
  let n = t.maxChars ?? 6e4;
  if (e.length === 0)
    return {
      tree: [],
      truncated: !1,
    };
  let r = new Map();
  for (let t of e) r.set(t.nodeId, t);
  let i = t.interactiveOnly ? wn(e) : null,
    a = t.rootNodeId ? r.get(t.rootNodeId) : e[0];
  if (!a)
    return {
      tree: [],
      truncated: !1,
    };
  let o = 0,
    s = !1,
    c = (e) => {
      try {
        return JSON.stringify(e).length;
      } catch {
        return 0;
      }
    },
    l = (e) =>
      e.backendDOMNodeId == null
        ? void 0
        : `@${fe(t.tabId, e.backendDOMNodeId, e.role?.value ?? ``, e.name?.value ?? ``)}`,
    u = (e) => {
      let t = [];
      for (let i of e) {
        if (o >= n) {
          s = !0;
          break;
        }
        let e = r.get(i);
        if (!e) continue;
        let a = d(e);
        a != null && (Array.isArray(a) ? t.push(...a) : t.push(a));
      }
      return t;
    },
    d = (e) => {
      if (i && !i.has(e.nodeId)) return null;
      let t = e.role?.value;
      if (t === `InlineTextBox`) return null;
      if (!t || t === `none` || t === `generic`) {
        if (!e.childIds?.length) return null;
        let t = u(e.childIds);
        return t.length === 0 ? null : t.length === 1 ? t[0] : t;
      }
      let r = {
        role: t,
      };
      if (
        (e.name?.value && (r.name = e.name.value),
        e.value?.value && (r.value = e.value.value),
        e.description?.value && (r.description = e.description.value),
        ae.has(t))
      ) {
        let t = l(e);
        t && (r.ref = t);
      }
      if (((o += c(r) + 2), e.childIds?.length)) {
        if (o >= n) {
          if (((s = !0), r.ref == null)) {
            let t = l(e);
            t && (r.ref = t);
          }
          return ((r.collapsed = !0), r);
        }
        o += 15;
        let i = u(e.childIds);
        if (i.length === 1 && Object.keys(r).length === 1 && Cn.has(t)) return ((o -= c(r) + 2 + 15), i[0]);
        i.length > 0 && (r.children = i);
      }
      return r;
    },
    f;
  if (t.rootNodeId) {
    let e = d(a);
    f = e == null ? [] : Array.isArray(e) ? e : [e];
  } else f = a.childIds ? u(a.childIds) : [];
  let p = c(f);
  for (; p > n && f.length > 1;) ((f = f.slice(0, -1)), (s = !0), (p = c(f)));
  return {
    tree: f,
    truncated: s,
  };
}
var En = new Set([
    `paragraph`,
    `listitem`,
    `LabelText`,
    `Legend`,
    `rowgroup`,
    `LayoutTable`,
    `LayoutTableRow`,
    `LayoutTableCell`,
  ]),
  Dn = new Set([`StaticText`, `text`]),
  On = new Set([`none`, `generic`, `MenuListPopup`]),
  kn = new Set([`checkbox`, `radio`, `switch`, `menuitemcheckbox`, `menuitemradio`]),
  An = (e) => e.replace(/\s+/g, ` `).trim();
function jn(e, t) {
  let n = new Map();
  for (let t of e.properties ?? []) n.set(t.name, t.value?.value);
  let r = [],
    i = n.get(`level`);
  if ((i != null && r.push(`level=${i}`), kn.has(t))) {
    let e = n.get(`checked`);
    r.push(`checked=${e === `mixed` ? `mixed` : e === !0 || e === `true`}`);
  }
  let a = n.get(`expanded`);
  (typeof a == `boolean` && r.push(`expanded=${a}`),
    n.get(`selected`) === !0 && r.push(`selected`),
    n.get(`disabled`) === !0 && r.push(`disabled`),
    n.get(`required`) === !0 && r.push(`required`),
    n.get(`readonly`) === !0 && r.push(`readonly`));
  let o = n.get(`invalid`);
  return (
    o != null && o !== `false` && o !== !1 && r.push(`invalid`),
    n.get(`focused`) === !0 && r.push(`focused`),
    r
  );
}
function Mn(e, t) {
  let n = t.maxChars ?? 6e4,
    r = [];
  if (e.length === 0)
    return {
      text: ``,
      truncated: !1,
    };
  let i = new Map();
  for (let t of e) i.set(t.nodeId, t);
  let a = t.interactiveOnly ? wn(e) : null,
    o = 0,
    s = !1,
    c = (e, n, r) => {
      if (Dn.has(n)) return `- text: ${r}`;
      let i = `- ${n}`;
      r && (i += ` ${JSON.stringify(r)}`);
      let a = jn(e, n);
      (ae.has(n) && e.backendDOMNodeId != null && a.unshift(`ref=${fe(t.tabId, e.backendDOMNodeId, n, r)}`),
        a.length > 0 && (i += ` [${a.join(`, `)}]`));
      let o = e.value?.value;
      return (o !== void 0 && o !== `` && (i += `: ${An(String(o))}`), i);
    },
    l = (e) => {
      let t = [];
      for (let n of e.childIds ?? []) {
        let e = i.get(n);
        if (!e || (a && !a.has(n))) continue;
        let r = e.role?.value;
        r !== `InlineTextBox` && (e.ignored || !r || On.has(r) ? t.push(...l(e)) : t.push(e));
      }
      return t;
    },
    u = (e) => An(String(e.name?.value ?? ``)),
    d = (e) => {
      for (;;) {
        if (u(e) !== `` || !En.has(e.role?.value ?? ``)) return e;
        let t = l(e);
        if (t.length !== 1) return e;
        e = t[0];
      }
    },
    f = (e, t) => {
      let n = l(e).map(d),
        r = new Set([t]);
      for (let e of n) Dn.has(e.role?.value ?? ``) || r.add(u(e));
      return n.filter((e) => !Dn.has(e.role?.value ?? ``) || (u(e) !== `` && !r.has(u(e))));
    },
    p = (e, t) => {
      if (s || (a && !a.has(e.nodeId))) return;
      let i = e.role?.value ?? ``,
        l = u(e),
        d = f(e, l);
      if (!l && En.has(i) && d.length === 1) {
        p(d[0], t);
        return;
      }
      let m = `  `.repeat(t) + c(e, i, l);
      if (o + m.length + 1 > n) {
        s = !0;
        return;
      }
      ((o += m.length + 1), r.push(m));
      for (let e of d) p(e, t + 1);
    },
    m = t.rootNodeId ? i.get(t.rootNodeId) : void 0;
  if (m) p(m, 0);
  else for (let t of f(e[0], u(e[0]))) p(t, 0);
  return {
    text: r.join(`
`),
    truncated: s,
  };
}
var Nn = `file-input`,
  Pn = `Array.from(document.querySelectorAll('input[type="file"]')).map((input) => {
  let labelText = (input.labels && input.labels[0] && input.labels[0].textContent || input.getAttribute('aria-label') || '').trim();
  // No label: the nearest ancestor with a short visible text is the upload
  // button the input sits behind ("Select PDF files"); anything longer is the
  // surrounding section and would mislabel it.
  for (let el = input.parentElement, depth = 0; !labelText && el && depth < 4; el = el.parentElement, depth++) {
    const text = (el.innerText || '').trim().replace(/\\s+/g, ' ');
    if (text.length > 0 && text.length <= 80) labelText = text;
  }
  const rect = input.getBoundingClientRect();
  const style = getComputedStyle(input);
  const hidden = style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0' || rect.width === 0 || rect.height === 0;
  return {
    ...(hidden ? { hidden: true } : {}),
    ...(input.id ? { id: input.id } : {}),
    ...(input.name ? { name: input.name } : {}),
    ...(input.accept ? { accept: input.accept } : {}),
    ...(input.multiple ? { multiple: true } : {}),
    ...(labelText ? { label: labelText.slice(0, 80) } : {}),
  };
})`;
async function Fn(e, t = new Set(), n = () => {}) {
  let { result: r } = await E(e, `Runtime.evaluate`, {
      expression: Pn,
      returnByValue: !0,
    }),
    i = r.value ?? [];
  if (i.length === 0)
    return {
      entries: [],
      omitted: 0,
    };
  let { nodeIds: a } = await E(e, `DOM.querySelectorAll`, {
    nodeId: (await E(e, `DOM.getDocument`)).root.nodeId,
    selector: `input[type="file"]`,
  });
  if (a.length !== i.length)
    return {
      entries: [],
      omitted: 0,
    };
  let o = [],
    s = 0;
  for (let r = 0; r < a.length; r++) {
    if (o.length >= 20) {
      s += 1;
      continue;
    }
    let { node: c } = await E(e, `DOM.describeNode`, {
      nodeId: a[r],
    });
    if ((n(), t.has(c.backendNodeId))) continue;
    let l = i[r],
      u = l.label ?? l.id ?? l.name ?? `file input`;
    o.push({
      role: Nn,
      name: u,
      ref: `@${fe(e, c.backendNodeId, Nn, u)}`,
      ...(l.hidden
        ? {
            hidden: !0,
          }
        : {}),
      ...(l.accept
        ? {
            accept: l.accept,
          }
        : {}),
      ...(l.multiple
        ? {
            multiple: !0,
          }
        : {}),
    });
  }
  return {
    entries: o,
    omitted: s,
  };
}
var In = 0.9;
