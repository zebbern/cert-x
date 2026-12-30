// Anthropic JavaScript SDK and its CommonJS interop helpers from the existing extension.
var e = Object.create,
  t = Object.defineProperty,
  n = Object.getOwnPropertyDescriptor,
  r = Object.getOwnPropertyNames,
  i = Object.getPrototypeOf,
  a = Object.prototype.hasOwnProperty,
  o = (e, t) => () => (t || e((t = {
    exports: {}
  }).exports, t), t.exports),
  s = (e, i, o, s) => {
    if (i && typeof i == `object` || typeof i == `function`) for (var c = r(i), l = 0, u = c.length, d; l < u; l++) d = c[l], !a.call(e, d) && d !== o && t(e, d, {
      get: (e => i[e]).bind(null, d),
      enumerable: !(s = n(i, d)) || s.enumerable
    });
    return e;
  },
  c = (n, r, a) => (a = n == null ? {} : e(i(n)), s(r || !n || !n.__esModule ? t(a, `default`, {
    value: n,
    enumerable: !0
  }) : a, n));
function V(e, t, n, r, i) {
  if (r === `m`) throw TypeError(`Private method is not writable`);
  if (r === `a` && !i) throw TypeError(`Private accessor was defined without a setter`);
  if (typeof t == `function` ? e !== t || !i : !t.has(e)) throw TypeError(`Cannot write private member to an object whose class did not declare it`);
  return r === `a` ? i.call(e, n) : i ? i.value = n : t.set(e, n), n;
}
function H(e, t, n, r) {
  if (n === `a` && !r) throw TypeError(`Private accessor was defined without a getter`);
  if (typeof t == `function` ? e !== t || !r : !t.has(e)) throw TypeError(`Cannot read private member from an object whose class did not declare it`);
  return n === `m` ? r : n === `a` ? r.call(e) : r ? r.value : t.get(e);
}
var Hy = function () {
  let {
    crypto: e
  } = globalThis;
  if (e?.randomUUID) return Hy = e.randomUUID.bind(e), e.randomUUID();
  let t = new Uint8Array(1),
    n = e ? () => e.getRandomValues(t)[0] : () => Math.random() * 255 & 255;
  return `10000000-1000-4000-8000-100000000000`.replace(/[018]/g, e => (e ^ n() & 15 >> e / 4).toString(16));
};
function Uy(e) {
  return typeof e == `object` && !!e && (`name` in e && e.name === `AbortError` || `message` in e && String(e.message).includes(`FetchRequestCanceledException`));
}
var Wy = e => {
    if (e instanceof Error) return e;
    if (typeof e == `object` && e) {
      try {
        if (Object.prototype.toString.call(e) === `[object Error]`) {
          let t = Error(e.message, e.cause ? {
            cause: e.cause
          } : {});
          return e.stack && (t.stack = e.stack), e.cause && !t.cause && (t.cause = e.cause), e.name && (t.name = e.name), t;
        }
      } catch {}
      try {
        return Error(JSON.stringify(e));
      } catch {}
    }
    return Error(e);
  },
  U = class extends Error {},
  Gy = class e extends U {
    constructor(t, n, r, i, a) {
      super(`${e.makeMessage(t, n, r)}`), this.status = t, this.headers = i, this.requestID = i?.get(`request-id`), this.error = n, this.type = a ?? null;
    }
    static makeMessage(e, t, n) {
      let r = t?.message ? typeof t.message == `string` ? t.message : JSON.stringify(t.message) : t ? JSON.stringify(t) : n;
      return e && r ? `${e} ${r}` : e ? `${e} status code (no body)` : r || `(no status code or body)`;
    }
    static generate(t, n, r, i) {
      if (!t || !i) return new qy({
        message: r,
        cause: Wy(n)
      });
      let a = n,
        o = a?.error?.type;
      return t === 400 ? new Yy(t, a, r, i, o) : t === 401 ? new Xy(t, a, r, i, o) : t === 403 ? new Zy(t, a, r, i, o) : t === 404 ? new Qy(t, a, r, i, o) : t === 409 ? new $y(t, a, r, i, o) : t === 422 ? new eb(t, a, r, i, o) : t === 429 ? new tb(t, a, r, i, o) : t >= 500 ? new nb(t, a, r, i, o) : new e(t, a, r, i, o);
    }
  },
  Ky = class extends Gy {
    constructor({
      message: e
    } = {}) {
      super(void 0, void 0, e || `Request was aborted.`, void 0);
    }
  },
  qy = class extends Gy {
    constructor({
      message: e,
      cause: t
    }) {
      super(void 0, void 0, e || `Connection error.`, void 0), t && (this.cause = t);
    }
  },
  Jy = class extends qy {
    constructor({
      message: e
    } = {}) {
      super({
        message: e ?? `Request timed out.`
      });
    }
  },
  Yy = class extends Gy {},
  Xy = class extends Gy {},
  Zy = class extends Gy {},
  Qy = class extends Gy {},
  $y = class extends Gy {},
  eb = class extends Gy {},
  tb = class extends Gy {},
  nb = class extends Gy {},
  rb = /^[a-z][a-z0-9+.-]*:/i,
  ib = e => rb.test(e),
  ab = e => (ab = Array.isArray, ab(e)),
  ob = ab;
function sb(e) {
  return typeof e == `object` ? e ?? {} : {};
}
function cb(e) {
  if (!e) return !0;
  for (let t in e) return !1;
  return !0;
}
function lb(e, t) {
  return Object.prototype.hasOwnProperty.call(e, t);
}
var ub = (e, t) => {
    if (typeof t != `number` || !Number.isInteger(t)) throw new U(`${e} must be an integer`);
    if (t < 0) throw new U(`${e} must be a positive integer`);
    return t;
  },
  db = e => {
    try {
      return JSON.parse(e);
    } catch {
      return;
    }
  },
  fb = e => new Promise(t => setTimeout(t, e)),
  pb = `0.95.2`,
  mb = () => typeof window < `u` && window.document !== void 0 && typeof navigator < `u`;
function hb() {
  return typeof Deno < `u` && Deno.build != null ? `deno` : typeof EdgeRuntime < `u` ? `edge` : Object.prototype.toString.call(globalThis.process === void 0 ? 0 : globalThis.process) === `[object process]` ? `node` : `unknown`;
}
var gb = () => {
  let e = hb();
  if (e === `deno`) return {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pb,
    "X-Stainless-OS": yb(Deno.build.os),
    "X-Stainless-Arch": vb(Deno.build.arch),
    "X-Stainless-Runtime": `deno`,
    "X-Stainless-Runtime-Version": typeof Deno.version == `string` ? Deno.version : Deno.version?.deno ?? `unknown`
  };
  if (typeof EdgeRuntime < `u`) return {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pb,
    "X-Stainless-OS": `Unknown`,
    "X-Stainless-Arch": `other:${EdgeRuntime}`,
    "X-Stainless-Runtime": `edge`,
    "X-Stainless-Runtime-Version": globalThis.process.version
  };
  if (e === `node`) return {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pb,
    "X-Stainless-OS": yb(globalThis.process.platform ?? `unknown`),
    "X-Stainless-Arch": vb(globalThis.process.arch ?? `unknown`),
    "X-Stainless-Runtime": `node`,
    "X-Stainless-Runtime-Version": globalThis.process.version ?? `unknown`
  };
  let t = _b();
  return t ? {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pb,
    "X-Stainless-OS": `Unknown`,
    "X-Stainless-Arch": `unknown`,
    "X-Stainless-Runtime": `browser:${t.browser}`,
    "X-Stainless-Runtime-Version": t.version
  } : {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pb,
    "X-Stainless-OS": `Unknown`,
    "X-Stainless-Arch": `unknown`,
    "X-Stainless-Runtime": `unknown`,
    "X-Stainless-Runtime-Version": `unknown`
  };
};
function _b() {
  if (typeof navigator > `u` || !navigator) return null;
  for (let {
    key: e,
    pattern: t
  } of [{
    key: `edge`,
    pattern: /Edge(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/
  }, {
    key: `ie`,
    pattern: /MSIE(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/
  }, {
    key: `ie`,
    pattern: /Trident(?:.*rv\:(\d+)\.(\d+)(?:\.(\d+))?)?/
  }, {
    key: `chrome`,
    pattern: /Chrome(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/
  }, {
    key: `firefox`,
    pattern: /Firefox(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/
  }, {
    key: `safari`,
    pattern: /(?:Version\W+(\d+)\.(\d+)(?:\.(\d+))?)?(?:\W+Mobile\S*)?\W+Safari/
  }]) {
    let n = t.exec(navigator.userAgent);
    if (n) return {
      browser: e,
      version: `${n[1] || 0}.${n[2] || 0}.${n[3] || 0}`
    };
  }
  return null;
}
var vb = e => e === `x32` ? `x32` : e === `x86_64` || e === `x64` ? `x64` : e === `arm` ? `arm` : e === `aarch64` || e === `arm64` ? `arm64` : e ? `other:${e}` : `unknown`,
  yb = e => (e = e.toLowerCase(), e.includes(`ios`) ? `iOS` : e === `android` ? `Android` : e === `darwin` ? `MacOS` : e === `win32` ? `Windows` : e === `freebsd` ? `FreeBSD` : e === `openbsd` ? `OpenBSD` : e === `linux` ? `Linux` : e ? `Other:${e}` : `Unknown`),
  bb,
  xb = () => bb ??= gb();
function Sb() {
  if (typeof fetch < `u`) return fetch;
  throw Error("`fetch` is not defined as a global; Either pass `fetch` to the client, `new Anthropic({ fetch })` or polyfill the global, `globalThis.fetch = fetch`");
}
function Cb(...e) {
  let t = globalThis.ReadableStream;
  if (t === void 0) throw Error("`ReadableStream` is not defined as a global; You will need to polyfill it, `globalThis.ReadableStream = ReadableStream`");
  return new t(...e);
}
function wb(e) {
  let t = Symbol.asyncIterator in e ? e[Symbol.asyncIterator]() : e[Symbol.iterator]();
  return Cb({
    start() {},
    async pull(e) {
      let {
        done: n,
        value: r
      } = await t.next();
      n ? e.close() : e.enqueue(r);
    },
    async cancel() {
      await t.return?.();
    }
  });
}
function Tb(e) {
  if (e[Symbol.asyncIterator]) return e;
  let t = e.getReader();
  return {
    async next() {
      try {
        let e = await t.read();
        return e?.done && t.releaseLock(), e;
      } catch (e) {
        throw t.releaseLock(), e;
      }
    },
    async return() {
      let e = t.cancel();
      return t.releaseLock(), await e, {
        done: !0,
        value: void 0
      };
    },
    [Symbol.asyncIterator]() {
      return this;
    }
  };
}
async function Eb(e) {
  if (typeof e != `object` || !e) return;
  if (e[Symbol.asyncIterator]) {
    await e[Symbol.asyncIterator]().return?.();
    return;
  }
  let t = e.getReader(),
    n = t.cancel();
  t.releaseLock(), await n;
}
var Db = ({
    headers: e,
    body: t
  }) => ({
    bodyHeaders: {
      "content-type": `application/json`
    },
    body: JSON.stringify(t)
  }),
  Ob = `RFC3986`,
  kb = e => String(e),
  Ab = {
    RFC1738: e => String(e).replace(/%20/g, `+`),
    RFC3986: kb
  },
  jb = (e, t) => (jb = Object.hasOwn ?? Function.prototype.call.bind(Object.prototype.hasOwnProperty), jb(e, t)),
  Mb = (() => {
    let e = [];
    for (let t = 0; t < 256; ++t) e.push(`%` + ((t < 16 ? `0` : ``) + t.toString(16)).toUpperCase());
    return e;
  })(),
  Nb = 1024,
  Pb = (e, t, n, r, i) => {
    if (e.length === 0) return e;
    let a = e;
    if (typeof e == `symbol` ? a = Symbol.prototype.toString.call(e) : typeof e != `string` && (a = String(e)), n === `iso-8859-1`) return escape(a).replace(/%u[0-9a-f]{4}/gi, function (e) {
      return `%26%23` + parseInt(e.slice(2), 16) + `%3B`;
    });
    let o = ``;
    for (let e = 0; e < a.length; e += Nb) {
      let t = a.length >= Nb ? a.slice(e, e + Nb) : a,
        n = [];
      for (let e = 0; e < t.length; ++e) {
        let r = t.charCodeAt(e);
        if (r === 45 || r === 46 || r === 95 || r === 126 || r >= 48 && r <= 57 || r >= 65 && r <= 90 || r >= 97 && r <= 122 || i === `RFC1738` && (r === 40 || r === 41)) {
          n[n.length] = t.charAt(e);
          continue;
        }
        if (r < 128) {
          n[n.length] = Mb[r];
          continue;
        }
        if (r < 2048) {
          n[n.length] = Mb[192 | r >> 6] + Mb[128 | r & 63];
          continue;
        }
        if (r < 55296 || r >= 57344) {
          n[n.length] = Mb[224 | r >> 12] + Mb[128 | r >> 6 & 63] + Mb[128 | r & 63];
          continue;
        }
        e += 1, r = 65536 + ((r & 1023) << 10 | t.charCodeAt(e) & 1023), n[n.length] = Mb[240 | r >> 18] + Mb[128 | r >> 12 & 63] + Mb[128 | r >> 6 & 63] + Mb[128 | r & 63];
      }
      o += n.join(``);
    }
    return o;
  };
function Fb(e) {
  return !e || typeof e != `object` ? !1 : !!(e.constructor && e.constructor.isBuffer && e.constructor.isBuffer(e));
}
function Ib(e, t) {
  if (ab(e)) {
    let n = [];
    for (let r = 0; r < e.length; r += 1) n.push(t(e[r]));
    return n;
  }
  return t(e);
}
var Lb = {
    brackets(e) {
      return String(e) + `[]`;
    },
    comma: `comma`,
    indices(e, t) {
      return String(e) + `[` + t + `]`;
    },
    repeat(e) {
      return String(e);
    }
  },
  Rb = function (e, t) {
    Array.prototype.push.apply(e, ab(t) ? t : [t]);
  },
  zb,
  Bb = {
    addQueryPrefix: !1,
    allowDots: !1,
    allowEmptyArrays: !1,
    arrayFormat: `indices`,
    charset: `utf-8`,
    charsetSentinel: !1,
    delimiter: `&`,
    encode: !0,
    encodeDotInKeys: !1,
    encoder: Pb,
    encodeValuesOnly: !1,
    format: Ob,
    formatter: kb,
    indices: !1,
    serializeDate(e) {
      return (zb ??= Function.prototype.call.bind(Date.prototype.toISOString))(e);
    },
    skipNulls: !1,
    strictNullHandling: !1
  };
function Vb(e) {
  return typeof e == `string` || typeof e == `number` || typeof e == `boolean` || typeof e == `symbol` || typeof e == `bigint`;
}
var Hb = {};
function Ub(e, t, n, r, i, a, o, s, c, l, u, d, f, p, m, h, g, _) {
  let v = e,
    y = _,
    b = 0,
    x = !1;
  for (; (y = y.get(Hb)) !== void 0 && !x;) {
    let t = y.get(e);
    if (b += 1, t !== void 0) {
      if (t === b) throw RangeError(`Cyclic object value`);
      x = !0;
    }
    y.get(Hb) === void 0 && (b = 0);
  }
  if (typeof l == `function` ? v = l(t, v) : v instanceof Date ? v = f?.(v) : n === `comma` && ab(v) && (v = Ib(v, function (e) {
    return e instanceof Date ? f?.(e) : e;
  })), v === null) {
    if (a) return c && !h ? c(t, Bb.encoder, g, `key`, p) : t;
    v = ``;
  }
  if (Vb(v) || Fb(v)) {
    if (c) {
      let e = h ? t : c(t, Bb.encoder, g, `key`, p);
      return [m?.(e) + `=` + m?.(c(v, Bb.encoder, g, `value`, p))];
    }
    return [m?.(t) + `=` + m?.(String(v))];
  }
  let S = [];
  if (v === void 0) return S;
  let C;
  if (n === `comma` && ab(v)) h && c && (v = Ib(v, c)), C = [{
    value: v.length > 0 ? v.join(`,`) || null : void 0
  }];else if (ab(l)) C = l;else {
    let e = Object.keys(v);
    C = u ? e.sort(u) : e;
  }
  let ee = s ? String(t).replace(/\./g, `%2E`) : String(t),
    w = r && ab(v) && v.length === 1 ? ee + `[]` : ee;
  if (i && ab(v) && v.length === 0) return w + `[]`;
  for (let t = 0; t < C.length; ++t) {
    let y = C[t],
      x = typeof y == `object` && y.value !== void 0 ? y.value : v[y];
    if (o && x === null) continue;
    let ee = d && s ? y.replace(/\./g, `%2E`) : y,
      te = ab(v) ? typeof n == `function` ? n(w, ee) : w : w + (d ? `.` + ee : `[` + ee + `]`);
    _.set(e, b);
    let ne = new WeakMap();
    ne.set(Hb, _), Rb(S, Ub(x, te, n, r, i, a, o, s, n === `comma` && h && ab(v) ? null : c, l, u, d, f, p, m, h, g, ne));
  }
  return S;
}
function Wb(e = Bb) {
  if (e.allowEmptyArrays !== void 0 && typeof e.allowEmptyArrays != `boolean`) throw TypeError("`allowEmptyArrays` option can only be `true` or `false`, when provided");
  if (e.encodeDotInKeys !== void 0 && typeof e.encodeDotInKeys != `boolean`) throw TypeError("`encodeDotInKeys` option can only be `true` or `false`, when provided");
  if (e.encoder !== null && e.encoder !== void 0 && typeof e.encoder != `function`) throw TypeError(`Encoder has to be a function.`);
  let t = e.charset || Bb.charset;
  if (e.charset !== void 0 && e.charset !== `utf-8` && e.charset !== `iso-8859-1`) throw TypeError(`The charset option must be either utf-8, iso-8859-1, or undefined`);
  let n = Ob;
  if (e.format !== void 0) {
    if (!jb(Ab, e.format)) throw TypeError(`Unknown format option provided.`);
    n = e.format;
  }
  let r = Ab[n],
    i = Bb.filter;
  (typeof e.filter == `function` || ab(e.filter)) && (i = e.filter);
  let a;
  if (a = e.arrayFormat && e.arrayFormat in Lb ? e.arrayFormat : `indices` in e ? e.indices ? `indices` : `repeat` : Bb.arrayFormat, `commaRoundTrip` in e && typeof e.commaRoundTrip != `boolean`) throw TypeError("`commaRoundTrip` must be a boolean, or absent");
  let o = e.allowDots === void 0 ? e.encodeDotInKeys ? !0 : Bb.allowDots : !!e.allowDots;
  return {
    addQueryPrefix: typeof e.addQueryPrefix == `boolean` ? e.addQueryPrefix : Bb.addQueryPrefix,
    allowDots: o,
    allowEmptyArrays: typeof e.allowEmptyArrays == `boolean` ? !!e.allowEmptyArrays : Bb.allowEmptyArrays,
    arrayFormat: a,
    charset: t,
    charsetSentinel: typeof e.charsetSentinel == `boolean` ? e.charsetSentinel : Bb.charsetSentinel,
    commaRoundTrip: !!e.commaRoundTrip,
    delimiter: e.delimiter === void 0 ? Bb.delimiter : e.delimiter,
    encode: typeof e.encode == `boolean` ? e.encode : Bb.encode,
    encodeDotInKeys: typeof e.encodeDotInKeys == `boolean` ? e.encodeDotInKeys : Bb.encodeDotInKeys,
    encoder: typeof e.encoder == `function` ? e.encoder : Bb.encoder,
    encodeValuesOnly: typeof e.encodeValuesOnly == `boolean` ? e.encodeValuesOnly : Bb.encodeValuesOnly,
    filter: i,
    format: n,
    formatter: r,
    serializeDate: typeof e.serializeDate == `function` ? e.serializeDate : Bb.serializeDate,
    skipNulls: typeof e.skipNulls == `boolean` ? e.skipNulls : Bb.skipNulls,
    sort: typeof e.sort == `function` ? e.sort : null,
    strictNullHandling: typeof e.strictNullHandling == `boolean` ? e.strictNullHandling : Bb.strictNullHandling
  };
}
function Gb(e, t = {}) {
  let n = e,
    r = Wb(t),
    i,
    a;
  typeof r.filter == `function` ? (a = r.filter, n = a(``, n)) : ab(r.filter) && (a = r.filter, i = a);
  let o = [];
  if (typeof n != `object` || !n) return ``;
  let s = Lb[r.arrayFormat],
    c = s === `comma` && r.commaRoundTrip;
  i ||= Object.keys(n), r.sort && i.sort(r.sort);
  let l = new WeakMap();
  for (let e = 0; e < i.length; ++e) {
    let t = i[e];
    r.skipNulls && n[t] === null || Rb(o, Ub(n[t], t, s, c, r.allowEmptyArrays, r.strictNullHandling, r.skipNulls, r.encodeDotInKeys, r.encode ? r.encoder : null, r.filter, r.sort, r.allowDots, r.serializeDate, r.format, r.formatter, r.encodeValuesOnly, r.charset, l));
  }
  let u = o.join(r.delimiter),
    d = r.addQueryPrefix === !0 ? `?` : ``;
  return r.charsetSentinel && (r.charset === `iso-8859-1` ? d += `utf8=%26%2310003%3B&` : d += `utf8=%E2%9C%93&`), u.length > 0 ? d + u : ``;
}
function Kb(e) {
  return Gb(e, {
    arrayFormat: `brackets`
  });
}
var qb = o((e, t) => {
    t.exports = {};
  }),
  Jb = `urn:ietf:params:oauth:grant-type:jwt-bearer`,
  Yb = `refresh_token`,
  Xb = `/v1/oauth/token`,
  Zb = `oauth-2025-04-20`,
  Qb = `oidc-federation-2026-04-01`,
  $b = 1 << 20;
function ex(e) {
  if (!e) return;
  let t;
  try {
    t = new URL(e);
  } catch (t) {
    throw new W(`Invalid token endpoint base URL "${e}": ${t}`);
  }
  if (t.protocol === `https:`) return;
  let n = t.hostname.toLowerCase().replace(/^\[|\]$/g, ``);
  if (!(t.protocol === `http:` && (n === `localhost` || n === `127.0.0.1` || n === `::1`))) throw new W(`Refusing to send credential over non-https token endpoint "${e}"`);
}
async function tx(e, t) {
  let n = await sx(e),
    r;
  try {
    r = JSON.parse(n);
  } catch {
    throw new W(`Token endpoint returned non-JSON response (status ${e.status})`, e.status, ix(n), t);
  }
  if (!r.access_token) throw new W(`Token endpoint response missing access_token: ${JSON.stringify(ix(r))}`, e.status, ix(r), t);
  if (r.token_type && r.token_type.toLowerCase() !== `bearer`) throw new W(`Token endpoint response: unsupported token_type "${r.token_type}" (want Bearer)`, e.status, ix(r), t);
  return r;
}
var nx = 2e3,
  rx = new Set([`error`, `error_description`, `error_uri`]);
function ix(e) {
  if (e == null) return e;
  if (typeof e == `string`) {
    let t;
    try {
      t = JSON.parse(e);
    } catch {
      return e.length <= nx ? e : e.slice(0, nx) + `... <${e.length - nx} more chars>`;
    }
    return JSON.stringify(ix(t));
  }
  if (typeof e == `object` && !Array.isArray(e)) {
    let t = {};
    for (let [n, r] of Object.entries(e)) rx.has(n) && (t[n] = r);
    return t;
  }
  return null;
}
async function ax(e, t = e => console.warn(`anthropic-sdk: ${e}`)) {
  if (typeof process > `u` || process.platform === `win32`) return;
  let n = await Promise.resolve().then(() => c(qb(), 1)),
    r = e,
    i;
  try {
    r = await n.promises.realpath(e), i = await n.promises.stat(r);
  } catch {
    return;
  }
  let a = i.mode & 511;
  if (a & 18) throw new W(`Credentials file at ${r} is group/world-writable (mode 0o${a.toString(8)}); this allows other local users to plant tokens. Run \`chmod 600 ${r}\`.`);
  if (a & 36) throw new W(`Credentials file at ${r} is group/world-readable (mode 0o${a.toString(8)}); run \`chmod 600 ${r}\` before retrying.`);
  typeof process.getuid == `function` && i.uid !== process.getuid() && t(`credentials file at ${r} is owned by uid ${i.uid} (current process uid ${process.getuid()}); verify this is intentional.`);
}
async function ox(e, t) {
  let n = await Promise.resolve().then(() => c(qb(), 1)),
    r = (await Promise.resolve().then(() => c(qb(), 1))).dirname(e);
  await n.promises.mkdir(r, {
    recursive: !0,
    mode: 448
  });
  let i = `${e}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    let r = await n.promises.open(i, `w`, 384);
    try {
      await r.writeFile(JSON.stringify(t, null, 2)), await r.sync();
    } finally {
      await r.close();
    }
    await n.promises.rename(i, e);
  } catch (e) {
    throw await n.promises.unlink(i).catch(() => {}), e;
  }
  try {
    let e = await n.promises.open(r, `r`);
    try {
      await e.sync();
    } finally {
      await e.close();
    }
  } catch {}
}
async function sx(e) {
  if (!e.body) return ``;
  let t = e.body.getReader(),
    n = [],
    r = 0;
  for (;;) {
    let {
      done: e,
      value: i
    } = await t.read();
    if (e) break;
    if (r + i.length > $b) {
      let e = $b - r;
      e > 0 && n.push(i.subarray(0, e)), await t.cancel();
      break;
    }
    n.push(i), r += i.length;
  }
  let i;
  if (n.length === 1) i = n[0];else {
    i = new Uint8Array(n.reduce((e, t) => e + t.length, 0));
    let e = 0;
    for (let t of n) i.set(t, e), e += t.length;
  }
  return new TextDecoder(`utf-8`).decode(i);
}
var W = class extends U {
  constructor(e, t = null, n = null, r = null) {
    super(e), this.statusCode = t, this.body = n, this.requestId = r;
  }
};
function cx() {
  return Math.floor(Date.now() / 1e3);
}
var lx = class {
    constructor(e, t) {
      this.cached = null, this.pendingRefresh = null, this.nextForce = !1, this.lastAdvisoryError = 0, this.provider = e, this.onAdvisoryRefreshError = t;
    }
    async getToken() {
      let e = this.nextForce;
      this.nextForce = !1;
      let t = this.cached;
      if (e || t == null) return (await this.refresh(e)).token;
      if (t.expiresAt == null) return t.token;
      let n = t.expiresAt - cx();
      return n > 120 ? t.token : n > 30 ? (this.backgroundRefresh(), t.token) : (await this.refresh()).token;
    }
    invalidate() {
      this.cached = null, this.nextForce = !0;
    }
    refresh(e = !1) {
      return this.pendingRefresh && !e ? this.pendingRefresh : this.doRefresh(e);
    }
    backgroundRefresh() {
      this.pendingRefresh || cx() - this.lastAdvisoryError < 5 || this.doRefresh().catch(e => {
        this.lastAdvisoryError = cx(), this.onAdvisoryRefreshError?.(e);
      });
    }
    doRefresh(e = !1) {
      return this.pendingRefresh = this.provider(e ? {
        forceRefresh: !0
      } : void 0).then(e => (this.cached = e, this.pendingRefresh = null, e), e => {
        throw this.pendingRefresh = null, e;
      }), this.pendingRefresh;
    }
  },
  G = e => {
    if (globalThis.process !== void 0) return globalThis.process.env?.[e]?.trim() || void 0;
    if (globalThis.Deno !== void 0) return globalThis.Deno.env?.get?.(e)?.trim() || void 0;
  };
function ux(e) {
  let t = 0;
  for (let n of e) t += n.length;
  let n = new Uint8Array(t),
    r = 0;
  for (let t of e) n.set(t, r), r += t.length;
  return n;
}
var dx;
function fx(e) {
  let t;
  return (dx ??= (t = new globalThis.TextEncoder(), t.encode.bind(t)))(e);
}
var px;
function mx(e) {
  let t;
  return (px ??= (t = new globalThis.TextDecoder(), t.decode.bind(t)))(e);
}
var hx = {
    off: 0,
    error: 200,
    warn: 300,
    info: 400,
    debug: 500
  },
  gx = (e, t, n) => {
    if (e) {
      if (lb(hx, e)) return e;
      xx(n).warn(`${t} was set to ${JSON.stringify(e)}, expected one of ${JSON.stringify(Object.keys(hx))}`);
    }
  };
function _x() {}
function vx(e, t, n) {
  return !t || hx[e] > hx[n] ? _x : t[e].bind(t);
}
var yx = {
    error: _x,
    warn: _x,
    info: _x,
    debug: _x
  },
  bx = new WeakMap();
function xx(e) {
  let t = e.logger,
    n = e.logLevel ?? `off`;
  if (!t) return yx;
  let r = bx.get(t);
  if (r && r[0] === n) return r[1];
  let i = {
    error: vx(`error`, t, n),
    warn: vx(`warn`, t, n),
    info: vx(`info`, t, n),
    debug: vx(`debug`, t, n)
  };
  return bx.set(t, [n, i]), i;
}
var Sx = e => (e.options && (e.options = {
    ...e.options
  }, delete e.options.headers), e.headers &&= Object.fromEntries((e.headers instanceof Headers ? [...e.headers] : Object.entries(e.headers)).map(([e, t]) => [e, e.toLowerCase() === `authorization` || e.toLowerCase() === `api-key` || e.toLowerCase() === `x-api-key` || e.toLowerCase() === `cookie` || e.toLowerCase() === `set-cookie` ? `***` : t])), `retryOfRequestLogID` in e && (e.retryOfRequestLogID && (e.retryOf = e.retryOfRequestLogID), delete e.retryOfRequestLogID), e),
  Cx = /^[A-Za-z0-9_.-]+$/;
function wx(e) {
  if (!e) throw Error(`profile name is empty`);
  if (e === `.` || e === `..`) throw Error(`profile name "${e}" is not allowed`);
  if (e.includes(`/`) || e.includes(`\\`)) throw Error(`profile name "${e}" must not contain path separators`);
  if (!Cx.test(e)) throw Error(`profile name "${e}" contains disallowed characters (allowed: letters, digits, '_', '.', '-')`);
}
var Tx = async e => {
    var t, n;
    let r = await Dx();
    if (r === null) return null;
    let i = e ?? (await kx());
    if (i === null) return null;
    wx(i);
    let a = await Promise.resolve().then(() => c(qb(), 1)),
      o = (await Promise.resolve().then(() => c(qb(), 1))).join(r, `configs`, `${i}.json`),
      s;
    try {
      s = await a.promises.readFile(o, `utf-8`);
    } catch (e) {
      if (e?.code !== `ENOENT`) throw Error(`failed to read config file ${o}: ${e}`);
      s = null;
    }
    if (s === null) {
      let e = G(`ANTHROPIC_ORGANIZATION_ID`),
        t = G(`ANTHROPIC_IDENTITY_TOKEN_FILE`),
        n = G(`ANTHROPIC_FEDERATION_RULE_ID`);
      return n && e ? {
        fromFile: !1,
        config: {
          organization_id: e,
          workspace_id: G(`ANTHROPIC_WORKSPACE_ID`),
          base_url: G(`ANTHROPIC_BASE_URL`),
          authentication: {
            type: `oidc_federation`,
            federation_rule_id: n,
            service_account_id: G(`ANTHROPIC_SERVICE_ACCOUNT_ID`),
            identity_token: t ? {
              source: `file`,
              path: t
            } : void 0,
            scope: G(`ANTHROPIC_SCOPE`)
          }
        }
      } : null;
    }
    let l;
    try {
      l = JSON.parse(s);
    } catch (e) {
      throw Error(`failed to parse config file ${o}: ${e}`);
    }
    if (!l.authentication) throw Error(`config file ${o} is missing "authentication"`);
    let u = l.authentication.type;
    if (u !== `oidc_federation` && u !== `user_oauth`) throw Error(`authentication.type "${u}" is not a known authentication type`);
    if (l.organization_id ??= G(`ANTHROPIC_ORGANIZATION_ID`), l.workspace_id ??= G(`ANTHROPIC_WORKSPACE_ID`), l.base_url ??= G(`ANTHROPIC_BASE_URL`), (t = l.authentication).scope ?? (t.scope = G(`ANTHROPIC_SCOPE`)), l.authentication.type === `oidc_federation`) {
      if (!l.authentication.identity_token) {
        let e = G(`ANTHROPIC_IDENTITY_TOKEN_FILE`);
        e && (l.authentication.identity_token = {
          source: `file`,
          path: e
        });
      }
      l.authentication.federation_rule_id || (l.authentication.federation_rule_id = G(`ANTHROPIC_FEDERATION_RULE_ID`) ?? ``), (n = l.authentication).service_account_id ?? (n.service_account_id = G(`ANTHROPIC_SERVICE_ACCOUNT_ID`));
    }
    return {
      config: l,
      fromFile: !0
    };
  },
  Ex = async (e, t) => {
    if (e?.authentication.credentials_path) return e.authentication.credentials_path;
    let n = await Dx();
    if (!n) return null;
    let r = t ?? (await kx());
    return r ? (wx(r), (await Promise.resolve().then(() => c(qb(), 1))).join(n, `credentials`, `${r}.json`)) : null;
  },
  Dx = async () => {
    if (!Ox()) return null;
    let e = await Promise.resolve().then(() => c(qb(), 1)),
      t = G(`ANTHROPIC_CONFIG_DIR`);
    if (t) return t;
    if (xb()[`X-Stainless-OS`] === `Windows`) {
      let t = G(`APPDATA`);
      if (t) return e.join(t, `Anthropic`);
      let n = G(`USERPROFILE`);
      return n ? e.join(n, `AppData`, `Roaming`, `Anthropic`) : null;
    }
    let n = G(`XDG_CONFIG_HOME`);
    if (n) return e.join(n, `anthropic`);
    let r = G(`HOME`);
    return r ? e.join(r, `.config`, `anthropic`) : null;
  },
  Ox = () => {
    let e = xb()[`X-Stainless-Runtime`];
    return e === `node` || e === `deno`;
  },
  kx = async () => {
    let e = await Dx();
    if (!e) return null;
    let t = G(`ANTHROPIC_PROFILE`);
    if (t) return t;
    let n = await Promise.resolve().then(() => c(qb(), 1)),
      r = (await Promise.resolve().then(() => c(qb(), 1))).join(e, `active_config`);
    try {
      return (await n.promises.readFile(r, `utf-8`)).trim() || `default`;
    } catch (e) {
      if (e?.code !== `ENOENT`) throw Error(`failed to read ${r}: ${e}`);
      return `default`;
    }
  };
function Ax(e) {
  if (!e) throw new U(`Identity token file path is empty`);
  return async () => {
    let t = await Promise.resolve().then(() => c(qb(), 1)),
      n;
    try {
      n = await t.promises.readFile(e, `utf-8`);
    } catch (t) {
      throw new U(`Failed to read identity token file at ${e}: ${t}`);
    }
    let r = n.trim();
    if (!r) throw new U(`Identity token file at ${e} is empty`);
    return r;
  };
}
function jx(e) {
  if (!e) throw new U(`Identity token value is empty`);
  return () => e;
}
function Mx(e) {
  return async () => {
    ex(e.baseURL);
    let t = await e.identityTokenProvider();
    if (t.length > 16 * 1024) throw new W(`Identity token is ${Math.ceil(t.length / 1024)} KiB, exceeds the 16 KiB assertion limit`);
    let n = {
      grant_type: Jb,
      assertion: t,
      federation_rule_id: e.federationRuleId,
      organization_id: e.organizationId
    };
    e.serviceAccountId && (n.service_account_id = e.serviceAccountId), e.workspaceId && (n.workspace_id = e.workspaceId);
    let r = `${e.baseURL}${Xb}`,
      i;
    try {
      i = await e.fetch(r, {
        method: `POST`,
        headers: {
          "Content-Type": `application/json`,
          "anthropic-beta": `${Zb},${Qb}`,
          "User-Agent": e.userAgent || `anthropic-sdk-typescript/0.95.2 oidcFederationProvider`
        },
        body: JSON.stringify(n)
      });
    } catch (e) {
      throw new W(`Failed to reach token endpoint ${r}: ${e}`);
    }
    let a = i.headers.get(`Request-Id`);
    if (!i.ok) {
      let t = ix(await i.text().catch(() => ``)),
        n = ``;
      throw i.status === 401 && (n = ` Ensure your federation rule matches your identity token. ${e.workspaceId ? `` : "If your federation rule is scoped to multiple workspaces, set the ANTHROPIC_WORKSPACE_ID environment variable, the 'workspace_id' config key, or the `workspaceId` option. "}View your authentication events in the Workload identity page of Claude Console for more details.`), new W(`Token exchange failed with status ${i.status}${a ? ` (request-id ${a})` : ``}: ${t}${n}`, i.status, t, a);
    }
    let o = await tx(i, a),
      s = Number(o.expires_in);
    if (!Number.isFinite(s)) throw new W(`Token endpoint response missing required fields: ${JSON.stringify(ix(o))}`, i.status, ix(o), a);
    return {
      token: o.access_token,
      expiresAt: cx() + s
    };
  };
}
function Nx(e) {
  return async t => {
    let n = await Promise.resolve().then(() => c(qb(), 1));
    await ax(e.credentialsPath, e.onSafetyWarning);
    let r;
    try {
      r = await n.promises.readFile(e.credentialsPath, `utf-8`);
    } catch (t) {
      throw new W(`Credentials file not found at ${e.credentialsPath}: ${t}`);
    }
    let i;
    try {
      i = JSON.parse(r);
    } catch (t) {
      throw new W(`Credentials file at ${e.credentialsPath} is not valid JSON: ${t}`);
    }
    let a = i.access_token;
    if (!a) throw new W(`Credentials file at ${e.credentialsPath} must include 'access_token'`);
    let o = i.expires_at;
    if (!t?.forceRefresh && (o == null || cx() < o - 30)) return {
      token: a,
      expiresAt: o ?? null
    };
    let s = i.refresh_token;
    if (!e.clientId || !s) throw new W(`Access token at ${e.credentialsPath} has expired and no refresh is available (client_id ${e.clientId ? `set` : `empty`}, refresh_token ${s ? `set` : `empty`})`);
    ex(e.baseURL);
    let l = {
        grant_type: Yb,
        refresh_token: s,
        client_id: e.clientId
      },
      u = `${e.baseURL}${Xb}`,
      d;
    try {
      d = await e.fetch(u, {
        method: `POST`,
        headers: {
          "Content-Type": `application/json`,
          "anthropic-beta": Zb,
          "User-Agent": e.userAgent || `anthropic-sdk-typescript/0.95.2 userOAuthProvider`
        },
        body: JSON.stringify(l)
      });
    } catch (e) {
      throw new W(`User OAuth refresh failed to reach token endpoint: ${e}`);
    }
    let f = d.headers.get(`Request-Id`);
    if (!d.ok) {
      let e = await d.text().catch(() => ``);
      throw new W(`User OAuth refresh failed (HTTP ${d.status}): ${ix(e)}`, d.status, ix(e), f);
    }
    let p = await tx(d, f),
      m = Number(p.expires_in);
    if (!Number.isFinite(m)) throw new W(`User OAuth refresh response missing or invalid expires_in: ${JSON.stringify(ix(p))}`, d.status, ix(p), f);
    let h = cx() + m,
      g = p.refresh_token || s;
    return await ox(e.credentialsPath, {
      ...i,
      version: `1.0`,
      type: `oauth_token`,
      access_token: p.access_token,
      expires_at: h,
      refresh_token: g
    }), {
      token: p.access_token,
      expiresAt: h
    };
  };
}
function Px(e, t) {
  let n = Ix(e, e.authentication.credentials_path ?? null, (e.base_url || t.baseURL).replace(/\/+$/, ``), t),
    r = {};
  return e.workspace_id && e.authentication.type === `user_oauth` && (r[`anthropic-workspace-id`] = e.workspace_id), {
    provider: n,
    extraHeaders: r,
    baseURL: e.base_url || void 0
  };
}
async function Fx(e, t) {
  let n = await Tx(t);
  if (!n) return null;
  let {
    config: r,
    fromFile: i
  } = n;
  return Px(r.authentication.credentials_path || !i ? r : {
    ...r,
    authentication: {
      ...r.authentication,
      credentials_path: (await Ex(r, t)) ?? void 0
    }
  }, e);
}
function Ix(e, t, n, r) {
  switch (e.authentication.type) {
    case `oidc_federation`:
      {
        let i = e.authentication,
          a = Lx(i);
        if (!a) throw new W(`oidc_federation config requires an identity token (set authentication.identity_token, ANTHROPIC_IDENTITY_TOKEN_FILE, or ANTHROPIC_IDENTITY_TOKEN)`);
        if (!i.federation_rule_id) throw new W(`oidc_federation config requires 'federation_rule_id'. Set it in authentication.federation_rule_id in your profile, or via ANTHROPIC_FEDERATION_RULE_ID (profile takes precedence).`);
        if (!e.organization_id) throw new W(`oidc_federation config requires organization_id (set ANTHROPIC_ORGANIZATION_ID or config.organization_id)`);
        let o = Mx({
          identityTokenProvider: a,
          federationRuleId: i.federation_rule_id,
          organizationId: e.organization_id,
          serviceAccountId: i.service_account_id,
          workspaceId: e.workspace_id,
          baseURL: n,
          fetch: r.fetch,
          userAgent: r.userAgent
        });
        return t ? Rx(o, t, r.onCacheWriteError, r.onSafetyWarning) : o;
      }
    case `user_oauth`:
      if (!t) throw new W(`user_oauth config requires authentication.credentials_path (or load via a profile so it defaults to <config_dir>/credentials/<profile>.json)`);
      return Nx({
        credentialsPath: t,
        clientId: e.authentication.client_id,
        baseURL: n,
        fetch: r.fetch,
        userAgent: r.userAgent,
        onSafetyWarning: r.onSafetyWarning
      });
    default:
      {
        let t = e.authentication.type;
        throw new W(`authentication.type "${t}" is not a known authentication type`);
      }
  }
}
function Lx(e) {
  if (e.identity_token) {
    let t = e.identity_token.source;
    if (t !== `file`) throw new W(`identity_token.source "${t}" is not supported by this SDK version (only "file")`);
    if (!e.identity_token.path) throw new W(`identity_token.source "file" requires a non-empty path`);
    return Ax(e.identity_token.path);
  }
  let t = G(`ANTHROPIC_IDENTITY_TOKEN_FILE`);
  if (t) return Ax(t);
  let n = G(`ANTHROPIC_IDENTITY_TOKEN`);
  return n ? jx(n) : null;
}
function Rx(e, t, n, r) {
  return async i => {
    let a = await Promise.resolve().then(() => c(qb(), 1));
    await ax(t, r);
    let o;
    try {
      let e = await a.promises.readFile(t, `utf-8`);
      o = JSON.parse(e);
      let n = o?.access_token;
      if (n && !i?.forceRefresh) {
        let e = o?.expires_at;
        if (e == null || cx() < e - 30) return {
          token: n,
          expiresAt: e ?? null
        };
      }
    } catch (e) {
      e?.code !== `ENOENT` && !(e instanceof SyntaxError) && n?.(e);
    }
    let s = await e(i);
    try {
      await ox(t, {
        ...(o ?? {}),
        version: `1.0`,
        type: `oauth_token`,
        access_token: s.token,
        expires_at: s.expiresAt
      });
    } catch (e) {
      n?.(e);
    }
    return s;
  };
}
var zx,
  Bx,
  Vx = class {
    constructor() {
      zx.set(this, void 0), Bx.set(this, void 0), V(this, zx, new Uint8Array(), `f`), V(this, Bx, null, `f`);
    }
    decode(e) {
      if (e == null) return [];
      let t = e instanceof ArrayBuffer ? new Uint8Array(e) : typeof e == `string` ? fx(e) : e;
      V(this, zx, ux([H(this, zx, `f`), t]), `f`);
      let n = [],
        r;
      for (; (r = Hx(H(this, zx, `f`), H(this, Bx, `f`))) != null;) {
        if (r.carriage && H(this, Bx, `f`) == null) {
          V(this, Bx, r.index, `f`);
          continue;
        }
        if (H(this, Bx, `f`) != null && (r.index !== H(this, Bx, `f`) + 1 || r.carriage)) {
          n.push(mx(H(this, zx, `f`).subarray(0, H(this, Bx, `f`) - 1))), V(this, zx, H(this, zx, `f`).subarray(H(this, Bx, `f`)), `f`), V(this, Bx, null, `f`);
          continue;
        }
        let e = H(this, Bx, `f`) === null ? r.preceding : r.preceding - 1,
          t = mx(H(this, zx, `f`).subarray(0, e));
        n.push(t), V(this, zx, H(this, zx, `f`).subarray(r.index), `f`), V(this, Bx, null, `f`);
      }
      return n;
    }
    flush() {
      return H(this, zx, `f`).length ? this.decode(`
`) : [];
    }
  };
zx = new WeakMap(), Bx = new WeakMap(), Vx.NEWLINE_CHARS = new Set([`
`, `\r`]), Vx.NEWLINE_REGEXP = /\r\n|[\n\r]/g;
function Hx(e, t) {
  for (let n = t ?? 0; n < e.length; n++) {
    if (e[n] === 10) return {
      preceding: n,
      index: n + 1,
      carriage: !1
    };
    if (e[n] === 13) return {
      preceding: n,
      index: n + 1,
      carriage: !0
    };
  }
  return null;
}
function Ux(e) {
  for (let t = 0; t < e.length - 1; t++) {
    if (e[t] === 10 && e[t + 1] === 10 || e[t] === 13 && e[t + 1] === 13) return t + 2;
    if (e[t] === 13 && e[t + 1] === 10 && t + 3 < e.length && e[t + 2] === 13 && e[t + 3] === 10) return t + 4;
  }
  return -1;
}
var Wx,
  Gx = class e {
    constructor(e, t, n) {
      this.iterator = e, Wx.set(this, void 0), this.controller = t, V(this, Wx, n, `f`);
    }
    static fromSSEResponse(t, n, r) {
      let i = !1,
        a = r ? xx(r) : console;
      async function* o() {
        if (i) throw new U("Cannot iterate over a consumed stream, use `.tee()` to split the stream.");
        i = !0;
        let e = !1;
        try {
          for await (let e of Kx(t, n)) {
            if (e.event === `completion`) try {
              yield JSON.parse(e.data);
            } catch (t) {
              throw a.error(`Could not parse message into JSON:`, e.data), a.error(`From chunk:`, e.raw), t;
            }
            if (e.event === `message_start` || e.event === `message_delta` || e.event === `message_stop` || e.event === `content_block_start` || e.event === `content_block_delta` || e.event === `content_block_stop` || e.event === `message` || e.event === `user.message` || e.event === `user.interrupt` || e.event === `user.tool_confirmation` || e.event === `user.custom_tool_result` || e.event === `agent.message` || e.event === `agent.thinking` || e.event === `agent.tool_use` || e.event === `agent.tool_result` || e.event === `agent.mcp_tool_use` || e.event === `agent.mcp_tool_result` || e.event === `agent.custom_tool_use` || e.event === `agent.thread_context_compacted` || e.event === `session.status_running` || e.event === `session.status_idle` || e.event === `session.status_rescheduled` || e.event === `session.status_terminated` || e.event === `session.error` || e.event === `session.deleted` || e.event === `span.model_request_start` || e.event === `span.model_request_end` || e.event === `span.outcome_evaluation_start` || e.event === `span.outcome_evaluation_ongoing` || e.event === `span.outcome_evaluation_end` || e.event === `user.define_outcome` || e.event === `agent.thread_message_received` || e.event === `agent.thread_message_sent` || e.event === `agent.session_thread_message_received` || e.event === `agent.session_thread_message_sent` || e.event === `session.thread_created` || e.event === `session.thread_status_created` || e.event === `session.thread_status_running` || e.event === `session.thread_status_idle` || e.event === `session.thread_status_rescheduled` || e.event === `session.thread_status_terminated`) try {
              yield JSON.parse(e.data);
            } catch (t) {
              throw a.error(`Could not parse message into JSON:`, e.data), a.error(`From chunk:`, e.raw), t;
            }
            if (e.event !== `ping` && e.event === `error`) {
              let n = db(e.data) ?? e.data,
                r = n?.error?.type;
              throw new Gy(void 0, n, void 0, t.headers, r);
            }
          }
          e = !0;
        } catch (e) {
          if (Uy(e)) return;
          throw e;
        } finally {
          e || n.abort();
        }
      }
      return new e(o, n, r);
    }
    static fromReadableStream(t, n, r) {
      let i = !1;
      async function* a() {
        let e = new Vx(),
          n = Tb(t);
        for await (let t of n) for (let n of e.decode(t)) yield n;
        for (let t of e.flush()) yield t;
      }
      async function* o() {
        if (i) throw new U("Cannot iterate over a consumed stream, use `.tee()` to split the stream.");
        i = !0;
        let e = !1;
        try {
          for await (let t of a()) e || t && (yield JSON.parse(t));
          e = !0;
        } catch (e) {
          if (Uy(e)) return;
          throw e;
        } finally {
          e || n.abort();
        }
      }
      return new e(o, n, r);
    }
    [(Wx = new WeakMap(), Symbol.asyncIterator)]() {
      return this.iterator();
    }
    tee() {
      let t = [],
        n = [],
        r = this.iterator(),
        i = e => ({
          next: () => {
            if (e.length === 0) {
              let e = r.next();
              t.push(e), n.push(e);
            }
            return e.shift();
          }
        });
      return [new e(() => i(t), this.controller, H(this, Wx, `f`)), new e(() => i(n), this.controller, H(this, Wx, `f`))];
    }
    toReadableStream() {
      let e = this,
        t;
      return Cb({
        async start() {
          t = e[Symbol.asyncIterator]();
        },
        async pull(e) {
          try {
            let {
              value: n,
              done: r
            } = await t.next();
            if (r) return e.close();
            let i = fx(JSON.stringify(n) + `
`);
            e.enqueue(i);
          } catch (t) {
            e.error(t);
          }
        },
        async cancel() {
          await t.return?.();
        }
      });
    }
  };
async function* Kx(e, t) {
  if (!e.body) throw t.abort(), globalThis.navigator !== void 0 && globalThis.navigator.product === `ReactNative` ? new U(`The default react-native fetch implementation does not support streaming. Please use expo/fetch: https://docs.expo.dev/versions/latest/sdk/expo/#expofetch-api`) : new U(`Attempted to iterate over a response with no body`);
  let n = new Jx(),
    r = new Vx(),
    i = Tb(e.body);
  for await (let e of qx(i)) for (let t of r.decode(e)) {
    let e = n.decode(t);
    e && (yield e);
  }
  for (let e of r.flush()) {
    let t = n.decode(e);
    t && (yield t);
  }
}
async function* qx(e) {
  let t = new Uint8Array();
  for await (let n of e) {
    if (n == null) continue;
    let e = n instanceof ArrayBuffer ? new Uint8Array(n) : typeof n == `string` ? fx(n) : n,
      r = new Uint8Array(t.length + e.length);
    r.set(t), r.set(e, t.length), t = r;
    let i;
    for (; (i = Ux(t)) !== -1;) yield t.slice(0, i), t = t.slice(i);
  }
  t.length > 0 && (yield t);
}
var Jx = class {
  constructor() {
    this.event = null, this.data = [], this.chunks = [];
  }
  decode(e) {
    if (e.endsWith(`\r`) && (e = e.substring(0, e.length - 1)), !e) {
      if (!this.event && !this.data.length) return null;
      let e = {
        event: this.event,
        data: this.data.join(`
`),
        raw: this.chunks
      };
      return this.event = null, this.data = [], this.chunks = [], e;
    }
    if (this.chunks.push(e), e.startsWith(`:`)) return null;
    let [t, n, r] = Yx(e, `:`);
    return r.startsWith(` `) && (r = r.substring(1)), t === `event` ? this.event = r : t === `data` && this.data.push(r), null;
  }
};
function Yx(e, t) {
  let n = e.indexOf(t);
  return n === -1 ? [e, ``, ``] : [e.substring(0, n), t, e.substring(n + t.length)];
}
async function Xx(e, t) {
  let {
      response: n,
      requestLogID: r,
      retryOfRequestLogID: i,
      startTime: a
    } = t,
    o = await (async () => {
      if (t.options.stream) return xx(e).debug(`response`, n.status, n.url, n.headers, n.body), t.options.__streamClass ? t.options.__streamClass.fromSSEResponse(n, t.controller) : Gx.fromSSEResponse(n, t.controller);
      if (n.status === 204) return null;
      if (t.options.__binaryResponse) return n;
      let r = n.headers.get(`content-type`)?.split(`;`)[0]?.trim();
      return r?.includes(`application/json`) || r?.endsWith(`+json`) ? n.headers.get(`content-length`) === `0` ? void 0 : Zx(await n.json(), n) : await n.text();
    })();
  return xx(e).debug(`[${r}] response parsed`, Sx({
    retryOfRequestLogID: i,
    url: n.url,
    status: n.status,
    body: o,
    durationMs: Date.now() - a
  })), o;
}
function Zx(e, t) {
  return !e || typeof e != `object` || Array.isArray(e) ? e : Object.defineProperty(e, `_request_id`, {
    value: t.headers.get(`request-id`),
    enumerable: !1
  });
}
var Qx,
  $x = class e extends Promise {
    constructor(e, t, n = Xx) {
      super(e => {
        e(null);
      }), this.responsePromise = t, this.parseResponse = n, Qx.set(this, void 0), V(this, Qx, e, `f`);
    }
    _thenUnwrap(t) {
      return new e(H(this, Qx, `f`), this.responsePromise, async (e, n) => Zx(t(await this.parseResponse(e, n), n), n.response));
    }
    asResponse() {
      return this.responsePromise.then(e => e.response);
    }
    async withResponse() {
      let [e, t] = await Promise.all([this.parse(), this.asResponse()]);
      return {
        data: e,
        response: t,
        request_id: t.headers.get(`request-id`)
      };
    }
    parse() {
      return this.parsedPromise ||= this.responsePromise.then(e => this.parseResponse(H(this, Qx, `f`), e)), this.parsedPromise;
    }
    then(e, t) {
      return this.parse().then(e, t);
    }
    catch(e) {
      return this.parse().catch(e);
    }
    finally(e) {
      return this.parse().finally(e);
    }
  };
Qx = new WeakMap();
var eS,
  tS = class {
    constructor(e, t, n, r) {
      eS.set(this, void 0), V(this, eS, e, `f`), this.options = r, this.response = t, this.body = n;
    }
    hasNextPage() {
      return this.getPaginatedItems().length ? this.nextPageRequestOptions() != null : !1;
    }
    async getNextPage() {
      let e = this.nextPageRequestOptions();
      if (!e) throw new U("No next page expected; please check `.hasNextPage()` before calling `.getNextPage()`.");
      return await H(this, eS, `f`).requestAPIList(this.constructor, e);
    }
    async *iterPages() {
      let e = this;
      for (yield e; e.hasNextPage();) e = await e.getNextPage(), yield e;
    }
    async *[(eS = new WeakMap(), Symbol.asyncIterator)]() {
      for await (let e of this.iterPages()) for (let t of e.getPaginatedItems()) yield t;
    }
  },
  nS = class extends $x {
    constructor(e, t, n) {
      super(e, t, async (e, t) => new n(e, t.response, await Xx(e, t), t.options));
    }
    async *[Symbol.asyncIterator]() {
      let e = await this;
      for await (let t of e) yield t;
    }
  },
  rS = class extends tS {
    constructor(e, t, n, r) {
      super(e, t, n, r), this.data = n.data || [], this.has_more = n.has_more || !1, this.first_id = n.first_id || null, this.last_id = n.last_id || null;
    }
    getPaginatedItems() {
      return this.data ?? [];
    }
    hasNextPage() {
      return this.has_more === !1 ? !1 : super.hasNextPage();
    }
    nextPageRequestOptions() {
      if (this.options.query?.before_id) {
        let e = this.first_id;
        return e ? {
          ...this.options,
          query: {
            ...sb(this.options.query),
            before_id: e
          }
        } : null;
      }
      let e = this.last_id;
      return e ? {
        ...this.options,
        query: {
          ...sb(this.options.query),
          after_id: e
        }
      } : null;
    }
  },
  iS = class extends tS {
    constructor(e, t, n, r) {
      super(e, t, n, r), this.data = n.data || [], this.next_page = n.next_page || null;
    }
    getPaginatedItems() {
      return this.data ?? [];
    }
    nextPageRequestOptions() {
      let e = this.next_page;
      return e ? {
        ...this.options,
        query: {
          ...sb(this.options.query),
          page: e
        }
      } : null;
    }
  },
  aS = () => {
    if (typeof File > `u`) {
      let {
          process: e
        } = globalThis,
        t = typeof e?.versions?.node == `string` && parseInt(e.versions.node.split(`.`)) < 20;
      throw Error("`File` is not defined as a global, which is required for file uploads." + (t ? " Update to Node 20 LTS or newer, or set `globalThis.File` to `import('node:buffer').File`." : ``));
    }
  };
function oS(e, t, n) {
  return aS(), new File(e, t ?? `unknown_file`, n);
}
function sS(e, t) {
  let n = typeof e == `object` && !!e && (`name` in e && e.name && String(e.name) || `url` in e && e.url && String(e.url) || `filename` in e && e.filename && String(e.filename) || `path` in e && e.path && String(e.path)) || ``;
  return t ? n.split(/[\\/]/).pop() || void 0 : n;
}
var cS = e => typeof e == `object` && !!e && typeof e[Symbol.asyncIterator] == `function`,
  lS = async (e, t, n = !0) => ({
    ...e,
    body: await fS(e.body, t, n)
  }),
  uS = new WeakMap();
function dS(e) {
  let t = typeof e == `function` ? e : e.fetch,
    n = uS.get(t);
  if (n) return n;
  let r = (async () => {
    try {
      let e = `Response` in t ? t.Response : (await t(`data:,`)).constructor,
        n = new FormData();
      return n.toString() !== (await new e(n).text());
    } catch {
      return !0;
    }
  })();
  return uS.set(t, r), r;
}
var fS = async (e, t, n = !0) => {
    if (!(await dS(t))) throw TypeError(`The provided fetch function does not support file uploads with the current global FormData class.`);
    let r = new FormData();
    return await Promise.all(Object.entries(e || {}).map(([e, t]) => mS(r, e, t, n))), r;
  },
  pS = e => e instanceof Blob && `name` in e,
  mS = async (e, t, n, r) => {
    if (n !== void 0) {
      if (n == null) throw TypeError(`Received null for "${t}"; to pass null in FormData, you must use the string 'null'`);
      if (typeof n == `string` || typeof n == `number` || typeof n == `boolean`) e.append(t, String(n));else if (n instanceof Response) {
        let i = {},
          a = n.headers.get(`Content-Type`);
        a && (i = {
          type: a
        }), e.append(t, oS([await n.blob()], sS(n, r), i));
      } else if (cS(n)) e.append(t, oS([await new Response(wb(n)).blob()], sS(n, r)));else if (pS(n)) e.append(t, oS([n], sS(n, r), {
        type: n.type
      }));else if (Array.isArray(n)) await Promise.all(n.map(n => mS(e, t + `[]`, n, r)));else if (typeof n == `object`) await Promise.all(Object.entries(n).map(([n, i]) => mS(e, `${t}[${n}]`, i, r)));else throw TypeError(`Invalid value given to form, expected a string, number, boolean, object, Array, File or Blob but got ${n} instead`);
    }
  },
  hS = e => typeof e == `object` && !!e && typeof e.size == `number` && typeof e.type == `string` && typeof e.text == `function` && typeof e.slice == `function` && typeof e.arrayBuffer == `function`,
  gS = e => typeof e == `object` && !!e && typeof e.name == `string` && typeof e.lastModified == `number` && hS(e),
  _S = e => typeof e == `object` && !!e && typeof e.url == `string` && typeof e.blob == `function`;
async function vS(e, t, n) {
  if (aS(), e = await e, t ||= sS(e, !0), gS(e)) return e instanceof File && t == null && n == null ? e : oS([await e.arrayBuffer()], t ?? e.name, {
    type: e.type,
    lastModified: e.lastModified,
    ...n
  });
  if (_S(e)) {
    let r = await e.blob();
    return t ||= new URL(e.url).pathname.split(/[\\/]/).pop(), oS(await yS(r), t, n);
  }
  let r = await yS(e);
  if (!n?.type) {
    let e = r.find(e => typeof e == `object` && `type` in e && e.type);
    typeof e == `string` && (n = {
      ...n,
      type: e
    });
  }
  return oS(r, t, n);
}
async function yS(e) {
  let t = [];
  if (typeof e == `string` || ArrayBuffer.isView(e) || e instanceof ArrayBuffer) t.push(e);else if (hS(e)) t.push(e instanceof Blob ? e : await e.arrayBuffer());else if (cS(e)) for await (let n of e) t.push(...(await yS(n)));else {
    let t = e?.constructor?.name;
    throw Error(`Unexpected data type: ${typeof e}${t ? `; constructor: ${t}` : ``}${bS(e)}`);
  }
  return t;
}
function bS(e) {
  return typeof e != `object` || !e ? `` : `; props: [${Object.getOwnPropertyNames(e).map(e => `"${e}"`).join(`, `)}]`;
}
var K = class {
    constructor(e) {
      this._client = e;
    }
  },
  xS = Symbol.for(`brand.privateNullableHeaders`);
function* SS(e) {
  if (!e) return;
  if (xS in e) {
    let {
      values: t,
      nulls: n
    } = e;
    yield* t.entries();
    for (let e of n) yield [e, null];
    return;
  }
  let t = !1,
    n;
  e instanceof Headers ? n = e.entries() : ob(e) ? n = e : (t = !0, n = Object.entries(e ?? {}));
  for (let e of n) {
    let n = e[0];
    if (typeof n != `string`) throw TypeError(`expected header name to be a string`);
    let r = ob(e[1]) ? e[1] : [e[1]],
      i = !1;
    for (let e of r) e !== void 0 && (t && !i && (i = !0, yield [n, null]), yield [n, e]);
  }
}
var q = e => {
  let t = new Headers(),
    n = new Set();
  for (let r of e) {
    let e = new Set();
    for (let [i, a] of SS(r)) {
      let r = i.toLowerCase();
      e.has(r) || (t.delete(i), e.add(r)), a === null ? (t.delete(i), n.add(r)) : (t.append(i, a), n.delete(r));
    }
  }
  return {
    [xS]: !0,
    values: t,
    nulls: n
  };
};
function CS(e) {
  return e.replace(/[^A-Za-z0-9\-._~!$&'()*+,;=:@]+/g, encodeURIComponent);
}
var wS = Object.freeze(Object.create(null)),
  J = ((e = CS) => function (t, ...n) {
    if (t.length === 1) return t[0];
    let r = !1,
      i = [],
      a = t.reduce((t, a, o) => {
        /[?#]/.test(a) && (r = !0);
        let s = n[o],
          c = (r ? encodeURIComponent : e)(`` + s);
        return o !== n.length && (s == null || typeof s == `object` && s.toString === Object.getPrototypeOf(Object.getPrototypeOf(s.hasOwnProperty ?? wS) ?? wS)?.toString) && (c = s + ``, i.push({
          start: t.length + a.length,
          length: c.length,
          error: `Value of type ${Object.prototype.toString.call(s).slice(8, -1)} is not a valid path parameter`
        })), t + a + (o === n.length ? `` : c);
      }, ``),
      o = a.split(/[?#]/, 1)[0],
      s = /(?<=^|\/)(?:\.|%2e){1,2}(?=\/|$)/gi,
      c;
    for (; (c = s.exec(o)) !== null;) i.push({
      start: c.index,
      length: c[0].length,
      error: `Value "${c[0]}" can\'t be safely passed as a path parameter`
    });
    if (i.sort((e, t) => e.start - t.start), i.length > 0) {
      let e = 0,
        t = i.reduce((t, n) => {
          let r = ` `.repeat(n.start - e),
            i = `^`.repeat(n.length);
          return e = n.start + n.length, t + r + i;
        }, ``);
      throw new U(`Path parameters result in path with invalid segments:\n${i.map(e => e.error).join(`
`)}\n${a}\n${t}`);
    }
    return a;
  })(CS),
  TS = class extends K {
    create(e, t) {
      let {
        betas: n,
        ...r
      } = e;
      return this._client.post(`/v1/environments?beta=true`, {
        body: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
        }, t?.headers])
      });
    }
    retrieve(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/environments/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    update(e, t, n) {
      let {
        betas: r,
        ...i
      } = t;
      return this._client.post(J`/v1/environments/${e}?beta=true`, {
        body: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/environments?beta=true`, iS, {
        query: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
        }, t?.headers])
      });
    }
    delete(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.delete(J`/v1/environments/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    archive(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.post(J`/v1/environments/${e}/archive?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  },
  ES = Symbol(`anthropic.sdk.stainlessHelper`);
function DS(e) {
  return typeof e == `object` && !!e && ES in e;
}
function OS(e, t) {
  let n = new Set();
  if (e) for (let t of e) DS(t) && n.add(t[ES]);
  if (t) {
    for (let e of t) if (DS(e) && n.add(e[ES]), Array.isArray(e.content)) for (let t of e.content) DS(t) && n.add(t[ES]);
  }
  return Array.from(n);
}
function kS(e, t) {
  let n = OS(e, t);
  return n.length === 0 ? {} : {
    "x-stainless-helper": n.join(`, `)
  };
}
function AS(e) {
  return DS(e) ? {
    "x-stainless-helper": e[ES]
  } : {};
}
var jS = class extends K {
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/files?beta=true`, rS, {
        query: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `files-api-2025-04-14`].toString()
        }, t?.headers])
      });
    }
    delete(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.delete(J`/v1/files/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `files-api-2025-04-14`].toString()
        }, n?.headers])
      });
    }
    download(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/files/${e}/content?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `files-api-2025-04-14`].toString(),
          Accept: `application/binary`
        }, n?.headers]),
        __binaryResponse: !0
      });
    }
    retrieveMetadata(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/files/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `files-api-2025-04-14`].toString()
        }, n?.headers])
      });
    }
    upload(e, t) {
      let {
        betas: n,
        ...r
      } = e;
      return this._client.post(`/v1/files?beta=true`, lS({
        body: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `files-api-2025-04-14`].toString()
        }, AS(r.file), t?.headers])
      }, this._client));
    }
  },
  MS = class extends K {
    retrieve(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/models/${e}?beta=true`, {
        ...n,
        headers: q([{
          ...(r?.toString() == null ? void 0 : {
            "anthropic-beta": r?.toString()
          })
        }, n?.headers])
      });
    }
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/models?beta=true`, rS, {
        query: r,
        ...t,
        headers: q([{
          ...(n?.toString() == null ? void 0 : {
            "anthropic-beta": n?.toString()
          })
        }, t?.headers])
      });
    }
  },
  NS = class extends K {
    create(e, t) {
      let {
        betas: n,
        ...r
      } = e;
      return this._client.post(`/v1/user_profiles?beta=true`, {
        body: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `user-profiles-2026-03-24`].toString()
        }, t?.headers])
      });
    }
    retrieve(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/user_profiles/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `user-profiles-2026-03-24`].toString()
        }, n?.headers])
      });
    }
    update(e, t, n) {
      let {
        betas: r,
        ...i
      } = t;
      return this._client.post(J`/v1/user_profiles/${e}?beta=true`, {
        body: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `user-profiles-2026-03-24`].toString()
        }, n?.headers])
      });
    }
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/user_profiles?beta=true`, iS, {
        query: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `user-profiles-2026-03-24`].toString()
        }, t?.headers])
      });
    }
    createEnrollmentURL(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.post(J`/v1/user_profiles/${e}/enrollment_url?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `user-profiles-2026-03-24`].toString()
        }, n?.headers])
      });
    }
  },
  PS = o(e => {
    Object.defineProperty(e, `__esModule`, {
      value: !0
    }), e.timingSafeEqual = void 0;
    function t(e, t = ``) {
      if (!e) throw Error(t);
    }
    function n(e, n) {
      if (e.byteLength !== n.byteLength) return !1;
      e instanceof DataView || (e = new DataView(ArrayBuffer.isView(e) ? e.buffer : e)), n instanceof DataView || (n = new DataView(ArrayBuffer.isView(n) ? n.buffer : n)), t(e instanceof DataView), t(n instanceof DataView);
      let r = e.byteLength,
        i = 0,
        a = -1;
      for (; ++a < r;) i |= e.getUint8(a) ^ n.getUint8(a);
      return i === 0;
    }
    e.timingSafeEqual = n;
  }),
  FS = o(e => {
    var t = e && e.__extends || function () {
      var e = function (t, n) {
        return e = Object.setPrototypeOf || {
          __proto__: []
        } instanceof Array && function (e, t) {
          e.__proto__ = t;
        } || function (e, t) {
          for (var n in t) t.hasOwnProperty(n) && (e[n] = t[n]);
        }, e(t, n);
      };
      return function (t, n) {
        e(t, n);
        function r() {
          this.constructor = t;
        }
        t.prototype = n === null ? Object.create(n) : (r.prototype = n.prototype, new r());
      };
    }();
    Object.defineProperty(e, `__esModule`, {
      value: !0
    });
    var n = 256,
      r = function () {
        function e(e) {
          e === void 0 && (e = `=`), this._paddingCharacter = e;
        }
        return e.prototype.encodedLength = function (e) {
          return this._paddingCharacter ? (e + 2) / 3 * 4 | 0 : (e * 8 + 5) / 6 | 0;
        }, e.prototype.encode = function (e) {
          for (var t = ``, n = 0; n < e.length - 2; n += 3) {
            var r = e[n] << 16 | e[n + 1] << 8 | e[n + 2];
            t += this._encodeByte(r >>> 18 & 63), t += this._encodeByte(r >>> 12 & 63), t += this._encodeByte(r >>> 6 & 63), t += this._encodeByte(r >>> 0 & 63);
          }
          var i = e.length - n;
          if (i > 0) {
            var r = e[n] << 16 | (i === 2 ? e[n + 1] << 8 : 0);
            t += this._encodeByte(r >>> 18 & 63), t += this._encodeByte(r >>> 12 & 63), i === 2 ? t += this._encodeByte(r >>> 6 & 63) : t += this._paddingCharacter || ``, t += this._paddingCharacter || ``;
          }
          return t;
        }, e.prototype.maxDecodedLength = function (e) {
          return this._paddingCharacter ? e / 4 * 3 | 0 : (e * 6 + 7) / 8 | 0;
        }, e.prototype.decodedLength = function (e) {
          return this.maxDecodedLength(e.length - this._getPaddingLength(e));
        }, e.prototype.decode = function (e) {
          if (e.length === 0) return new Uint8Array();
          for (var t = this._getPaddingLength(e), r = e.length - t, i = new Uint8Array(this.maxDecodedLength(r)), a = 0, o = 0, s = 0, c = 0, l = 0, u = 0, d = 0; o < r - 4; o += 4) c = this._decodeChar(e.charCodeAt(o + 0)), l = this._decodeChar(e.charCodeAt(o + 1)), u = this._decodeChar(e.charCodeAt(o + 2)), d = this._decodeChar(e.charCodeAt(o + 3)), i[a++] = c << 2 | l >>> 4, i[a++] = l << 4 | u >>> 2, i[a++] = u << 6 | d, s |= c & n, s |= l & n, s |= u & n, s |= d & n;
          if (o < r - 1 && (c = this._decodeChar(e.charCodeAt(o)), l = this._decodeChar(e.charCodeAt(o + 1)), i[a++] = c << 2 | l >>> 4, s |= c & n, s |= l & n), o < r - 2 && (u = this._decodeChar(e.charCodeAt(o + 2)), i[a++] = l << 4 | u >>> 2, s |= u & n), o < r - 3 && (d = this._decodeChar(e.charCodeAt(o + 3)), i[a++] = u << 6 | d, s |= d & n), s !== 0) throw Error(`Base64Coder: incorrect characters for decoding`);
          return i;
        }, e.prototype._encodeByte = function (e) {
          var t = e;
          return t += 65, t += 25 - e >>> 8 & 6, t += 51 - e >>> 8 & -75, t += 61 - e >>> 8 & -15, t += 62 - e >>> 8 & 3, String.fromCharCode(t);
        }, e.prototype._decodeChar = function (e) {
          var t = n;
          return t += (42 - e & e - 44) >>> 8 & -n + e - 43 + 62, t += (46 - e & e - 48) >>> 8 & -n + e - 47 + 63, t += (47 - e & e - 58) >>> 8 & -n + e - 48 + 52, t += (64 - e & e - 91) >>> 8 & -n + e - 65 + 0, t += (96 - e & e - 123) >>> 8 & -n + e - 97 + 26, t;
        }, e.prototype._getPaddingLength = function (e) {
          var t = 0;
          if (this._paddingCharacter) {
            for (var n = e.length - 1; n >= 0 && e[n] === this._paddingCharacter; n--) t++;
            if (e.length < 4 || t > 2) throw Error(`Base64Coder: incorrect padding`);
          }
          return t;
        }, e;
      }();
    e.Coder = r;
    var i = new r();
    function a(e) {
      return i.encode(e);
    }
    e.encode = a;
    function o(e) {
      return i.decode(e);
    }
    e.decode = o;
    var s = function (e) {
      t(r, e);
      function r() {
        return e !== null && e.apply(this, arguments) || this;
      }
      return r.prototype._encodeByte = function (e) {
        var t = e;
        return t += 65, t += 25 - e >>> 8 & 6, t += 51 - e >>> 8 & -75, t += 61 - e >>> 8 & -13, t += 62 - e >>> 8 & 49, String.fromCharCode(t);
      }, r.prototype._decodeChar = function (e) {
        var t = n;
        return t += (44 - e & e - 46) >>> 8 & -n + e - 45 + 62, t += (94 - e & e - 96) >>> 8 & -n + e - 95 + 63, t += (47 - e & e - 58) >>> 8 & -n + e - 48 + 52, t += (64 - e & e - 91) >>> 8 & -n + e - 65 + 0, t += (96 - e & e - 123) >>> 8 & -n + e - 97 + 26, t;
      }, r;
    }(r);
    e.URLSafeCoder = s;
    var c = new s();
    function l(e) {
      return c.encode(e);
    }
    e.encodeURLSafe = l;
    function u(e) {
      return c.decode(e);
    }
    e.decodeURLSafe = u, e.encodedLength = function (e) {
      return i.encodedLength(e);
    }, e.maxDecodedLength = function (e) {
      return i.maxDecodedLength(e);
    }, e.decodedLength = function (e) {
      return i.decodedLength(e);
    };
  }),
  IS = o((e, t) => {
    (function (e, n) {
      var r = {};
      n(r);
      var i = r.default;
      for (var a in r) i[a] = r[a];
      typeof t == `object` && typeof t.exports == `object` ? t.exports = i : typeof define == `function` && define.amd ? define(function () {
        return i;
      }) : e.sha256 = i;
    })(e, function (e) {
      "use strict";

      e.__esModule = !0, e.digestLength = 32, e.blockSize = 64;
      var t = new Uint32Array([1116352408, 1899447441, 3049323471, 3921009573, 961987163, 1508970993, 2453635748, 2870763221, 3624381080, 310598401, 607225278, 1426881987, 1925078388, 2162078206, 2614888103, 3248222580, 3835390401, 4022224774, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986, 2554220882, 2821834349, 2952996808, 3210313671, 3336571891, 3584528711, 113926993, 338241895, 666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, 2177026350, 2456956037, 2730485921, 2820302411, 3259730800, 3345764771, 3516065817, 3600352804, 4094571909, 275423344, 430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779, 1955562222, 2024104815, 2227730452, 2361852424, 2428436474, 2756734187, 3204031479, 3329325298]);
      function n(e, n, r, i, a) {
        for (var o, s, c, l, u, d, f, p, m, h, g, _, v; a >= 64;) {
          for (o = n[0], s = n[1], c = n[2], l = n[3], u = n[4], d = n[5], f = n[6], p = n[7], h = 0; h < 16; h++) g = i + h * 4, e[h] = (r[g] & 255) << 24 | (r[g + 1] & 255) << 16 | (r[g + 2] & 255) << 8 | r[g + 3] & 255;
          for (h = 16; h < 64; h++) m = e[h - 2], _ = (m >>> 17 | m << 15) ^ (m >>> 19 | m << 13) ^ m >>> 10, m = e[h - 15], v = (m >>> 7 | m << 25) ^ (m >>> 18 | m << 14) ^ m >>> 3, e[h] = (_ + e[h - 7] | 0) + (v + e[h - 16] | 0);
          for (h = 0; h < 64; h++) _ = (((u >>> 6 | u << 26) ^ (u >>> 11 | u << 21) ^ (u >>> 25 | u << 7)) + (u & d ^ ~u & f) | 0) + (p + (t[h] + e[h] | 0) | 0) | 0, v = ((o >>> 2 | o << 30) ^ (o >>> 13 | o << 19) ^ (o >>> 22 | o << 10)) + (o & s ^ o & c ^ s & c) | 0, p = f, f = d, d = u, u = l + _ | 0, l = c, c = s, s = o, o = _ + v | 0;
          n[0] += o, n[1] += s, n[2] += c, n[3] += l, n[4] += u, n[5] += d, n[6] += f, n[7] += p, i += 64, a -= 64;
        }
        return i;
      }
      var r = function () {
        function t() {
          this.digestLength = e.digestLength, this.blockSize = e.blockSize, this.state = new Int32Array(8), this.temp = new Int32Array(64), this.buffer = new Uint8Array(128), this.bufferLength = 0, this.bytesHashed = 0, this.finished = !1, this.reset();
        }
        return t.prototype.reset = function () {
          return this.state[0] = 1779033703, this.state[1] = 3144134277, this.state[2] = 1013904242, this.state[3] = 2773480762, this.state[4] = 1359893119, this.state[5] = 2600822924, this.state[6] = 528734635, this.state[7] = 1541459225, this.bufferLength = 0, this.bytesHashed = 0, this.finished = !1, this;
        }, t.prototype.clean = function () {
          for (var e = 0; e < this.buffer.length; e++) this.buffer[e] = 0;
          for (var e = 0; e < this.temp.length; e++) this.temp[e] = 0;
          this.reset();
        }, t.prototype.update = function (e, t) {
          if (t === void 0 && (t = e.length), this.finished) throw Error(`SHA256: can't update because hash was finished.`);
          var r = 0;
          if (this.bytesHashed += t, this.bufferLength > 0) {
            for (; this.bufferLength < 64 && t > 0;) this.buffer[this.bufferLength++] = e[r++], t--;
            this.bufferLength === 64 && (n(this.temp, this.state, this.buffer, 0, 64), this.bufferLength = 0);
          }
          for (t >= 64 && (r = n(this.temp, this.state, e, r, t), t %= 64); t > 0;) this.buffer[this.bufferLength++] = e[r++], t--;
          return this;
        }, t.prototype.finish = function (e) {
          if (!this.finished) {
            var t = this.bytesHashed,
              r = this.bufferLength,
              i = t / 536870912 | 0,
              a = t << 3,
              o = t % 64 < 56 ? 64 : 128;
            this.buffer[r] = 128;
            for (var s = r + 1; s < o - 8; s++) this.buffer[s] = 0;
            this.buffer[o - 8] = i >>> 24 & 255, this.buffer[o - 7] = i >>> 16 & 255, this.buffer[o - 6] = i >>> 8 & 255, this.buffer[o - 5] = i >>> 0 & 255, this.buffer[o - 4] = a >>> 24 & 255, this.buffer[o - 3] = a >>> 16 & 255, this.buffer[o - 2] = a >>> 8 & 255, this.buffer[o - 1] = a >>> 0 & 255, n(this.temp, this.state, this.buffer, 0, o), this.finished = !0;
          }
          for (var s = 0; s < 8; s++) e[s * 4 + 0] = this.state[s] >>> 24 & 255, e[s * 4 + 1] = this.state[s] >>> 16 & 255, e[s * 4 + 2] = this.state[s] >>> 8 & 255, e[s * 4 + 3] = this.state[s] >>> 0 & 255;
          return this;
        }, t.prototype.digest = function () {
          var e = new Uint8Array(this.digestLength);
          return this.finish(e), e;
        }, t.prototype._saveState = function (e) {
          for (var t = 0; t < this.state.length; t++) e[t] = this.state[t];
        }, t.prototype._restoreState = function (e, t) {
          for (var n = 0; n < this.state.length; n++) this.state[n] = e[n];
          this.bytesHashed = t, this.finished = !1, this.bufferLength = 0;
        }, t;
      }();
      e.Hash = r;
      var i = function () {
        function e(e) {
          this.inner = new r(), this.outer = new r(), this.blockSize = this.inner.blockSize, this.digestLength = this.inner.digestLength;
          var t = new Uint8Array(this.blockSize);
          if (e.length > this.blockSize) new r().update(e).finish(t).clean();else for (var n = 0; n < e.length; n++) t[n] = e[n];
          for (var n = 0; n < t.length; n++) t[n] ^= 54;
          this.inner.update(t);
          for (var n = 0; n < t.length; n++) t[n] ^= 106;
          this.outer.update(t), this.istate = new Uint32Array(8), this.ostate = new Uint32Array(8), this.inner._saveState(this.istate), this.outer._saveState(this.ostate);
          for (var n = 0; n < t.length; n++) t[n] = 0;
        }
        return e.prototype.reset = function () {
          return this.inner._restoreState(this.istate, this.inner.blockSize), this.outer._restoreState(this.ostate, this.outer.blockSize), this;
        }, e.prototype.clean = function () {
          for (var e = 0; e < this.istate.length; e++) this.ostate[e] = this.istate[e] = 0;
          this.inner.clean(), this.outer.clean();
        }, e.prototype.update = function (e) {
          return this.inner.update(e), this;
        }, e.prototype.finish = function (e) {
          return this.outer.finished ? this.outer.finish(e) : (this.inner.finish(e), this.outer.update(e, this.digestLength).finish(e)), this;
        }, e.prototype.digest = function () {
          var e = new Uint8Array(this.digestLength);
          return this.finish(e), e;
        }, e;
      }();
      e.HMAC = i;
      function a(e) {
        var t = new r().update(e),
          n = t.digest();
        return t.clean(), n;
      }
      e.hash = a, e.default = a;
      function o(e, t) {
        var n = new i(e).update(t),
          r = n.digest();
        return n.clean(), r;
      }
      e.hmac = o;
      function s(e, t, n, r) {
        var i = r[0];
        if (i === 0) throw Error(`hkdf: cannot expand more`);
        t.reset(), i > 1 && t.update(e), n && t.update(n), t.update(r), t.finish(e), r[0]++;
      }
      var c = new Uint8Array(e.digestLength);
      function l(e, t, n, r) {
        t === void 0 && (t = c), r === void 0 && (r = 32);
        for (var a = new Uint8Array([1]), l = new i(o(t, e)), u = new Uint8Array(l.digestLength), d = u.length, f = new Uint8Array(r), p = 0; p < r; p++) d === u.length && (s(u, l, n, a), d = 0), f[p] = u[d++];
        return l.clean(), u.fill(0), a.fill(0), f;
      }
      e.hkdf = l;
      function u(e, t, n, r) {
        for (var a = new i(e), o = a.digestLength, s = new Uint8Array(4), c = new Uint8Array(o), l = new Uint8Array(o), u = new Uint8Array(r), d = 0; d * o < r; d++) {
          var f = d + 1;
          s[0] = f >>> 24 & 255, s[1] = f >>> 16 & 255, s[2] = f >>> 8 & 255, s[3] = f >>> 0 & 255, a.reset(), a.update(t), a.update(s), a.finish(l);
          for (var p = 0; p < o; p++) c[p] = l[p];
          for (var p = 2; p <= n; p++) {
            a.reset(), a.update(l).finish(l);
            for (var m = 0; m < o; m++) c[m] ^= l[m];
          }
          for (var p = 0; p < o && d * o + p < r; p++) u[d * o + p] = c[p];
        }
        for (var d = 0; d < o; d++) c[d] = l[d] = 0;
        for (var d = 0; d < 4; d++) s[d] = 0;
        return a.clean(), u;
      }
      e.pbkdf2 = u;
    });
  }),
  LS = o(e => {
    Object.defineProperty(e, `__esModule`, {
      value: !0
    }), e.Webhook = e.WebhookVerificationError = void 0;
    var t = PS(),
      n = FS(),
      r = IS(),
      i = 300,
      a = class e extends Error {
        constructor(t) {
          super(t), Object.setPrototypeOf(this, e.prototype), this.name = `ExtendableError`, this.stack = Error(t).stack;
        }
      },
      o = class e extends a {
        constructor(t) {
          super(t), Object.setPrototypeOf(this, e.prototype), this.name = `WebhookVerificationError`;
        }
      };
    e.WebhookVerificationError = o;
    var s = class e {
      constructor(t, r) {
        if (!t) throw Error(`Secret can't be empty.`);
        if (r?.format === `raw`) t instanceof Uint8Array ? this.key = t : this.key = Uint8Array.from(t, e => e.charCodeAt(0));else {
          if (typeof t != `string`) throw Error(`Expected secret to be of type string`);
          t.startsWith(e.prefix) && (t = t.substring(e.prefix.length)), this.key = n.decode(t);
        }
      }
      verify(e, n) {
        let r = {};
        for (let e of Object.keys(n)) r[e.toLowerCase()] = n[e];
        let i = r[`webhook-id`],
          a = r[`webhook-signature`],
          s = r[`webhook-timestamp`];
        if (!a || !i || !s) throw new o(`Missing required headers`);
        let c = this.verifyTimestamp(s),
          l = this.sign(i, c, e).split(`,`)[1],
          u = a.split(` `),
          d = new globalThis.TextEncoder();
        for (let n of u) {
          let [r, i] = n.split(`,`);
          if (r === `v1` && (0, t.timingSafeEqual)(d.encode(i), d.encode(l))) return JSON.parse(e.toString());
        }
        throw new o(`No matching signature found`);
      }
      sign(e, t, i) {
        if (typeof i != `string`) if (i.constructor.name === `Buffer`) i = i.toString();else throw Error(`Expected payload to be of type string or Buffer.`);
        let a = new TextEncoder(),
          o = Math.floor(t.getTime() / 1e3),
          s = a.encode(`${e}.${o}.${i}`);
        return `v1,${n.encode(r.hmac(this.key, s))}`;
      }
      verifyTimestamp(e) {
        let t = Math.floor(Date.now() / 1e3),
          n = parseInt(e, 10);
        if (isNaN(n)) throw new o(`Invalid Signature Headers`);
        if (t - n > i) throw new o(`Message timestamp too old`);
        if (n > t + i) throw new o(`Message timestamp too new`);
        return new Date(n * 1e3);
      }
    };
    e.Webhook = s, s.prefix = `whsec_`;
  })(),
  RS = class extends K {
    unwrap(e, {
      headers: t,
      key: n
    }) {
      if (t !== void 0) {
        let r = n === void 0 ? this._client.webhookKey : n;
        if (r === null) throw Error(`Webhook key must not be null in order to unwrap`);
        new LS.Webhook(r).verify(e, t);
      }
      return JSON.parse(e);
    }
  },
  zS = class extends K {
    list(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.getAPIList(J`/v1/agents/${e}/versions?beta=true`, iS, {
        query: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  },
  BS = class extends K {
    constructor() {
      super(...arguments), this.versions = new zS(this._client);
    }
    create(e, t) {
      let {
        betas: n,
        ...r
      } = e;
      return this._client.post(`/v1/agents?beta=true`, {
        body: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
        }, t?.headers])
      });
    }
    retrieve(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.get(J`/v1/agents/${e}?beta=true`, {
        query: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    update(e, t, n) {
      let {
        betas: r,
        ...i
      } = t;
      return this._client.post(J`/v1/agents/${e}?beta=true`, {
        body: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/agents?beta=true`, iS, {
        query: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
        }, t?.headers])
      });
    }
    archive(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.post(J`/v1/agents/${e}/archive?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  };
BS.Versions = zS;
var VS = class extends K {
    create(e, t, n) {
      let {
        view: r,
        betas: i,
        ...a
      } = t;
      return this._client.post(J`/v1/memory_stores/${e}/memories?beta=true`, {
        query: {
          view: r
        },
        body: a,
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    retrieve(e, t, n) {
      let {
        memory_store_id: r,
        betas: i,
        ...a
      } = t;
      return this._client.get(J`/v1/memory_stores/${r}/memories/${e}?beta=true`, {
        query: a,
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    update(e, t, n) {
      let {
        memory_store_id: r,
        view: i,
        betas: a,
        ...o
      } = t;
      return this._client.post(J`/v1/memory_stores/${r}/memories/${e}?beta=true`, {
        query: {
          view: i
        },
        body: o,
        ...n,
        headers: q([{
          "anthropic-beta": [...(a ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    list(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.getAPIList(J`/v1/memory_stores/${e}/memories?beta=true`, iS, {
        query: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    delete(e, t, n) {
      let {
        memory_store_id: r,
        expected_content_sha256: i,
        betas: a
      } = t;
      return this._client.delete(J`/v1/memory_stores/${r}/memories/${e}?beta=true`, {
        query: {
          expected_content_sha256: i
        },
        ...n,
        headers: q([{
          "anthropic-beta": [...(a ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  },
  HS = class extends K {
    retrieve(e, t, n) {
      let {
        memory_store_id: r,
        betas: i,
        ...a
      } = t;
      return this._client.get(J`/v1/memory_stores/${r}/memory_versions/${e}?beta=true`, {
        query: a,
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    list(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.getAPIList(J`/v1/memory_stores/${e}/memory_versions?beta=true`, iS, {
        query: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    redact(e, t, n) {
      let {
        memory_store_id: r,
        betas: i
      } = t;
      return this._client.post(J`/v1/memory_stores/${r}/memory_versions/${e}/redact?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  },
  US = class extends K {
    constructor() {
      super(...arguments), this.memories = new VS(this._client), this.memoryVersions = new HS(this._client);
    }
    create(e, t) {
      let {
        betas: n,
        ...r
      } = e;
      return this._client.post(`/v1/memory_stores?beta=true`, {
        body: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
        }, t?.headers])
      });
    }
    retrieve(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/memory_stores/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    update(e, t, n) {
      let {
        betas: r,
        ...i
      } = t;
      return this._client.post(J`/v1/memory_stores/${e}?beta=true`, {
        body: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/memory_stores?beta=true`, iS, {
        query: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
        }, t?.headers])
      });
    }
    delete(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.delete(J`/v1/memory_stores/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    archive(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.post(J`/v1/memory_stores/${e}/archive?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  };
US.Memories = VS, US.MemoryVersions = HS;
var WS = class e {
    constructor(e, t) {
      this.iterator = e, this.controller = t;
    }
    async *decoder() {
      let e = new Vx();
      for await (let t of this.iterator) for (let n of e.decode(t)) yield JSON.parse(n);
      for (let t of e.flush()) yield JSON.parse(t);
    }
    [Symbol.asyncIterator]() {
      return this.decoder();
    }
    static fromResponse(t, n) {
      if (!t.body) throw n.abort(), globalThis.navigator !== void 0 && globalThis.navigator.product === `ReactNative` ? new U(`The default react-native fetch implementation does not support streaming. Please use expo/fetch: https://docs.expo.dev/versions/latest/sdk/expo/#expofetch-api`) : new U(`Attempted to iterate over a response with no body`);
      return new e(Tb(t.body), n);
    }
  },
  GS = class extends K {
    create(e, t) {
      let {
        betas: n,
        ...r
      } = e;
      return this._client.post(`/v1/messages/batches?beta=true`, {
        body: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `message-batches-2024-09-24`].toString()
        }, t?.headers])
      });
    }
    retrieve(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/messages/batches/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `message-batches-2024-09-24`].toString()
        }, n?.headers])
      });
    }
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/messages/batches?beta=true`, rS, {
        query: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `message-batches-2024-09-24`].toString()
        }, t?.headers])
      });
    }
    delete(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.delete(J`/v1/messages/batches/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `message-batches-2024-09-24`].toString()
        }, n?.headers])
      });
    }
    cancel(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.post(J`/v1/messages/batches/${e}/cancel?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `message-batches-2024-09-24`].toString()
        }, n?.headers])
      });
    }
    async results(e, t = {}, n) {
      let r = await this.retrieve(e);
      if (!r.results_url) throw new U(`No batch \`results_url\`; Has it finished processing? ${r.processing_status} - ${r.id}`);
      let {
        betas: i
      } = t ?? {};
      return this._client.get(r.results_url, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `message-batches-2024-09-24`].toString(),
          Accept: `application/binary`
        }, n?.headers]),
        stream: !0,
        __binaryResponse: !0
      })._thenUnwrap((e, t) => WS.fromResponse(t.response, t.controller));
    }
  },
  KS = {
    "claude-opus-4-20250514": 8192,
    "claude-opus-4-0": 8192,
    "claude-4-opus-20250514": 8192,
    "anthropic.claude-opus-4-20250514-v1:0": 8192,
    "claude-opus-4@20250514": 8192,
    "claude-opus-4-1-20250805": 8192,
    "anthropic.claude-opus-4-1-20250805-v1:0": 8192,
    "claude-opus-4-1@20250805": 8192
  };
function qS(e) {
  return e?.output_format ?? e?.output_config?.format;
}
function JS(e, t, n) {
  let r = qS(t);
  return !t || !(`parse` in (r ?? {})) ? {
    ...e,
    content: e.content.map(e => {
      if (e.type === `text`) {
        let t = Object.defineProperty({
          ...e
        }, `parsed_output`, {
          value: null,
          enumerable: !1
        });
        return Object.defineProperty(t, `parsed`, {
          get() {
            return n.logger.warn("The `parsed` property on `text` blocks is deprecated, please use `parsed_output` instead."), null;
          },
          enumerable: !1
        });
      }
      return e;
    }),
    parsed_output: null
  } : YS(e, t, n);
}
function YS(e, t, n) {
  let r = null,
    i = e.content.map(e => {
      if (e.type === `text`) {
        let i = XS(t, e.text);
        r === null && (r = i);
        let a = Object.defineProperty({
          ...e
        }, `parsed_output`, {
          value: i,
          enumerable: !1
        });
        return Object.defineProperty(a, `parsed`, {
          get() {
            return n.logger.warn("The `parsed` property on `text` blocks is deprecated, please use `parsed_output` instead."), i;
          },
          enumerable: !1
        });
      }
      return e;
    });
  return {
    ...e,
    content: i,
    parsed_output: r
  };
}
function XS(e, t) {
  let n = qS(e);
  if (n?.type !== `json_schema`) return null;
  try {
    return `parse` in n ? n.parse(t) : JSON.parse(t);
  } catch (e) {
    throw new U(`Failed to parse structured output: ${e}`);
  }
}
var ZS = e => {
    let t = 0,
      n = [];
    for (; t < e.length;) {
      let r = e[t];
      if (r === `\\`) {
        t++;
        continue;
      }
      if (r === `{`) {
        n.push({
          type: `brace`,
          value: `{`
        }), t++;
        continue;
      }
      if (r === `}`) {
        n.push({
          type: `brace`,
          value: `}`
        }), t++;
        continue;
      }
      if (r === `[`) {
        n.push({
          type: `paren`,
          value: `[`
        }), t++;
        continue;
      }
      if (r === `]`) {
        n.push({
          type: `paren`,
          value: `]`
        }), t++;
        continue;
      }
      if (r === `:`) {
        n.push({
          type: `separator`,
          value: `:`
        }), t++;
        continue;
      }
      if (r === `,`) {
        n.push({
          type: `delimiter`,
          value: `,`
        }), t++;
        continue;
      }
      if (r === `"`) {
        let i = ``,
          a = !1;
        for (r = e[++t]; r !== `"`;) {
          if (t === e.length) {
            a = !0;
            break;
          }
          if (r === `\\`) {
            if (t++, t === e.length) {
              a = !0;
              break;
            }
            i += r + e[t], r = e[++t];
          } else i += r, r = e[++t];
        }
        r = e[++t], a || n.push({
          type: `string`,
          value: i
        });
        continue;
      }
      if (r && /\s/.test(r)) {
        t++;
        continue;
      }
      let i = /[0-9]/;
      if (r && i.test(r) || r === `-` || r === `.`) {
        let a = ``;
        for (r === `-` && (a += r, r = e[++t]); r && i.test(r) || r === `.`;) a += r, r = e[++t];
        n.push({
          type: `number`,
          value: a
        });
        continue;
      }
      let a = /[a-z]/i;
      if (r && a.test(r)) {
        let i = ``;
        for (; r && a.test(r) && t !== e.length;) i += r, r = e[++t];
        if (i == `true` || i == `false` || i === `null`) n.push({
          type: `name`,
          value: i
        });else {
          t++;
          continue;
        }
        continue;
      }
      t++;
    }
    return n;
  },
  QS = e => {
    if (e.length === 0) return e;
    let t = e[e.length - 1];
    switch (t.type) {
      case `separator`:
        return e = e.slice(0, e.length - 1), QS(e);
      case `number`:
        let n = t.value[t.value.length - 1];
        if (n === `.` || n === `-`) return e = e.slice(0, e.length - 1), QS(e);
      case `string`:
        let r = e[e.length - 2];
        if (r?.type === `delimiter` || r?.type === `brace` && r.value === `{`) return e = e.slice(0, e.length - 1), QS(e);
        break;
      case `delimiter`:
        return e = e.slice(0, e.length - 1), QS(e);
    }
    return e;
  },
  $S = e => {
    let t = [];
    return e.map(e => {
      e.type === `brace` && (e.value === `{` ? t.push(`}`) : t.splice(t.lastIndexOf(`}`), 1)), e.type === `paren` && (e.value === `[` ? t.push(`]`) : t.splice(t.lastIndexOf(`]`), 1));
    }), t.length > 0 && t.reverse().map(t => {
      t === `}` ? e.push({
        type: `brace`,
        value: `}`
      }) : t === `]` && e.push({
        type: `paren`,
        value: `]`
      });
    }), e;
  },
  eC = e => {
    let t = ``;
    return e.map(e => {
      switch (e.type) {
        case `string`:
          t += `"` + e.value + `"`;
          break;
        default:
          t += e.value;
          break;
      }
    }), t;
  },
  tC = e => JSON.parse(eC($S(QS(ZS(e))))),
  nC,
  rC,
  iC,
  aC,
  oC,
  sC,
  cC,
  lC,
  uC,
  dC,
  fC,
  pC,
  mC,
  hC,
  gC,
  _C,
  vC,
  yC,
  bC,
  xC,
  SC,
  CC,
  wC,
  TC,
  EC = `__json_buf`;
function DC(e) {
  return e.type === `tool_use` || e.type === `server_tool_use` || e.type === `mcp_tool_use`;
}
var OC = class e {
    constructor(e, t) {
      nC.add(this), this.messages = [], this.receivedMessages = [], rC.set(this, void 0), iC.set(this, null), this.controller = new AbortController(), aC.set(this, void 0), oC.set(this, () => {}), sC.set(this, () => {}), cC.set(this, void 0), lC.set(this, () => {}), uC.set(this, () => {}), dC.set(this, {}), fC.set(this, !1), pC.set(this, !1), mC.set(this, !1), hC.set(this, !1), gC.set(this, void 0), _C.set(this, void 0), vC.set(this, void 0), xC.set(this, e => {
        if (V(this, pC, !0, `f`), Uy(e) && (e = new Ky()), e instanceof Ky) return V(this, mC, !0, `f`), this._emit(`abort`, e);
        if (e instanceof U) return this._emit(`error`, e);
        if (e instanceof Error) {
          let t = new U(e.message);
          return t.cause = e, this._emit(`error`, t);
        }
        return this._emit(`error`, new U(String(e)));
      }), V(this, aC, new Promise((e, t) => {
        V(this, oC, e, `f`), V(this, sC, t, `f`);
      }), `f`), V(this, cC, new Promise((e, t) => {
        V(this, lC, e, `f`), V(this, uC, t, `f`);
      }), `f`), H(this, aC, `f`).catch(() => {}), H(this, cC, `f`).catch(() => {}), V(this, iC, e, `f`), V(this, vC, t?.logger ?? console, `f`);
    }
    get response() {
      return H(this, gC, `f`);
    }
    get request_id() {
      return H(this, _C, `f`);
    }
    async withResponse() {
      V(this, hC, !0, `f`);
      let e = await H(this, aC, `f`);
      if (!e) throw Error("Could not resolve a `Response` object");
      return {
        data: this,
        response: e,
        request_id: e.headers.get(`request-id`)
      };
    }
    static fromReadableStream(t) {
      let n = new e(null);
      return n._run(() => n._fromReadableStream(t)), n;
    }
    static createMessage(t, n, r, {
      logger: i
    } = {}) {
      let a = new e(n, {
        logger: i
      });
      for (let e of n.messages) a._addMessageParam(e);
      return V(a, iC, {
        ...n,
        stream: !0
      }, `f`), a._run(() => a._createMessage(t, {
        ...n,
        stream: !0
      }, {
        ...r,
        headers: {
          ...r?.headers,
          "X-Stainless-Helper-Method": `stream`
        }
      })), a;
    }
    _run(e) {
      e().then(() => {
        this._emitFinal(), this._emit(`end`);
      }, H(this, xC, `f`));
    }
    _addMessageParam(e) {
      this.messages.push(e);
    }
    _addMessage(e, t = !0) {
      this.receivedMessages.push(e), t && this._emit(`message`, e);
    }
    async _createMessage(e, t, n) {
      let r = n?.signal,
        i;
      r && (r.aborted && this.controller.abort(), i = this.controller.abort.bind(this.controller), r.addEventListener(`abort`, i));
      try {
        H(this, nC, `m`, SC).call(this);
        let {
          response: r,
          data: i
        } = await e.create({
          ...t,
          stream: !0
        }, {
          ...n,
          signal: this.controller.signal
        }).withResponse();
        this._connected(r);
        for await (let e of i) H(this, nC, `m`, CC).call(this, e);
        if (i.controller.signal?.aborted) throw new Ky();
        H(this, nC, `m`, wC).call(this);
      } finally {
        r && i && r.removeEventListener(`abort`, i);
      }
    }
    _connected(e) {
      this.ended || (V(this, gC, e, `f`), V(this, _C, e?.headers.get(`request-id`), `f`), H(this, oC, `f`).call(this, e), this._emit(`connect`));
    }
    get ended() {
      return H(this, fC, `f`);
    }
    get errored() {
      return H(this, pC, `f`);
    }
    get aborted() {
      return H(this, mC, `f`);
    }
    abort() {
      this.controller.abort();
    }
    on(e, t) {
      return (H(this, dC, `f`)[e] || (H(this, dC, `f`)[e] = [])).push({
        listener: t
      }), this;
    }
    off(e, t) {
      let n = H(this, dC, `f`)[e];
      if (!n) return this;
      let r = n.findIndex(e => e.listener === t);
      return r >= 0 && n.splice(r, 1), this;
    }
    once(e, t) {
      return (H(this, dC, `f`)[e] || (H(this, dC, `f`)[e] = [])).push({
        listener: t,
        once: !0
      }), this;
    }
    emitted(e) {
      return new Promise((t, n) => {
        V(this, hC, !0, `f`), e !== `error` && this.once(`error`, n), this.once(e, t);
      });
    }
    async done() {
      V(this, hC, !0, `f`), await H(this, cC, `f`);
    }
    get currentMessage() {
      return H(this, rC, `f`);
    }
    async finalMessage() {
      return await this.done(), H(this, nC, `m`, yC).call(this);
    }
    async finalText() {
      return await this.done(), H(this, nC, `m`, bC).call(this);
    }
    _emit(e, ...t) {
      if (H(this, fC, `f`)) return;
      e === `end` && (V(this, fC, !0, `f`), H(this, lC, `f`).call(this));
      let n = H(this, dC, `f`)[e];
      if (n && (H(this, dC, `f`)[e] = n.filter(e => !e.once), n.forEach(({
        listener: e
      }) => e(...t))), e === `abort`) {
        let e = t[0];
        !H(this, hC, `f`) && !n?.length && Promise.reject(e), H(this, sC, `f`).call(this, e), H(this, uC, `f`).call(this, e), this._emit(`end`);
        return;
      }
      if (e === `error`) {
        let e = t[0];
        !H(this, hC, `f`) && !n?.length && Promise.reject(e), H(this, sC, `f`).call(this, e), H(this, uC, `f`).call(this, e), this._emit(`end`);
      }
    }
    _emitFinal() {
      this.receivedMessages.at(-1) && this._emit(`finalMessage`, H(this, nC, `m`, yC).call(this));
    }
    async _fromReadableStream(e, t) {
      let n = t?.signal,
        r;
      n && (n.aborted && this.controller.abort(), r = this.controller.abort.bind(this.controller), n.addEventListener(`abort`, r));
      try {
        H(this, nC, `m`, SC).call(this), this._connected(null);
        let t = Gx.fromReadableStream(e, this.controller);
        for await (let e of t) H(this, nC, `m`, CC).call(this, e);
        if (t.controller.signal?.aborted) throw new Ky();
        H(this, nC, `m`, wC).call(this);
      } finally {
        n && r && n.removeEventListener(`abort`, r);
      }
    }
    [(rC = new WeakMap(), iC = new WeakMap(), aC = new WeakMap(), oC = new WeakMap(), sC = new WeakMap(), cC = new WeakMap(), lC = new WeakMap(), uC = new WeakMap(), dC = new WeakMap(), fC = new WeakMap(), pC = new WeakMap(), mC = new WeakMap(), hC = new WeakMap(), gC = new WeakMap(), _C = new WeakMap(), vC = new WeakMap(), xC = new WeakMap(), nC = new WeakSet(), yC = function () {
      if (this.receivedMessages.length === 0) throw new U(`stream ended without producing a Message with role=assistant`);
      return this.receivedMessages.at(-1);
    }, bC = function () {
      if (this.receivedMessages.length === 0) throw new U(`stream ended without producing a Message with role=assistant`);
      let e = this.receivedMessages.at(-1).content.filter(e => e.type === `text`).map(e => e.text);
      if (e.length === 0) throw new U(`stream ended without producing a content block with type=text`);
      return e.join(` `);
    }, SC = function () {
      this.ended || V(this, rC, void 0, `f`);
    }, CC = function (e) {
      if (this.ended) return;
      let t = H(this, nC, `m`, TC).call(this, e);
      switch (this._emit(`streamEvent`, e, t), e.type) {
        case `content_block_delta`:
          {
            let n = t.content.at(-1);
            switch (e.delta.type) {
              case `text_delta`:
                n.type === `text` && this._emit(`text`, e.delta.text, n.text || ``);
                break;
              case `citations_delta`:
                n.type === `text` && this._emit(`citation`, e.delta.citation, n.citations ?? []);
                break;
              case `input_json_delta`:
                DC(n) && n.input && this._emit(`inputJson`, e.delta.partial_json, n.input);
                break;
              case `thinking_delta`:
                n.type === `thinking` && this._emit(`thinking`, e.delta.thinking, n.thinking);
                break;
              case `signature_delta`:
                n.type === `thinking` && this._emit(`signature`, n.signature);
                break;
              case `compaction_delta`:
                n.type === `compaction` && n.content && this._emit(`compaction`, n.content);
                break;
              default:
                e.delta;
            }
            break;
          }
        case `message_stop`:
          this._addMessageParam(t), this._addMessage(JS(t, H(this, iC, `f`), {
            logger: H(this, vC, `f`)
          }), !0);
          break;
        case `content_block_stop`:
          this._emit(`contentBlock`, t.content.at(-1));
          break;
        case `message_start`:
          V(this, rC, t, `f`);
          break;
        case `content_block_start`:
        case `message_delta`:
          break;
      }
    }, wC = function () {
      if (this.ended) throw new U(`stream has ended, this shouldn't happen`);
      let e = H(this, rC, `f`);
      if (!e) throw new U(`request ended without sending any chunks`);
      return V(this, rC, void 0, `f`), JS(e, H(this, iC, `f`), {
        logger: H(this, vC, `f`)
      });
    }, TC = function (e) {
      let t = H(this, rC, `f`);
      if (e.type === `message_start`) {
        if (t) throw new U(`Unexpected event order, got ${e.type} before receiving "message_stop"`);
        return e.message;
      }
      if (!t) throw new U(`Unexpected event order, got ${e.type} before "message_start"`);
      switch (e.type) {
        case `message_stop`:
          return t;
        case `message_delta`:
          return t.container = e.delta.container, t.stop_reason = e.delta.stop_reason, t.stop_sequence = e.delta.stop_sequence, t.usage.output_tokens = e.usage.output_tokens, t.context_management = e.context_management, e.usage.input_tokens != null && (t.usage.input_tokens = e.usage.input_tokens), e.usage.cache_creation_input_tokens != null && (t.usage.cache_creation_input_tokens = e.usage.cache_creation_input_tokens), e.usage.cache_read_input_tokens != null && (t.usage.cache_read_input_tokens = e.usage.cache_read_input_tokens), e.usage.server_tool_use != null && (t.usage.server_tool_use = e.usage.server_tool_use), e.usage.iterations != null && (t.usage.iterations = e.usage.iterations), t;
        case `content_block_start`:
          return t.content.push(e.content_block), t;
        case `content_block_delta`:
          {
            let n = t.content.at(e.index);
            switch (e.delta.type) {
              case `text_delta`:
                n?.type === `text` && (t.content[e.index] = {
                  ...n,
                  text: (n.text || ``) + e.delta.text
                });
                break;
              case `citations_delta`:
                n?.type === `text` && (t.content[e.index] = {
                  ...n,
                  citations: [...(n.citations ?? []), e.delta.citation]
                });
                break;
              case `input_json_delta`:
                if (n && DC(n)) {
                  let r = n[EC] || ``;
                  r += e.delta.partial_json;
                  let i = {
                    ...n
                  };
                  if (Object.defineProperty(i, EC, {
                    value: r,
                    enumerable: !1,
                    writable: !0
                  }), r) try {
                    i.input = tC(r);
                  } catch (e) {
                    let t = new U(`Unable to parse tool parameter JSON from model. Please retry your request or adjust your prompt. Error: ${e}. JSON: ${r}`);
                    H(this, xC, `f`).call(this, t);
                  }
                  t.content[e.index] = i;
                }
                break;
              case `thinking_delta`:
                n?.type === `thinking` && (t.content[e.index] = {
                  ...n,
                  thinking: n.thinking + e.delta.thinking
                });
                break;
              case `signature_delta`:
                n?.type === `thinking` && (t.content[e.index] = {
                  ...n,
                  signature: e.delta.signature
                });
                break;
              case `compaction_delta`:
                n?.type === `compaction` && (t.content[e.index] = {
                  ...n,
                  content: (n.content || ``) + e.delta.content
                });
                break;
              default:
                e.delta;
            }
            return t;
          }
        case `content_block_stop`:
          return t;
      }
    }, Symbol.asyncIterator)]() {
      let e = [],
        t = [],
        n = !1;
      return this.on(`streamEvent`, n => {
        let r = t.shift();
        r ? r.resolve(n) : e.push(n);
      }), this.on(`end`, () => {
        n = !0;
        for (let e of t) e.resolve(void 0);
        t.length = 0;
      }), this.on(`abort`, e => {
        n = !0;
        for (let n of t) n.reject(e);
        t.length = 0;
      }), this.on(`error`, e => {
        n = !0;
        for (let n of t) n.reject(e);
        t.length = 0;
      }), {
        next: async () => e.length ? {
          value: e.shift(),
          done: !1
        } : n ? {
          value: void 0,
          done: !0
        } : new Promise((e, n) => t.push({
          resolve: e,
          reject: n
        })).then(e => e ? {
          value: e,
          done: !1
        } : {
          value: void 0,
          done: !0
        }),
        return: async () => (this.abort(), {
          value: void 0,
          done: !0
        })
      };
    }
    toReadableStream() {
      return new Gx(this[Symbol.asyncIterator].bind(this), this.controller).toReadableStream();
    }
  },
  kC = class extends Error {
    constructor(e) {
      let t = typeof e == `string` ? e : e.map(e => e.type === `text` ? e.text : `[${e.type}]`).join(` `);
      super(t), this.name = `ToolError`, this.content = e;
    }
  },
  AC = `You have been working on the task described above but have not yet completed it. Write a continuation summary that will allow you (or another instance of yourself) to resume work efficiently in a future context window where the conversation history will be replaced with this summary. Your summary should be structured, concise, and actionable. Include:
1. Task Overview
The user's core request and success criteria
Any clarifications or constraints they specified
2. Current State
What has been completed so far
Files created, modified, or analyzed (with paths if relevant)
Key outputs or artifacts produced
3. Important Discoveries
Technical constraints or requirements uncovered
Decisions made and their rationale
Errors encountered and how they were resolved
What approaches were tried that didn't work (and why)
4. Next Steps
Specific actions needed to complete the task
Any blockers or open questions to resolve
Priority order if multiple steps remain
5. Context to Preserve
User preferences or style requirements
Domain-specific details that aren't obvious
Any promises made to the user
Be concise but complete—err on the side of including information that would prevent duplicate work or repeated mistakes. Write in a way that enables immediate resumption of the task.
Wrap your summary in <summary></summary> tags.`,
  jC,
  MC,
  NC,
  PC,
  FC,
  IC,
  LC,
  RC,
  zC,
  BC,
  VC;
function HC() {
  let e, t;
  return {
    promise: new Promise((n, r) => {
      e = n, t = r;
    }),
    resolve: e,
    reject: t
  };
}
var UC = class {
  constructor(e, t, n) {
    jC.add(this), this.client = e, MC.set(this, !1), NC.set(this, !1), PC.set(this, void 0), FC.set(this, void 0), IC.set(this, void 0), LC.set(this, void 0), RC.set(this, void 0), zC.set(this, 0), V(this, PC, {
      params: {
        ...t,
        messages: structuredClone(t.messages)
      }
    }, `f`);
    let r = [`BetaToolRunner`, ...OS(t.tools, t.messages)].join(`, `);
    V(this, FC, {
      ...n,
      headers: q([{
        "x-stainless-helper": r
      }, n?.headers])
    }, `f`), V(this, RC, HC(), `f`), t.compactionControl?.enabled && console.warn('Anthropic: The `compactionControl` parameter is deprecated and will be removed in a future version. Use server-side compaction instead by passing `edits: [{ type: "compact_20260112" }]` in the params passed to `toolRunner()`. See https://platform.claude.com/docs/en/build-with-claude/compaction');
  }
  async *[(MC = new WeakMap(), NC = new WeakMap(), PC = new WeakMap(), FC = new WeakMap(), IC = new WeakMap(), LC = new WeakMap(), RC = new WeakMap(), zC = new WeakMap(), jC = new WeakSet(), BC = async function () {
    let e = H(this, PC, `f`).params.compactionControl;
    if (!e || !e.enabled) return !1;
    let t = 0;
    if (H(this, IC, `f`) !== void 0) try {
      let e = await H(this, IC, `f`);
      t = e.usage.input_tokens + (e.usage.cache_creation_input_tokens ?? 0) + (e.usage.cache_read_input_tokens ?? 0) + e.usage.output_tokens;
    } catch {
      return !1;
    }
    let n = e.contextTokenThreshold ?? 1e5;
    if (t < n) return !1;
    let r = e.model ?? H(this, PC, `f`).params.model,
      i = e.summaryPrompt ?? AC,
      a = H(this, PC, `f`).params.messages;
    if (a[a.length - 1].role === `assistant`) {
      let e = a[a.length - 1];
      if (Array.isArray(e.content)) {
        let t = e.content.filter(e => e.type !== `tool_use`);
        t.length === 0 ? a.pop() : e.content = t;
      }
    }
    let o = await this.client.beta.messages.create({
      model: r,
      messages: [...a, {
        role: `user`,
        content: [{
          type: `text`,
          text: i
        }]
      }],
      max_tokens: H(this, PC, `f`).params.max_tokens
    }, {
      signal: H(this, FC, `f`).signal,
      headers: q([H(this, FC, `f`).headers, {
        "x-stainless-helper": `compaction`
      }])
    });
    if (o.content[0]?.type !== `text`) throw new U(`Expected text response for compaction`);
    return H(this, PC, `f`).params.messages = [{
      role: `user`,
      content: o.content
    }], !0;
  }, Symbol.asyncIterator)]() {
    var e;
    if (H(this, MC, `f`)) throw new U(`Cannot iterate over a consumed stream`);
    V(this, MC, !0, `f`), V(this, NC, !0, `f`), V(this, LC, void 0, `f`);
    try {
      for (;;) {
        let t;
        try {
          if (H(this, PC, `f`).params.max_iterations && H(this, zC, `f`) >= H(this, PC, `f`).params.max_iterations) break;
          V(this, NC, !1, `f`), V(this, LC, void 0, `f`), V(this, zC, (e = H(this, zC, `f`), e++, e), `f`), V(this, IC, void 0, `f`);
          let {
            max_iterations: n,
            compactionControl: r,
            ...i
          } = H(this, PC, `f`).params;
          if (i.stream ? (t = this.client.beta.messages.stream({
            ...i
          }, H(this, FC, `f`)), V(this, IC, t.finalMessage(), `f`), H(this, IC, `f`).catch(() => {}), yield t) : (V(this, IC, this.client.beta.messages.create({
            ...i,
            stream: !1
          }, H(this, FC, `f`)), `f`), yield H(this, IC, `f`)), !(await H(this, jC, `m`, BC).call(this))) {
            if (!H(this, NC, `f`)) {
              let {
                role: e,
                content: t
              } = await H(this, IC, `f`);
              H(this, PC, `f`).params.messages.push({
                role: e,
                content: t
              });
            }
            let e = await H(this, jC, `m`, VC).call(this, H(this, PC, `f`).params.messages.at(-1));
            if (e) H(this, PC, `f`).params.messages.push(e);else if (!H(this, NC, `f`)) break;
          }
        } finally {
          t && t.abort();
        }
      }
      if (!H(this, IC, `f`)) throw new U(`ToolRunner concluded without a message from the server`);
      H(this, RC, `f`).resolve(await H(this, IC, `f`));
    } catch (e) {
      throw V(this, MC, !1, `f`), H(this, RC, `f`).promise.catch(() => {}), H(this, RC, `f`).reject(e), V(this, RC, HC(), `f`), e;
    }
  }
  setMessagesParams(e) {
    typeof e == `function` ? H(this, PC, `f`).params = e(H(this, PC, `f`).params) : H(this, PC, `f`).params = e, V(this, NC, !0, `f`), V(this, LC, void 0, `f`);
  }
  setRequestOptions(e) {
    typeof e == `function` ? V(this, FC, e(H(this, FC, `f`)), `f`) : V(this, FC, {
      ...H(this, FC, `f`),
      ...e
    }, `f`);
  }
  async generateToolResponse(e = H(this, FC, `f`).signal) {
    let t = (await H(this, IC, `f`)) ?? this.params.messages.at(-1);
    return t ? H(this, jC, `m`, VC).call(this, t, e) : null;
  }
  done() {
    return H(this, RC, `f`).promise;
  }
  async runUntilDone() {
    if (!H(this, MC, `f`)) for await (let e of this);
    return this.done();
  }
  get params() {
    return H(this, PC, `f`).params;
  }
  pushMessages(...e) {
    this.setMessagesParams(t => ({
      ...t,
      messages: [...t.messages, ...e]
    }));
  }
  then(e, t) {
    return this.runUntilDone().then(e, t);
  }
};
VC = async function (e, t = H(this, FC, `f`).signal) {
  return H(this, LC, `f`) === void 0 && V(this, LC, WC(H(this, PC, `f`).params, e, {
    ...H(this, FC, `f`),
    signal: t
  }), `f`), H(this, LC, `f`);
};
async function WC(e, t = e.messages.at(-1), n) {
  if (!t || t.role !== `assistant` || !t.content || typeof t.content == `string`) return null;
  let r = t.content.filter(e => e.type === `tool_use`);
  return r.length === 0 ? null : {
    role: `user`,
    content: await Promise.all(r.map(async t => {
      let r = e.tools.find(e => (`name` in e ? e.name : e.mcp_server_name) === t.name);
      if (!r || !(`run` in r)) return {
        type: `tool_result`,
        tool_use_id: t.id,
        content: `Error: Tool '${t.name}' not found`,
        is_error: !0
      };
      try {
        let e = t.input;
        `parse` in r && r.parse && (e = r.parse(e));
        let i = await r.run(e, {
          toolUseBlock: t,
          signal: n?.signal
        });
        return {
          type: `tool_result`,
          tool_use_id: t.id,
          content: i
        };
      } catch (e) {
        return {
          type: `tool_result`,
          tool_use_id: t.id,
          content: e instanceof kC ? e.content : `Error: ${e instanceof Error ? e.message : String(e)}`,
          is_error: !0
        };
      }
    }))
  };
}
var GC = {
    "claude-1.3": `November 6th, 2024`,
    "claude-1.3-100k": `November 6th, 2024`,
    "claude-instant-1.1": `November 6th, 2024`,
    "claude-instant-1.1-100k": `November 6th, 2024`,
    "claude-instant-1.2": `November 6th, 2024`,
    "claude-3-sonnet-20240229": `July 21st, 2025`,
    "claude-3-opus-20240229": `January 5th, 2026`,
    "claude-2.1": `July 21st, 2025`,
    "claude-2.0": `July 21st, 2025`,
    "claude-3-7-sonnet-latest": `February 19th, 2026`,
    "claude-3-7-sonnet-20250219": `February 19th, 2026`
  },
  KC = [`claude-mythos-preview`, `claude-opus-4-6`],
  qC = class extends K {
    constructor() {
      super(...arguments), this.batches = new GS(this._client);
    }
    create(e, t) {
      let n = JC(e),
        {
          betas: r,
          ...i
        } = n;
      i.model in GC && console.warn(`The model '${i.model}' is deprecated and will reach end-of-life on ${GC[i.model]}\nPlease migrate to a newer model. Visit https://docs.anthropic.com/en/docs/resources/model-deprecations for more information.`), KC.includes(i.model) && i.thinking && i.thinking.type === `enabled` && console.warn(`Using Claude with ${i.model} and 'thinking.type=enabled' is deprecated. Use 'thinking.type=adaptive' instead which results in better model performance in our testing: https://platform.claude.com/docs/en/build-with-claude/adaptive-thinking`);
      let a = this._client._options.timeout;
      if (!i.stream && a == null) {
        let e = KS[i.model] ?? void 0;
        a = this._client.calculateNonstreamingTimeout(i.max_tokens, e);
      }
      let o = kS(i.tools, i.messages);
      return this._client.post(`/v1/messages?beta=true`, {
        body: i,
        timeout: a ?? 6e5,
        ...t,
        headers: q([{
          ...(r?.toString() == null ? void 0 : {
            "anthropic-beta": r?.toString()
          })
        }, o, t?.headers]),
        stream: n.stream ?? !1
      });
    }
    parse(e, t) {
      return t = {
        ...t,
        headers: q([{
          "anthropic-beta": [...(e.betas ?? []), `structured-outputs-2025-12-15`].toString()
        }, t?.headers])
      }, this.create(e, t).then(t => YS(t, e, {
        logger: this._client.logger ?? console
      }));
    }
    stream(e, t) {
      return OC.createMessage(this, e, t);
    }
    countTokens(e, t) {
      let {
        betas: n,
        ...r
      } = JC(e);
      return this._client.post(`/v1/messages/count_tokens?beta=true`, {
        body: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `token-counting-2024-11-01`].toString()
        }, t?.headers])
      });
    }
    toolRunner(e, t) {
      return new UC(this._client, e, t);
    }
  };
function JC(e) {
  if (!e.output_format) return e;
  if (e.output_config?.format) throw new U(`Both output_format and output_config.format were provided. Please use only output_config.format (output_format is deprecated).`);
  let {
    output_format: t,
    ...n
  } = e;
  return {
    ...n,
    output_config: {
      ...e.output_config,
      format: t
    }
  };
}
qC.Batches = GS, qC.BetaToolRunner = UC, qC.ToolError = kC;
var YC = class extends K {
    list(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.getAPIList(J`/v1/sessions/${e}/events?beta=true`, iS, {
        query: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    send(e, t, n) {
      let {
        betas: r,
        ...i
      } = t;
      return this._client.post(J`/v1/sessions/${e}/events?beta=true`, {
        body: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    stream(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/sessions/${e}/events/stream?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers]),
        stream: !0
      });
    }
  },
  XC = class extends K {
    retrieve(e, t, n) {
      let {
        session_id: r,
        betas: i
      } = t;
      return this._client.get(J`/v1/sessions/${r}/resources/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    update(e, t, n) {
      let {
        session_id: r,
        betas: i,
        ...a
      } = t;
      return this._client.post(J`/v1/sessions/${r}/resources/${e}?beta=true`, {
        body: a,
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    list(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.getAPIList(J`/v1/sessions/${e}/resources?beta=true`, iS, {
        query: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    delete(e, t, n) {
      let {
        session_id: r,
        betas: i
      } = t;
      return this._client.delete(J`/v1/sessions/${r}/resources/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    add(e, t, n) {
      let {
        betas: r,
        ...i
      } = t;
      return this._client.post(J`/v1/sessions/${e}/resources?beta=true`, {
        body: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  },
  ZC = class extends K {
    list(e, t, n) {
      let {
        session_id: r,
        betas: i,
        ...a
      } = t;
      return this._client.getAPIList(J`/v1/sessions/${r}/threads/${e}/events?beta=true`, iS, {
        query: a,
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    stream(e, t, n) {
      let {
        session_id: r,
        betas: i
      } = t;
      return this._client.get(J`/v1/sessions/${r}/threads/${e}/stream?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers]),
        stream: !0
      });
    }
  },
  QC = class extends K {
    constructor() {
      super(...arguments), this.events = new ZC(this._client);
    }
    retrieve(e, t, n) {
      let {
        session_id: r,
        betas: i
      } = t;
      return this._client.get(J`/v1/sessions/${r}/threads/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    list(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.getAPIList(J`/v1/sessions/${e}/threads?beta=true`, iS, {
        query: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    archive(e, t, n) {
      let {
        session_id: r,
        betas: i
      } = t;
      return this._client.post(J`/v1/sessions/${r}/threads/${e}/archive?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  };
QC.Events = ZC;
var $C = class extends K {
  constructor() {
    super(...arguments), this.events = new YC(this._client), this.resources = new XC(this._client), this.threads = new QC(this._client);
  }
  create(e, t) {
    let {
      betas: n,
      ...r
    } = e;
    return this._client.post(`/v1/sessions?beta=true`, {
      body: r,
      ...t,
      headers: q([{
        "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
      }, t?.headers])
    });
  }
  retrieve(e, t = {}, n) {
    let {
      betas: r
    } = t ?? {};
    return this._client.get(J`/v1/sessions/${e}?beta=true`, {
      ...n,
      headers: q([{
        "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
      }, n?.headers])
    });
  }
  update(e, t, n) {
    let {
      betas: r,
      ...i
    } = t;
    return this._client.post(J`/v1/sessions/${e}?beta=true`, {
      body: i,
      ...n,
      headers: q([{
        "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
      }, n?.headers])
    });
  }
  list(e = {}, t) {
    let {
      betas: n,
      ...r
    } = e ?? {};
    return this._client.getAPIList(`/v1/sessions?beta=true`, iS, {
      query: r,
      ...t,
      headers: q([{
        "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
      }, t?.headers])
    });
  }
  delete(e, t = {}, n) {
    let {
      betas: r
    } = t ?? {};
    return this._client.delete(J`/v1/sessions/${e}?beta=true`, {
      ...n,
      headers: q([{
        "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
      }, n?.headers])
    });
  }
  archive(e, t = {}, n) {
    let {
      betas: r
    } = t ?? {};
    return this._client.post(J`/v1/sessions/${e}/archive?beta=true`, {
      ...n,
      headers: q([{
        "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
      }, n?.headers])
    });
  }
};
$C.Events = YC, $C.Resources = XC, $C.Threads = QC;
var ew = class extends K {
    create(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.post(J`/v1/skills/${e}/versions?beta=true`, lS({
        body: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `skills-2025-10-02`].toString()
        }, n?.headers])
      }, this._client));
    }
    retrieve(e, t, n) {
      let {
        skill_id: r,
        betas: i
      } = t;
      return this._client.get(J`/v1/skills/${r}/versions/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `skills-2025-10-02`].toString()
        }, n?.headers])
      });
    }
    list(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.getAPIList(J`/v1/skills/${e}/versions?beta=true`, iS, {
        query: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `skills-2025-10-02`].toString()
        }, n?.headers])
      });
    }
    delete(e, t, n) {
      let {
        skill_id: r,
        betas: i
      } = t;
      return this._client.delete(J`/v1/skills/${r}/versions/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `skills-2025-10-02`].toString()
        }, n?.headers])
      });
    }
  },
  tw = class extends K {
    constructor() {
      super(...arguments), this.versions = new ew(this._client);
    }
    create(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.post(`/v1/skills?beta=true`, lS({
        body: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `skills-2025-10-02`].toString()
        }, t?.headers])
      }, this._client, !1));
    }
    retrieve(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/skills/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `skills-2025-10-02`].toString()
        }, n?.headers])
      });
    }
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/skills?beta=true`, iS, {
        query: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `skills-2025-10-02`].toString()
        }, t?.headers])
      });
    }
    delete(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.delete(J`/v1/skills/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `skills-2025-10-02`].toString()
        }, n?.headers])
      });
    }
  };
tw.Versions = ew;
var nw = class extends K {
    create(e, t, n) {
      let {
        betas: r,
        ...i
      } = t;
      return this._client.post(J`/v1/vaults/${e}/credentials?beta=true`, {
        body: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    retrieve(e, t, n) {
      let {
        vault_id: r,
        betas: i
      } = t;
      return this._client.get(J`/v1/vaults/${r}/credentials/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    update(e, t, n) {
      let {
        vault_id: r,
        betas: i,
        ...a
      } = t;
      return this._client.post(J`/v1/vaults/${r}/credentials/${e}?beta=true`, {
        body: a,
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    list(e, t = {}, n) {
      let {
        betas: r,
        ...i
      } = t ?? {};
      return this._client.getAPIList(J`/v1/vaults/${e}/credentials?beta=true`, iS, {
        query: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    delete(e, t, n) {
      let {
        vault_id: r,
        betas: i
      } = t;
      return this._client.delete(J`/v1/vaults/${r}/credentials/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    archive(e, t, n) {
      let {
        vault_id: r,
        betas: i
      } = t;
      return this._client.post(J`/v1/vaults/${r}/credentials/${e}/archive?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    mcpOAuthValidate(e, t, n) {
      let {
        vault_id: r,
        betas: i
      } = t;
      return this._client.post(J`/v1/vaults/${r}/credentials/${e}/mcp_oauth_validate?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(i ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  },
  rw = class extends K {
    constructor() {
      super(...arguments), this.credentials = new nw(this._client);
    }
    create(e, t) {
      let {
        betas: n,
        ...r
      } = e;
      return this._client.post(`/v1/vaults?beta=true`, {
        body: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
        }, t?.headers])
      });
    }
    retrieve(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/vaults/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    update(e, t, n) {
      let {
        betas: r,
        ...i
      } = t;
      return this._client.post(J`/v1/vaults/${e}?beta=true`, {
        body: i,
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/vaults?beta=true`, iS, {
        query: r,
        ...t,
        headers: q([{
          "anthropic-beta": [...(n ?? []), `managed-agents-2026-04-01`].toString()
        }, t?.headers])
      });
    }
    delete(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.delete(J`/v1/vaults/${e}?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
    archive(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.post(J`/v1/vaults/${e}/archive?beta=true`, {
        ...n,
        headers: q([{
          "anthropic-beta": [...(r ?? []), `managed-agents-2026-04-01`].toString()
        }, n?.headers])
      });
    }
  };
rw.Credentials = nw;
var iw = class extends K {
  constructor() {
    super(...arguments), this.models = new MS(this._client), this.messages = new qC(this._client), this.agents = new BS(this._client), this.environments = new TS(this._client), this.sessions = new $C(this._client), this.vaults = new rw(this._client), this.memoryStores = new US(this._client), this.files = new jS(this._client), this.skills = new tw(this._client), this.webhooks = new RS(this._client), this.userProfiles = new NS(this._client);
  }
};
iw.Models = MS, iw.Messages = qC, iw.Agents = BS, iw.Environments = TS, iw.Sessions = $C, iw.Vaults = rw, iw.MemoryStores = US, iw.Files = jS, iw.Skills = tw, iw.Webhooks = RS, iw.UserProfiles = NS;
var aw = class extends K {
  create(e, t) {
    let {
      betas: n,
      ...r
    } = e;
    return this._client.post(`/v1/complete`, {
      body: r,
      timeout: this._client._options.timeout ?? 6e5,
      ...t,
      headers: q([{
        ...(n?.toString() == null ? void 0 : {
          "anthropic-beta": n?.toString()
        })
      }, t?.headers]),
      stream: e.stream ?? !1
    });
  }
};
function ow(e) {
  return e?.output_config?.format;
}
function sw(e, t, n) {
  let r = ow(t);
  return !t || !(`parse` in (r ?? {})) ? {
    ...e,
    content: e.content.map(e => e.type === `text` ? Object.defineProperty({
      ...e
    }, `parsed_output`, {
      value: null,
      enumerable: !1
    }) : e),
    parsed_output: null
  } : cw(e, t, n);
}
function cw(e, t, n) {
  let r = null,
    i = e.content.map(e => {
      if (e.type === `text`) {
        let n = lw(t, e.text);
        return r === null && (r = n), Object.defineProperty({
          ...e
        }, `parsed_output`, {
          value: n,
          enumerable: !1
        });
      }
      return e;
    });
  return {
    ...e,
    content: i,
    parsed_output: r
  };
}
function lw(e, t) {
  let n = ow(e);
  if (n?.type !== `json_schema`) return null;
  try {
    return `parse` in n ? n.parse(t) : JSON.parse(t);
  } catch (e) {
    throw new U(`Failed to parse structured output: ${e}`);
  }
}
var uw,
  dw,
  fw,
  pw,
  mw,
  hw,
  gw,
  _w,
  vw,
  yw,
  bw,
  xw,
  Sw,
  Cw,
  ww,
  Tw,
  Ew,
  Dw,
  Ow,
  kw,
  Aw,
  jw,
  Mw,
  Nw,
  Pw = `__json_buf`;
function Fw(e) {
  return e.type === `tool_use` || e.type === `server_tool_use`;
}
var Iw = class e {
    constructor(e, t) {
      uw.add(this), this.messages = [], this.receivedMessages = [], dw.set(this, void 0), fw.set(this, null), this.controller = new AbortController(), pw.set(this, void 0), mw.set(this, () => {}), hw.set(this, () => {}), gw.set(this, void 0), _w.set(this, () => {}), vw.set(this, () => {}), yw.set(this, {}), bw.set(this, !1), xw.set(this, !1), Sw.set(this, !1), Cw.set(this, !1), ww.set(this, void 0), Tw.set(this, void 0), Ew.set(this, void 0), kw.set(this, e => {
        if (V(this, xw, !0, `f`), Uy(e) && (e = new Ky()), e instanceof Ky) return V(this, Sw, !0, `f`), this._emit(`abort`, e);
        if (e instanceof U) return this._emit(`error`, e);
        if (e instanceof Error) {
          let t = new U(e.message);
          return t.cause = e, this._emit(`error`, t);
        }
        return this._emit(`error`, new U(String(e)));
      }), V(this, pw, new Promise((e, t) => {
        V(this, mw, e, `f`), V(this, hw, t, `f`);
      }), `f`), V(this, gw, new Promise((e, t) => {
        V(this, _w, e, `f`), V(this, vw, t, `f`);
      }), `f`), H(this, pw, `f`).catch(() => {}), H(this, gw, `f`).catch(() => {}), V(this, fw, e, `f`), V(this, Ew, t?.logger ?? console, `f`);
    }
    get response() {
      return H(this, ww, `f`);
    }
    get request_id() {
      return H(this, Tw, `f`);
    }
    async withResponse() {
      V(this, Cw, !0, `f`);
      let e = await H(this, pw, `f`);
      if (!e) throw Error("Could not resolve a `Response` object");
      return {
        data: this,
        response: e,
        request_id: e.headers.get(`request-id`)
      };
    }
    static fromReadableStream(t) {
      let n = new e(null);
      return n._run(() => n._fromReadableStream(t)), n;
    }
    static createMessage(t, n, r, {
      logger: i
    } = {}) {
      let a = new e(n, {
        logger: i
      });
      for (let e of n.messages) a._addMessageParam(e);
      return V(a, fw, {
        ...n,
        stream: !0
      }, `f`), a._run(() => a._createMessage(t, {
        ...n,
        stream: !0
      }, {
        ...r,
        headers: {
          ...r?.headers,
          "X-Stainless-Helper-Method": `stream`
        }
      })), a;
    }
    _run(e) {
      e().then(() => {
        this._emitFinal(), this._emit(`end`);
      }, H(this, kw, `f`));
    }
    _addMessageParam(e) {
      this.messages.push(e);
    }
    _addMessage(e, t = !0) {
      this.receivedMessages.push(e), t && this._emit(`message`, e);
    }
    async _createMessage(e, t, n) {
      let r = n?.signal,
        i;
      r && (r.aborted && this.controller.abort(), i = this.controller.abort.bind(this.controller), r.addEventListener(`abort`, i));
      try {
        H(this, uw, `m`, Aw).call(this);
        let {
          response: r,
          data: i
        } = await e.create({
          ...t,
          stream: !0
        }, {
          ...n,
          signal: this.controller.signal
        }).withResponse();
        this._connected(r);
        for await (let e of i) H(this, uw, `m`, jw).call(this, e);
        if (i.controller.signal?.aborted) throw new Ky();
        H(this, uw, `m`, Mw).call(this);
      } finally {
        r && i && r.removeEventListener(`abort`, i);
      }
    }
    _connected(e) {
      this.ended || (V(this, ww, e, `f`), V(this, Tw, e?.headers.get(`request-id`), `f`), H(this, mw, `f`).call(this, e), this._emit(`connect`));
    }
    get ended() {
      return H(this, bw, `f`);
    }
    get errored() {
      return H(this, xw, `f`);
    }
    get aborted() {
      return H(this, Sw, `f`);
    }
    abort() {
      this.controller.abort();
    }
    on(e, t) {
      return (H(this, yw, `f`)[e] || (H(this, yw, `f`)[e] = [])).push({
        listener: t
      }), this;
    }
    off(e, t) {
      let n = H(this, yw, `f`)[e];
      if (!n) return this;
      let r = n.findIndex(e => e.listener === t);
      return r >= 0 && n.splice(r, 1), this;
    }
    once(e, t) {
      return (H(this, yw, `f`)[e] || (H(this, yw, `f`)[e] = [])).push({
        listener: t,
        once: !0
      }), this;
    }
    emitted(e) {
      return new Promise((t, n) => {
        V(this, Cw, !0, `f`), e !== `error` && this.once(`error`, n), this.once(e, t);
      });
    }
    async done() {
      V(this, Cw, !0, `f`), await H(this, gw, `f`);
    }
    get currentMessage() {
      return H(this, dw, `f`);
    }
    async finalMessage() {
      return await this.done(), H(this, uw, `m`, Dw).call(this);
    }
    async finalText() {
      return await this.done(), H(this, uw, `m`, Ow).call(this);
    }
    _emit(e, ...t) {
      if (H(this, bw, `f`)) return;
      e === `end` && (V(this, bw, !0, `f`), H(this, _w, `f`).call(this));
      let n = H(this, yw, `f`)[e];
      if (n && (H(this, yw, `f`)[e] = n.filter(e => !e.once), n.forEach(({
        listener: e
      }) => e(...t))), e === `abort`) {
        let e = t[0];
        !H(this, Cw, `f`) && !n?.length && Promise.reject(e), H(this, hw, `f`).call(this, e), H(this, vw, `f`).call(this, e), this._emit(`end`);
        return;
      }
      if (e === `error`) {
        let e = t[0];
        !H(this, Cw, `f`) && !n?.length && Promise.reject(e), H(this, hw, `f`).call(this, e), H(this, vw, `f`).call(this, e), this._emit(`end`);
      }
    }
    _emitFinal() {
      this.receivedMessages.at(-1) && this._emit(`finalMessage`, H(this, uw, `m`, Dw).call(this));
    }
    async _fromReadableStream(e, t) {
      let n = t?.signal,
        r;
      n && (n.aborted && this.controller.abort(), r = this.controller.abort.bind(this.controller), n.addEventListener(`abort`, r));
      try {
        H(this, uw, `m`, Aw).call(this), this._connected(null);
        let t = Gx.fromReadableStream(e, this.controller);
        for await (let e of t) H(this, uw, `m`, jw).call(this, e);
        if (t.controller.signal?.aborted) throw new Ky();
        H(this, uw, `m`, Mw).call(this);
      } finally {
        n && r && n.removeEventListener(`abort`, r);
      }
    }
    [(dw = new WeakMap(), fw = new WeakMap(), pw = new WeakMap(), mw = new WeakMap(), hw = new WeakMap(), gw = new WeakMap(), _w = new WeakMap(), vw = new WeakMap(), yw = new WeakMap(), bw = new WeakMap(), xw = new WeakMap(), Sw = new WeakMap(), Cw = new WeakMap(), ww = new WeakMap(), Tw = new WeakMap(), Ew = new WeakMap(), kw = new WeakMap(), uw = new WeakSet(), Dw = function () {
      if (this.receivedMessages.length === 0) throw new U(`stream ended without producing a Message with role=assistant`);
      return this.receivedMessages.at(-1);
    }, Ow = function () {
      if (this.receivedMessages.length === 0) throw new U(`stream ended without producing a Message with role=assistant`);
      let e = this.receivedMessages.at(-1).content.filter(e => e.type === `text`).map(e => e.text);
      if (e.length === 0) throw new U(`stream ended without producing a content block with type=text`);
      return e.join(` `);
    }, Aw = function () {
      this.ended || V(this, dw, void 0, `f`);
    }, jw = function (e) {
      if (this.ended) return;
      let t = H(this, uw, `m`, Nw).call(this, e);
      switch (this._emit(`streamEvent`, e, t), e.type) {
        case `content_block_delta`:
          {
            let n = t.content.at(-1);
            switch (e.delta.type) {
              case `text_delta`:
                n.type === `text` && this._emit(`text`, e.delta.text, n.text || ``);
                break;
              case `citations_delta`:
                n.type === `text` && this._emit(`citation`, e.delta.citation, n.citations ?? []);
                break;
              case `input_json_delta`:
                Fw(n) && n.input && this._emit(`inputJson`, e.delta.partial_json, n.input);
                break;
              case `thinking_delta`:
                n.type === `thinking` && this._emit(`thinking`, e.delta.thinking, n.thinking);
                break;
              case `signature_delta`:
                n.type === `thinking` && this._emit(`signature`, n.signature);
                break;
              default:
                e.delta;
            }
            break;
          }
        case `message_stop`:
          this._addMessageParam(t), this._addMessage(sw(t, H(this, fw, `f`), {
            logger: H(this, Ew, `f`)
          }), !0);
          break;
        case `content_block_stop`:
          this._emit(`contentBlock`, t.content.at(-1));
          break;
        case `message_start`:
          V(this, dw, t, `f`);
          break;
        case `content_block_start`:
        case `message_delta`:
          break;
      }
    }, Mw = function () {
      if (this.ended) throw new U(`stream has ended, this shouldn't happen`);
      let e = H(this, dw, `f`);
      if (!e) throw new U(`request ended without sending any chunks`);
      return V(this, dw, void 0, `f`), sw(e, H(this, fw, `f`), {
        logger: H(this, Ew, `f`)
      });
    }, Nw = function (e) {
      let t = H(this, dw, `f`);
      if (e.type === `message_start`) {
        if (t) throw new U(`Unexpected event order, got ${e.type} before receiving "message_stop"`);
        return e.message;
      }
      if (!t) throw new U(`Unexpected event order, got ${e.type} before "message_start"`);
      switch (e.type) {
        case `message_stop`:
          return t;
        case `message_delta`:
          return t.stop_reason = e.delta.stop_reason, t.stop_sequence = e.delta.stop_sequence, t.usage.output_tokens = e.usage.output_tokens, e.usage.input_tokens != null && (t.usage.input_tokens = e.usage.input_tokens), e.usage.cache_creation_input_tokens != null && (t.usage.cache_creation_input_tokens = e.usage.cache_creation_input_tokens), e.usage.cache_read_input_tokens != null && (t.usage.cache_read_input_tokens = e.usage.cache_read_input_tokens), e.usage.server_tool_use != null && (t.usage.server_tool_use = e.usage.server_tool_use), t;
        case `content_block_start`:
          return t.content.push({
            ...e.content_block
          }), t;
        case `content_block_delta`:
          {
            let n = t.content.at(e.index);
            switch (e.delta.type) {
              case `text_delta`:
                n?.type === `text` && (t.content[e.index] = {
                  ...n,
                  text: (n.text || ``) + e.delta.text
                });
                break;
              case `citations_delta`:
                n?.type === `text` && (t.content[e.index] = {
                  ...n,
                  citations: [...(n.citations ?? []), e.delta.citation]
                });
                break;
              case `input_json_delta`:
                if (n && Fw(n)) {
                  let r = n[Pw] || ``;
                  r += e.delta.partial_json;
                  let i = {
                    ...n
                  };
                  Object.defineProperty(i, Pw, {
                    value: r,
                    enumerable: !1,
                    writable: !0
                  }), r && (i.input = tC(r)), t.content[e.index] = i;
                }
                break;
              case `thinking_delta`:
                n?.type === `thinking` && (t.content[e.index] = {
                  ...n,
                  thinking: n.thinking + e.delta.thinking
                });
                break;
              case `signature_delta`:
                n?.type === `thinking` && (t.content[e.index] = {
                  ...n,
                  signature: e.delta.signature
                });
                break;
              default:
                e.delta;
            }
            return t;
          }
        case `content_block_stop`:
          return t;
      }
    }, Symbol.asyncIterator)]() {
      let e = [],
        t = [],
        n = !1;
      return this.on(`streamEvent`, n => {
        let r = t.shift();
        r ? r.resolve(n) : e.push(n);
      }), this.on(`end`, () => {
        n = !0;
        for (let e of t) e.resolve(void 0);
        t.length = 0;
      }), this.on(`abort`, e => {
        n = !0;
        for (let n of t) n.reject(e);
        t.length = 0;
      }), this.on(`error`, e => {
        n = !0;
        for (let n of t) n.reject(e);
        t.length = 0;
      }), {
        next: async () => e.length ? {
          value: e.shift(),
          done: !1
        } : n ? {
          value: void 0,
          done: !0
        } : new Promise((e, n) => t.push({
          resolve: e,
          reject: n
        })).then(e => e ? {
          value: e,
          done: !1
        } : {
          value: void 0,
          done: !0
        }),
        return: async () => (this.abort(), {
          value: void 0,
          done: !0
        })
      };
    }
    toReadableStream() {
      return new Gx(this[Symbol.asyncIterator].bind(this), this.controller).toReadableStream();
    }
  },
  Lw = class extends K {
    create(e, t) {
      return this._client.post(`/v1/messages/batches`, {
        body: e,
        ...t
      });
    }
    retrieve(e, t) {
      return this._client.get(J`/v1/messages/batches/${e}`, t);
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/v1/messages/batches`, rS, {
        query: e,
        ...t
      });
    }
    delete(e, t) {
      return this._client.delete(J`/v1/messages/batches/${e}`, t);
    }
    cancel(e, t) {
      return this._client.post(J`/v1/messages/batches/${e}/cancel`, t);
    }
    async results(e, t) {
      let n = await this.retrieve(e);
      if (!n.results_url) throw new U(`No batch \`results_url\`; Has it finished processing? ${n.processing_status} - ${n.id}`);
      return this._client.get(n.results_url, {
        ...t,
        headers: q([{
          Accept: `application/binary`
        }, t?.headers]),
        stream: !0,
        __binaryResponse: !0
      })._thenUnwrap((e, t) => WS.fromResponse(t.response, t.controller));
    }
  },
  Rw = class extends K {
    constructor() {
      super(...arguments), this.batches = new Lw(this._client);
    }
    create(e, t) {
      e.model in zw && console.warn(`The model '${e.model}' is deprecated and will reach end-of-life on ${zw[e.model]}\nPlease migrate to a newer model. Visit https://docs.anthropic.com/en/docs/resources/model-deprecations for more information.`), Bw.includes(e.model) && e.thinking && e.thinking.type === `enabled` && console.warn(`Using Claude with ${e.model} and 'thinking.type=enabled' is deprecated. Use 'thinking.type=adaptive' instead which results in better model performance in our testing: https://platform.claude.com/docs/en/build-with-claude/adaptive-thinking`);
      let n = this._client._options.timeout;
      if (!e.stream && n == null) {
        let t = KS[e.model] ?? void 0;
        n = this._client.calculateNonstreamingTimeout(e.max_tokens, t);
      }
      let r = kS(e.tools, e.messages);
      return this._client.post(`/v1/messages`, {
        body: e,
        timeout: n ?? 6e5,
        ...t,
        headers: q([r, t?.headers]),
        stream: e.stream ?? !1
      });
    }
    parse(e, t) {
      return this.create(e, t).then(t => cw(t, e, {
        logger: this._client.logger ?? console
      }));
    }
    stream(e, t) {
      return Iw.createMessage(this, e, t, {
        logger: this._client.logger ?? console
      });
    }
    countTokens(e, t) {
      return this._client.post(`/v1/messages/count_tokens`, {
        body: e,
        ...t
      });
    }
  },
  zw = {
    "claude-1.3": `November 6th, 2024`,
    "claude-1.3-100k": `November 6th, 2024`,
    "claude-instant-1.1": `November 6th, 2024`,
    "claude-instant-1.1-100k": `November 6th, 2024`,
    "claude-instant-1.2": `November 6th, 2024`,
    "claude-3-sonnet-20240229": `July 21st, 2025`,
    "claude-3-opus-20240229": `January 5th, 2026`,
    "claude-2.1": `July 21st, 2025`,
    "claude-2.0": `July 21st, 2025`,
    "claude-3-7-sonnet-latest": `February 19th, 2026`,
    "claude-3-7-sonnet-20250219": `February 19th, 2026`,
    "claude-3-5-haiku-latest": `February 19th, 2026`,
    "claude-3-5-haiku-20241022": `February 19th, 2026`,
    "claude-opus-4-0": `June 15th, 2026`,
    "claude-opus-4-20250514": `June 15th, 2026`,
    "claude-sonnet-4-0": `June 15th, 2026`,
    "claude-sonnet-4-20250514": `June 15th, 2026`
  },
  Bw = [`claude-mythos-preview`, `claude-opus-4-6`];
Rw.Batches = Lw;
var Vw = class extends K {
    retrieve(e, t = {}, n) {
      let {
        betas: r
      } = t ?? {};
      return this._client.get(J`/v1/models/${e}`, {
        ...n,
        headers: q([{
          ...(r?.toString() == null ? void 0 : {
            "anthropic-beta": r?.toString()
          })
        }, n?.headers])
      });
    }
    list(e = {}, t) {
      let {
        betas: n,
        ...r
      } = e ?? {};
      return this._client.getAPIList(`/v1/models`, rS, {
        query: r,
        ...t,
        headers: q([{
          ...(n?.toString() == null ? void 0 : {
            "anthropic-beta": n?.toString()
          })
        }, t?.headers])
      });
    }
  },
  Hw,
  Uw,
  Ww,
  Gw,
  Kw = `\\n\\nHuman:`,
  qw = `\\n\\nAssistant:`,
  Jw = class {
    get credentials() {
      return this._authState.provider;
    }
    constructor({
      baseURL: e = G(`ANTHROPIC_BASE_URL`),
      apiKey: t,
      authToken: n,
      webhookKey: r = G(`ANTHROPIC_WEBHOOK_SIGNING_KEY`) ?? null,
      ...i
    } = {}) {
      if (Hw.add(this), this._requestAuthFlags = new WeakMap(), Ww.set(this, void 0), t === void 0 && (t = i.profile == null ? G(`ANTHROPIC_API_KEY`) ?? null : null), n === void 0 && (n = i.profile == null ? G(`ANTHROPIC_AUTH_TOKEN`) ?? null : null), i.profile != null && (i.credentials != null || i.config != null)) throw TypeError("Pass at most one of `profile`, `credentials`, or `config`.");
      let a = {
        apiKey: t,
        authToken: n,
        webhookKey: r,
        ...i,
        baseURL: e || `https://api.anthropic.com`
      };
      if (!a.dangerouslyAllowBrowser && mb()) throw new U(`It looks like you're running in a browser-like environment.

This is disabled by default, as it risks exposing your secret API credentials to attackers.
If you understand the risks and have appropriate mitigations in place,
you can set the \`dangerouslyAllowBrowser\` option to \`true\`, e.g.,

new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
`);
      this.baseURL = a.baseURL, this._baseURLIsExplicit = i.__baseURLIsExplicit ?? !!e, this.timeout = a.timeout ?? Uw.DEFAULT_TIMEOUT, this.logger = a.logger ?? console;
      let o = `warn`;
      this.logLevel = o, this.logLevel = gx(a.logLevel, `ClientOptions.logLevel`, this) ?? gx(G(`ANTHROPIC_LOG`), `process.env['ANTHROPIC_LOG']`, this) ?? o, this.fetchOptions = a.fetchOptions, this.maxRetries = a.maxRetries ?? 2, this.fetch = a.fetch ?? Sb(), V(this, Ww, Db, `f`);
      let s = G(`ANTHROPIC_CUSTOM_HEADERS`);
      if (s) {
        let e = {};
        for (let t of s.split(`
`)) {
          let n = t.indexOf(`:`);
          n >= 0 && (e[t.substring(0, n).trim()] = t.substring(n + 1).trim());
        }
        a.defaultHeaders = {
          ...e,
          ...a.defaultHeaders
        };
      }
      let c = i.__auth;
      if (delete a.__auth, delete a.__baseURLIsExplicit, this._options = a, this.apiKey = typeof t == `string` ? t : null, this.authToken = n, this.webhookKey = r, c) this._authState = c, !this._baseURLIsExplicit && c.baseURL && (this.baseURL = c.baseURL);else if (this._authState = {
        provider: null,
        tokenCache: null,
        resolution: null,
        error: null,
        extraHeaders: {}
      }, this.apiKey == null && this.authToken == null) {
        let e = a.credentials ?? null;
        if (e) this._authState.provider = e, this._authState.tokenCache = this._makeTokenCache(e);else if (a.config != null) {
          let e = Px(a.config, this._credentialResolverOptions());
          this._authState.provider = e.provider, this._authState.tokenCache = this._makeTokenCache(e.provider), this._authState.extraHeaders = e.extraHeaders, this._applyCredentialBaseURL(e.baseURL);
        } else a.profile == null ? this._authState.resolution = this._resolveDefaultCredentials() : this._authState.resolution = this._resolveDefaultCredentials(a.profile);
      }
    }
    _applyCredentialBaseURL(e) {
      if (!e) return;
      let t = e.replace(/\/+$/, ``);
      this._authState.baseURL = t, this._baseURLIsExplicit || (this.baseURL = t);
    }
    _credentialResolverOptions() {
      return {
        baseURL: this.baseURL,
        fetch: this.fetch,
        userAgent: this.getUserAgent(),
        onCacheWriteError: e => {
          xx(this).debug(`credential cache write failed (best-effort)`, e);
        },
        onSafetyWarning: e => {
          xx(this).warn(e);
        }
      };
    }
    _makeTokenCache(e) {
      return new lx(e, e => {
        xx(this).debug(`advisory token refresh failed; serving cached token`, e);
      });
    }
    withOptions(e) {
      let t = `credentials` in e || `config` in e || `profile` in e,
        n = `apiKey` in e || `authToken` in e || t,
        r = {
          ...this._options,
          ...(this._baseURLIsExplicit ? {
            baseURL: this.baseURL
          } : {}),
          maxRetries: this.maxRetries,
          timeout: this.timeout,
          logger: this.logger,
          logLevel: this.logLevel,
          fetch: this.fetch,
          fetchOptions: this.fetchOptions,
          apiKey: this.apiKey,
          authToken: this.authToken,
          webhookKey: this.webhookKey,
          credentials: this.credentials,
          ...(t ? {
            credentials: void 0,
            config: void 0,
            profile: void 0
          } : {}),
          ...e,
          __auth: n ? void 0 : this._authState,
          __baseURLIsExplicit: `baseURL` in e ? !0 : this._baseURLIsExplicit
        };
      return new this.constructor(r);
    }
    async _resolveDefaultCredentials(e) {
      try {
        let t = await Fx(this._credentialResolverOptions(), e);
        if (t) this._authState.provider = t.provider, this._authState.tokenCache = this._makeTokenCache(t.provider), this._authState.extraHeaders = t.extraHeaders, this._applyCredentialBaseURL(t.baseURL);else if (e != null) throw new U(`Profile "${e}" could not be resolved (no <config_dir>/configs/${e}.json found).`);
      } catch (e) {
        this._authState.error = e;
      } finally {
        this._authState.resolution = null;
      }
    }
    defaultQuery() {
      return this._options.defaultQuery;
    }
    validateHeaders({
      values: e,
      nulls: t
    }) {
      if (!(e.get(`x-api-key`) || e.get(`authorization`))) {
        if (this._authState.error) throw this._authState.error;
        if (!(this._authState.tokenCache || this._authState.resolution) && !(this.apiKey && e.get(`x-api-key`)) && !t.has(`x-api-key`) && !(this.authToken && e.get(`authorization`)) && !t.has(`authorization`)) throw Error(`Could not resolve authentication method. Expected one of apiKey, authToken, credentials, config, or profile to be set. Or for one of the "X-Api-Key" or "Authorization" headers to be explicitly omitted`);
      }
    }
    _authFlags(e) {
      let t = this._requestAuthFlags.get(e);
      return t || (t = {
        usedTokenCache: !1,
        didRefreshFor401: !1
      }, this._requestAuthFlags.set(e, t)), t;
    }
    async authHeaders(e) {
      if (this._authState.resolution && (await this._authState.resolution), !this._authState.error) {
        if (this._authState.tokenCache && this.apiKey == null) {
          let t = await this._authState.tokenCache.getToken();
          return this._authFlags(e).usedTokenCache = !0, q([{
            Authorization: `Bearer ${t}`
          }]);
        }
        return q([await this.apiKeyAuth(e), await this.bearerAuth(e)]);
      }
    }
    async apiKeyAuth(e) {
      if (this.apiKey != null) return q([{
        "X-Api-Key": this.apiKey
      }]);
    }
    async bearerAuth(e) {
      if (this.authToken != null) return q([{
        Authorization: `Bearer ${this.authToken}`
      }]);
    }
    stringifyQuery(e) {
      return Kb(e);
    }
    getUserAgent() {
      return `${this.constructor.name}/JS ${pb}`;
    }
    defaultIdempotencyKey() {
      return `stainless-node-retry-${Hy()}`;
    }
    makeStatusError(e, t, n, r) {
      return Gy.generate(e, t, n, r);
    }
    buildURL(e, t, n) {
      let r = !H(this, Hw, `m`, Gw).call(this) && n || this.baseURL,
        i = ib(e) ? new URL(e) : new URL(r + (r.endsWith(`/`) && e.startsWith(`/`) ? e.slice(1) : e)),
        a = this.defaultQuery(),
        o = Object.fromEntries(i.searchParams);
      return (!cb(a) || !cb(o)) && (t = {
        ...o,
        ...a,
        ...t
      }), typeof t == `object` && t && !Array.isArray(t) && (i.search = this.stringifyQuery(t)), i.toString();
    }
    _calculateNonstreamingTimeout(e) {
      if (3600 * e / 128e3 > 600) throw new U(`Streaming is required for operations that may take longer than 10 minutes. See https://github.com/anthropics/anthropic-sdk-typescript#streaming-responses for more details`);
      return 600 * 1e3;
    }
    async prepareOptions(e) {}
    async prepareRequest(e, {
      url: t,
      options: n
    }) {
      if (this._authState.tokenCache && this.apiKey == null) {
        let t = e.headers instanceof Headers ? e.headers : new Headers(e.headers);
        for (let [e, n] of Object.entries(this._authState.extraHeaders)) t.has(e) || t.set(e, n);
        t.get(`anthropic-beta`)?.split(`,`).map(e => e.trim())?.includes(`oauth-2025-04-20`) || t.append(`anthropic-beta`, Zb), e.headers = t;
      }
    }
    get(e, t) {
      return this.methodRequest(`get`, e, t);
    }
    post(e, t) {
      return this.methodRequest(`post`, e, t);
    }
    patch(e, t) {
      return this.methodRequest(`patch`, e, t);
    }
    put(e, t) {
      return this.methodRequest(`put`, e, t);
    }
    delete(e, t) {
      return this.methodRequest(`delete`, e, t);
    }
    methodRequest(e, t, n) {
      return this.request(Promise.resolve(n).then(n => ({
        method: e,
        path: t,
        ...n
      })));
    }
    request(e, t = null) {
      return new $x(this, this.makeRequest(e, t, void 0));
    }
    async makeRequest(e, t, n) {
      let r = await e,
        i = r.maxRetries ?? this.maxRetries;
      t ?? (t = i, this._requestAuthFlags.delete(r)), await this.prepareOptions(r);
      let {
        req: a,
        url: o,
        timeout: s
      } = await this.buildRequest(r, {
        retryCount: i - t
      });
      await this.prepareRequest(a, {
        url: o,
        options: r
      });
      let c = `log_` + (Math.random() * (1 << 24) | 0).toString(16).padStart(6, `0`),
        l = n === void 0 ? `` : `, retryOf: ${n}`,
        u = Date.now();
      if (xx(this).debug(`[${c}] sending request`, Sx({
        retryOfRequestLogID: n,
        method: r.method,
        url: o,
        options: r,
        headers: a.headers
      })), r.signal?.aborted) throw new Ky();
      let d = new AbortController(),
        f = await this.fetchWithTimeout(o, a, s, d).catch(Wy),
        p = Date.now();
      if (f instanceof globalThis.Error) {
        let e = `retrying, ${t} attempts remaining`;
        if (r.signal?.aborted) throw new Ky();
        let i = Uy(f) || /timed? ?out/i.test(String(f) + (`cause` in f ? String(f.cause) : ``));
        if (t) return xx(this).info(`[${c}] connection ${i ? `timed out` : `failed`} - ${e}`), xx(this).debug(`[${c}] connection ${i ? `timed out` : `failed`} (${e})`, Sx({
          retryOfRequestLogID: n,
          url: o,
          durationMs: p - u,
          message: f.message
        })), this.retryRequest(r, t, n ?? c);
        throw xx(this).info(`[${c}] connection ${i ? `timed out` : `failed`} - error; no more retries left`), xx(this).debug(`[${c}] connection ${i ? `timed out` : `failed`} (error; no more retries left)`, Sx({
          retryOfRequestLogID: n,
          url: o,
          durationMs: p - u,
          message: f.message
        })), i ? new Jy() : new qy({
          cause: f
        });
      }
      let m = `[${c}${l}${[...f.headers.entries()].filter(([e]) => e === `request-id`).map(([e, t]) => `, ` + e + `: ` + JSON.stringify(t)).join(``)}] ${a.method} ${o} ${f.ok ? `succeeded` : `failed`} with status ${f.status} in ${p - u}ms`;
      if (!f.ok) {
        let e = await this.shouldRetry(f, r);
        if (t && e) {
          let e = `retrying, ${t} attempts remaining`;
          return await Eb(f.body), xx(this).info(`${m} - ${e}`), xx(this).debug(`[${c}] response error (${e})`, Sx({
            retryOfRequestLogID: n,
            url: f.url,
            status: f.status,
            headers: f.headers,
            durationMs: p - u
          })), this.retryRequest(r, t, n ?? c, f.headers);
        }
        let i = e ? `error; no more retries left` : `error; not retryable`;
        xx(this).info(`${m} - ${i}`);
        let a = await f.text().catch(e => Wy(e).message),
          o = db(a),
          s = o ? void 0 : a;
        throw xx(this).debug(`[${c}] response error (${i})`, Sx({
          retryOfRequestLogID: n,
          url: f.url,
          status: f.status,
          headers: f.headers,
          message: s,
          durationMs: Date.now() - u
        })), this.makeStatusError(f.status, o, s, f.headers);
      }
      return xx(this).info(m), xx(this).debug(`[${c}] response start`, Sx({
        retryOfRequestLogID: n,
        url: f.url,
        status: f.status,
        headers: f.headers,
        durationMs: p - u
      })), {
        response: f,
        options: r,
        controller: d,
        requestLogID: c,
        retryOfRequestLogID: n,
        startTime: u
      };
    }
    getAPIList(e, t, n) {
      return this.requestAPIList(t, n && `then` in n ? n.then(t => ({
        method: `get`,
        path: e,
        ...t
      })) : {
        method: `get`,
        path: e,
        ...n
      });
    }
    requestAPIList(e, t) {
      let n = this.makeRequest(t, null, void 0);
      return new nS(this, n, e);
    }
    async fetchWithTimeout(e, t, n, r) {
      let {
          signal: i,
          method: a,
          ...o
        } = t || {},
        s = this._makeAbort(r);
      i && i.addEventListener(`abort`, s, {
        once: !0
      });
      let c = setTimeout(s, n),
        l = globalThis.ReadableStream && o.body instanceof globalThis.ReadableStream || typeof o.body == `object` && o.body !== null && Symbol.asyncIterator in o.body,
        u = {
          signal: r.signal,
          ...(l ? {
            duplex: `half`
          } : {}),
          method: `GET`,
          ...o
        };
      a && (u.method = a.toUpperCase());
      try {
        return await this.fetch.call(void 0, e, u);
      } finally {
        clearTimeout(c);
      }
    }
    async shouldRetry(e, t) {
      let n = this._authFlags(t);
      if (e.status === 401 && this._authState.tokenCache && n.usedTokenCache && !n.didRefreshFor401) return n.didRefreshFor401 = !0, this._authState.tokenCache.invalidate(), !0;
      let r = e.headers.get(`x-should-retry`);
      return r === `true` ? !0 : r === `false` ? !1 : e.status === 408 || e.status === 409 || e.status === 429 || e.status >= 500;
    }
    async retryRequest(e, t, n, r) {
      let i,
        a = r?.get(`retry-after-ms`);
      if (a) {
        let e = parseFloat(a);
        Number.isNaN(e) || (i = e);
      }
      let o = r?.get(`retry-after`);
      if (o && !i) {
        let e = parseFloat(o);
        i = Number.isNaN(e) ? Date.parse(o) - Date.now() : e * 1e3;
      }
      if (i === void 0) {
        let n = e.maxRetries ?? this.maxRetries;
        i = this.calculateDefaultRetryTimeoutMillis(t, n);
      }
      return await fb(i), this.makeRequest(e, t - 1, n);
    }
    calculateDefaultRetryTimeoutMillis(e, t) {
      let n = t - e;
      return Math.min(.5 * 2 ** n, 8) * (1 - Math.random() * .25) * 1e3;
    }
    calculateNonstreamingTimeout(e, t) {
      let n = 600 * 1e3;
      if (36e5 * e / 128e3 > n || t != null && e > t) throw new U(`Streaming is required for operations that may take longer than 10 minutes. See https://github.com/anthropics/anthropic-sdk-typescript#long-requests for more details`);
      return n;
    }
    async buildRequest(e, {
      retryCount: t = 0
    } = {}) {
      let n = {
          ...e
        },
        {
          method: r,
          path: i,
          query: a,
          defaultBaseURL: o
        } = n;
      this._authState.resolution && (await this._authState.resolution), !this._baseURLIsExplicit && this._authState.baseURL && this.baseURL !== this._authState.baseURL && (this.baseURL = this._authState.baseURL);
      let s = this.buildURL(i, a, o);
      `timeout` in n && ub(`timeout`, n.timeout), n.timeout = n.timeout ?? this.timeout;
      let {
        bodyHeaders: c,
        body: l
      } = this.buildBody({
        options: n
      });
      return {
        req: {
          method: r,
          headers: await this.buildHeaders({
            options: e,
            method: r,
            bodyHeaders: c,
            retryCount: t
          }),
          ...(n.signal && {
            signal: n.signal
          }),
          ...(globalThis.ReadableStream && l instanceof globalThis.ReadableStream && {
            duplex: `half`
          }),
          ...(l && {
            body: l
          }),
          ...(this.fetchOptions ?? {}),
          ...(n.fetchOptions ?? {})
        },
        url: s,
        timeout: n.timeout
      };
    }
    async buildHeaders({
      options: e,
      method: t,
      bodyHeaders: n,
      retryCount: r
    }) {
      let i = {};
      this.idempotencyHeader && t !== `get` && (e.idempotencyKey ||= this.defaultIdempotencyKey(), i[this.idempotencyHeader] = e.idempotencyKey);
      let a = q([i, {
        Accept: `application/json`,
        "User-Agent": this.getUserAgent(),
        "X-Stainless-Retry-Count": String(r),
        ...(e.timeout ? {
          "X-Stainless-Timeout": String(Math.trunc(e.timeout / 1e3))
        } : {}),
        ...xb(),
        ...(this._options.dangerouslyAllowBrowser ? {
          "anthropic-dangerous-direct-browser-access": `true`
        } : void 0),
        "anthropic-version": `2023-06-01`
      }, await this.authHeaders(e), this._options.defaultHeaders, n, e.headers]);
      return this.validateHeaders(a), a.values;
    }
    _makeAbort(e) {
      return () => e.abort();
    }
    buildBody({
      options: {
        body: e,
        headers: t
      }
    }) {
      if (!e) return {
        bodyHeaders: void 0,
        body: void 0
      };
      let n = q([t]);
      return ArrayBuffer.isView(e) || e instanceof ArrayBuffer || e instanceof DataView || typeof e == `string` && n.values.has(`content-type`) || globalThis.Blob && e instanceof globalThis.Blob || e instanceof FormData || e instanceof URLSearchParams || globalThis.ReadableStream && e instanceof globalThis.ReadableStream ? {
        bodyHeaders: void 0,
        body: e
      } : typeof e == `object` && (Symbol.asyncIterator in e || Symbol.iterator in e && `next` in e && typeof e.next == `function`) ? {
        bodyHeaders: void 0,
        body: wb(e)
      } : typeof e == `object` && n.values.get(`content-type`) === `application/x-www-form-urlencoded` ? {
        bodyHeaders: {
          "content-type": `application/x-www-form-urlencoded`
        },
        body: this.stringifyQuery(e)
      } : H(this, Ww, `f`).call(this, {
        body: e,
        headers: n
      });
    }
  };
Uw = Jw, Ww = new WeakMap(), Hw = new WeakSet(), Gw = function () {
  return this.baseURL !== `https://api.anthropic.com`;
}, Jw.Anthropic = Uw, Jw.HUMAN_PROMPT = Kw, Jw.AI_PROMPT = qw, Jw.DEFAULT_TIMEOUT = 6e5, Jw.AnthropicError = U, Jw.APIError = Gy, Jw.APIConnectionError = qy, Jw.APIConnectionTimeoutError = Jy, Jw.APIUserAbortError = Ky, Jw.NotFoundError = Qy, Jw.ConflictError = $y, Jw.RateLimitError = tb, Jw.BadRequestError = Yy, Jw.AuthenticationError = Xy, Jw.InternalServerError = nb, Jw.PermissionDeniedError = Zy, Jw.UnprocessableEntityError = eb, Jw.toFile = vS;
var Yw = class extends Jw {
  constructor() {
    super(...arguments), this.completions = new aw(this), this.messages = new Rw(this), this.models = new Vw(this), this.beta = new iw(this);
  }
};
Yw.Completions = aw, Yw.Messages = Rw, Yw.Models = Vw, Yw.Beta = iw;
export { U as AnthropicError, Gy as APIError, qy as APIConnectionError, Jy as APIConnectionTimeoutError, Yw as Anthropic };
