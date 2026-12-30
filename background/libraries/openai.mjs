// OpenAI JavaScript SDK from the existing extension. No extension code or network initialization.
function P(e, t, n, r, i) {
  if (r === `m`) throw TypeError(`Private method is not writable`);
  if (r === `a` && !i) throw TypeError(`Private accessor was defined without a setter`);
  if (typeof t == `function` ? e !== t || !i : !t.has(e)) throw TypeError(`Cannot write private member to an object whose class did not declare it`);
  return r === `a` ? i.call(e, n) : i ? i.value = n : t.set(e, n), n;
}
function F(e, t, n, r) {
  if (n === `a` && !r) throw TypeError(`Private accessor was defined without a getter`);
  if (typeof t == `function` ? e !== t || !r : !t.has(e)) throw TypeError(`Cannot read private member from an object whose class did not declare it`);
  return n === `m` ? r : n === `a` ? r.call(e) : r ? r.value : t.get(e);
}
var If = function () {
  let {
    crypto: e
  } = globalThis;
  if (e?.randomUUID) return If = e.randomUUID.bind(e), e.randomUUID();
  let t = new Uint8Array(1),
    n = e ? () => e.getRandomValues(t)[0] : () => Math.random() * 255 & 255;
  return `10000000-1000-4000-8000-100000000000`.replace(/[018]/g, e => (e ^ n() & 15 >> e / 4).toString(16));
};
function Lf(e) {
  return typeof e == `object` && !!e && (`name` in e && e.name === `AbortError` || `message` in e && String(e.message).includes(`FetchRequestCanceledException`));
}
var Rf = e => {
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
  I = class extends Error {},
  zf = class e extends I {
    constructor(t, n, r, i) {
      super(`${e.makeMessage(t, n, r)}`), this.status = t, this.headers = i, this.requestID = i?.get(`x-request-id`), this.error = n;
      let a = n;
      this.code = a?.code, this.param = a?.param, this.type = a?.type;
    }
    static makeMessage(e, t, n) {
      let r = t?.message ? typeof t.message == `string` ? t.message : JSON.stringify(t.message) : t ? JSON.stringify(t) : n;
      return e && r ? `${e} ${r}` : e ? `${e} status code (no body)` : r || `(no status code or body)`;
    }
    static generate(t, n, r, i) {
      if (!t || !i) return new Vf({
        message: r,
        cause: Rf(n)
      });
      let a = n?.error;
      return t === 400 ? new Uf(t, a, r, i) : t === 401 ? new Wf(t, a, r, i) : t === 403 ? new Gf(t, a, r, i) : t === 404 ? new Kf(t, a, r, i) : t === 409 ? new qf(t, a, r, i) : t === 422 ? new Jf(t, a, r, i) : t === 429 ? new Yf(t, a, r, i) : t >= 500 ? new Xf(t, a, r, i) : new e(t, a, r, i);
    }
  },
  Bf = class extends zf {
    constructor({
      message: e
    } = {}) {
      super(void 0, void 0, e || `Request was aborted.`, void 0);
    }
  },
  Vf = class extends zf {
    constructor({
      message: e,
      cause: t
    }) {
      super(void 0, void 0, e || `Connection error.`, void 0), t && (this.cause = t);
    }
  },
  Hf = class extends Vf {
    constructor({
      message: e
    } = {}) {
      super({
        message: e ?? `Request timed out.`
      });
    }
  },
  Uf = class extends zf {},
  Wf = class extends zf {},
  Gf = class extends zf {},
  Kf = class extends zf {},
  qf = class extends zf {},
  Jf = class extends zf {},
  Yf = class extends zf {},
  Xf = class extends zf {},
  Zf = class extends I {
    constructor() {
      super(`Could not parse response content as the length limit was reached`);
    }
  },
  Qf = class extends I {
    constructor() {
      super(`Could not parse response content as the request was rejected by the content filter`);
    }
  },
  $f = class extends Error {
    constructor(e) {
      super(e);
    }
  },
  ep = class extends zf {
    constructor(e, t, n) {
      let r = `OAuth2 authentication error`,
        i;
      if (t && typeof t == `object`) {
        let e = t;
        i = e.error;
        let n = e.error_description;
        n && typeof n == `string` ? r = n : i && (r = i);
      }
      super(e, t, r, n), this.error_code = i;
    }
  },
  tp = class extends I {
    constructor(e, t, n) {
      super(e), this.provider = t, this.cause = n;
    }
  },
  np = /^[a-z][a-z0-9+.-]*:/i,
  rp = e => np.test(e),
  ip = e => (ip = Array.isArray, ip(e)),
  ap = ip;
function op(e) {
  return typeof e == `object` ? e ?? {} : {};
}
function sp(e) {
  if (!e) return !0;
  for (let t in e) return !1;
  return !0;
}
function cp(e, t) {
  return Object.prototype.hasOwnProperty.call(e, t);
}
function lp(e) {
  return typeof e == `object` && !!e && !Array.isArray(e);
}
var up = (e, t) => {
    if (typeof t != `number` || !Number.isInteger(t)) throw new I(`${e} must be an integer`);
    if (t < 0) throw new I(`${e} must be a positive integer`);
    return t;
  },
  dp = e => {
    try {
      return JSON.parse(e);
    } catch {
      return;
    }
  },
  fp = e => new Promise(t => setTimeout(t, e)),
  pp = `6.41.0`,
  mp = () => typeof window < `u` && window.document !== void 0 && typeof navigator < `u`;
function hp() {
  return typeof Deno < `u` && Deno.build != null ? `deno` : typeof EdgeRuntime < `u` ? `edge` : Object.prototype.toString.call(globalThis.process === void 0 ? 0 : globalThis.process) === `[object process]` ? `node` : `unknown`;
}
var gp = () => {
  let e = hp();
  if (e === `deno`) return {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pp,
    "X-Stainless-OS": yp(Deno.build.os),
    "X-Stainless-Arch": vp(Deno.build.arch),
    "X-Stainless-Runtime": `deno`,
    "X-Stainless-Runtime-Version": typeof Deno.version == `string` ? Deno.version : Deno.version?.deno ?? `unknown`
  };
  if (typeof EdgeRuntime < `u`) return {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pp,
    "X-Stainless-OS": `Unknown`,
    "X-Stainless-Arch": `other:${EdgeRuntime}`,
    "X-Stainless-Runtime": `edge`,
    "X-Stainless-Runtime-Version": globalThis.process.version
  };
  if (e === `node`) return {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pp,
    "X-Stainless-OS": yp(globalThis.process.platform ?? `unknown`),
    "X-Stainless-Arch": vp(globalThis.process.arch ?? `unknown`),
    "X-Stainless-Runtime": `node`,
    "X-Stainless-Runtime-Version": globalThis.process.version ?? `unknown`
  };
  let t = _p();
  return t ? {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pp,
    "X-Stainless-OS": `Unknown`,
    "X-Stainless-Arch": `unknown`,
    "X-Stainless-Runtime": `browser:${t.browser}`,
    "X-Stainless-Runtime-Version": t.version
  } : {
    "X-Stainless-Lang": `js`,
    "X-Stainless-Package-Version": pp,
    "X-Stainless-OS": `Unknown`,
    "X-Stainless-Arch": `unknown`,
    "X-Stainless-Runtime": `unknown`,
    "X-Stainless-Runtime-Version": `unknown`
  };
};
function _p() {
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
var vp = e => e === `x32` ? `x32` : e === `x86_64` || e === `x64` ? `x64` : e === `arm` ? `arm` : e === `aarch64` || e === `arm64` ? `arm64` : e ? `other:${e}` : `unknown`,
  yp = e => (e = e.toLowerCase(), e.includes(`ios`) ? `iOS` : e === `android` ? `Android` : e === `darwin` ? `MacOS` : e === `win32` ? `Windows` : e === `freebsd` ? `FreeBSD` : e === `openbsd` ? `OpenBSD` : e === `linux` ? `Linux` : e ? `Other:${e}` : `Unknown`),
  bp,
  xp = () => bp ??= gp();
function Sp() {
  if (typeof fetch < `u`) return fetch;
  throw Error("`fetch` is not defined as a global; Either pass `fetch` to the client, `new OpenAI({ fetch })` or polyfill the global, `globalThis.fetch = fetch`");
}
function Cp(...e) {
  let t = globalThis.ReadableStream;
  if (t === void 0) throw Error("`ReadableStream` is not defined as a global; You will need to polyfill it, `globalThis.ReadableStream = ReadableStream`");
  return new t(...e);
}
function wp(e) {
  let t = Symbol.asyncIterator in e ? e[Symbol.asyncIterator]() : e[Symbol.iterator]();
  return Cp({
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
function Tp(e) {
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
async function Ep(e) {
  if (typeof e != `object` || !e) return;
  if (e[Symbol.asyncIterator]) {
    await e[Symbol.asyncIterator]().return?.();
    return;
  }
  let t = e.getReader(),
    n = t.cancel();
  t.releaseLock(), await n;
}
var Dp = ({
    headers: e,
    body: t
  }) => ({
    bodyHeaders: {
      "content-type": `application/json`
    },
    body: JSON.stringify(t)
  }),
  Op = `RFC3986`,
  kp = e => String(e),
  Ap = {
    RFC1738: e => String(e).replace(/%20/g, `+`),
    RFC3986: kp
  },
  jp = (e, t) => (jp = Object.hasOwn ?? Function.prototype.call.bind(Object.prototype.hasOwnProperty), jp(e, t)),
  Mp = (() => {
    let e = [];
    for (let t = 0; t < 256; ++t) e.push(`%` + ((t < 16 ? `0` : ``) + t.toString(16)).toUpperCase());
    return e;
  })(),
  Np = 1024,
  Pp = (e, t, n, r, i) => {
    if (e.length === 0) return e;
    let a = e;
    if (typeof e == `symbol` ? a = Symbol.prototype.toString.call(e) : typeof e != `string` && (a = String(e)), n === `iso-8859-1`) return escape(a).replace(/%u[0-9a-f]{4}/gi, function (e) {
      return `%26%23` + parseInt(e.slice(2), 16) + `%3B`;
    });
    let o = ``;
    for (let e = 0; e < a.length; e += Np) {
      let t = a.length >= Np ? a.slice(e, e + Np) : a,
        n = [];
      for (let e = 0; e < t.length; ++e) {
        let r = t.charCodeAt(e);
        if (r === 45 || r === 46 || r === 95 || r === 126 || r >= 48 && r <= 57 || r >= 65 && r <= 90 || r >= 97 && r <= 122 || i === `RFC1738` && (r === 40 || r === 41)) {
          n[n.length] = t.charAt(e);
          continue;
        }
        if (r < 128) {
          n[n.length] = Mp[r];
          continue;
        }
        if (r < 2048) {
          n[n.length] = Mp[192 | r >> 6] + Mp[128 | r & 63];
          continue;
        }
        if (r < 55296 || r >= 57344) {
          n[n.length] = Mp[224 | r >> 12] + Mp[128 | r >> 6 & 63] + Mp[128 | r & 63];
          continue;
        }
        e += 1, r = 65536 + ((r & 1023) << 10 | t.charCodeAt(e) & 1023), n[n.length] = Mp[240 | r >> 18] + Mp[128 | r >> 12 & 63] + Mp[128 | r >> 6 & 63] + Mp[128 | r & 63];
      }
      o += n.join(``);
    }
    return o;
  };
function Fp(e) {
  return !e || typeof e != `object` ? !1 : !!(e.constructor && e.constructor.isBuffer && e.constructor.isBuffer(e));
}
function Ip(e, t) {
  if (ip(e)) {
    let n = [];
    for (let r = 0; r < e.length; r += 1) n.push(t(e[r]));
    return n;
  }
  return t(e);
}
var Lp = {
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
  Rp = function (e, t) {
    Array.prototype.push.apply(e, ip(t) ? t : [t]);
  },
  zp,
  Bp = {
    addQueryPrefix: !1,
    allowDots: !1,
    allowEmptyArrays: !1,
    arrayFormat: `indices`,
    charset: `utf-8`,
    charsetSentinel: !1,
    delimiter: `&`,
    encode: !0,
    encodeDotInKeys: !1,
    encoder: Pp,
    encodeValuesOnly: !1,
    format: Op,
    formatter: kp,
    indices: !1,
    serializeDate(e) {
      return (zp ??= Function.prototype.call.bind(Date.prototype.toISOString))(e);
    },
    skipNulls: !1,
    strictNullHandling: !1
  };
function Vp(e) {
  return typeof e == `string` || typeof e == `number` || typeof e == `boolean` || typeof e == `symbol` || typeof e == `bigint`;
}
var Hp = {};
function Up(e, t, n, r, i, a, o, s, c, l, u, d, f, p, m, h, g, _) {
  let v = e,
    y = _,
    b = 0,
    x = !1;
  for (; (y = y.get(Hp)) !== void 0 && !x;) {
    let t = y.get(e);
    if (b += 1, t !== void 0) {
      if (t === b) throw RangeError(`Cyclic object value`);
      x = !0;
    }
    y.get(Hp) === void 0 && (b = 0);
  }
  if (typeof l == `function` ? v = l(t, v) : v instanceof Date ? v = f?.(v) : n === `comma` && ip(v) && (v = Ip(v, function (e) {
    return e instanceof Date ? f?.(e) : e;
  })), v === null) {
    if (a) return c && !h ? c(t, Bp.encoder, g, `key`, p) : t;
    v = ``;
  }
  if (Vp(v) || Fp(v)) {
    if (c) {
      let e = h ? t : c(t, Bp.encoder, g, `key`, p);
      return [m?.(e) + `=` + m?.(c(v, Bp.encoder, g, `value`, p))];
    }
    return [m?.(t) + `=` + m?.(String(v))];
  }
  let S = [];
  if (v === void 0) return S;
  let C;
  if (n === `comma` && ip(v)) h && c && (v = Ip(v, c)), C = [{
    value: v.length > 0 ? v.join(`,`) || null : void 0
  }];else if (ip(l)) C = l;else {
    let e = Object.keys(v);
    C = u ? e.sort(u) : e;
  }
  let ee = s ? String(t).replace(/\./g, `%2E`) : String(t),
    w = r && ip(v) && v.length === 1 ? ee + `[]` : ee;
  if (i && ip(v) && v.length === 0) return w + `[]`;
  for (let t = 0; t < C.length; ++t) {
    let y = C[t],
      x = typeof y == `object` && y.value !== void 0 ? y.value : v[y];
    if (o && x === null) continue;
    let ee = d && s ? y.replace(/\./g, `%2E`) : y,
      te = ip(v) ? typeof n == `function` ? n(w, ee) : w : w + (d ? `.` + ee : `[` + ee + `]`);
    _.set(e, b);
    let ne = new WeakMap();
    ne.set(Hp, _), Rp(S, Up(x, te, n, r, i, a, o, s, n === `comma` && h && ip(v) ? null : c, l, u, d, f, p, m, h, g, ne));
  }
  return S;
}
function Wp(e = Bp) {
  if (e.allowEmptyArrays !== void 0 && typeof e.allowEmptyArrays != `boolean`) throw TypeError("`allowEmptyArrays` option can only be `true` or `false`, when provided");
  if (e.encodeDotInKeys !== void 0 && typeof e.encodeDotInKeys != `boolean`) throw TypeError("`encodeDotInKeys` option can only be `true` or `false`, when provided");
  if (e.encoder !== null && e.encoder !== void 0 && typeof e.encoder != `function`) throw TypeError(`Encoder has to be a function.`);
  let t = e.charset || Bp.charset;
  if (e.charset !== void 0 && e.charset !== `utf-8` && e.charset !== `iso-8859-1`) throw TypeError(`The charset option must be either utf-8, iso-8859-1, or undefined`);
  let n = Op;
  if (e.format !== void 0) {
    if (!jp(Ap, e.format)) throw TypeError(`Unknown format option provided.`);
    n = e.format;
  }
  let r = Ap[n],
    i = Bp.filter;
  (typeof e.filter == `function` || ip(e.filter)) && (i = e.filter);
  let a;
  if (a = e.arrayFormat && e.arrayFormat in Lp ? e.arrayFormat : `indices` in e ? e.indices ? `indices` : `repeat` : Bp.arrayFormat, `commaRoundTrip` in e && typeof e.commaRoundTrip != `boolean`) throw TypeError("`commaRoundTrip` must be a boolean, or absent");
  let o = e.allowDots === void 0 ? e.encodeDotInKeys ? !0 : Bp.allowDots : !!e.allowDots;
  return {
    addQueryPrefix: typeof e.addQueryPrefix == `boolean` ? e.addQueryPrefix : Bp.addQueryPrefix,
    allowDots: o,
    allowEmptyArrays: typeof e.allowEmptyArrays == `boolean` ? !!e.allowEmptyArrays : Bp.allowEmptyArrays,
    arrayFormat: a,
    charset: t,
    charsetSentinel: typeof e.charsetSentinel == `boolean` ? e.charsetSentinel : Bp.charsetSentinel,
    commaRoundTrip: !!e.commaRoundTrip,
    delimiter: e.delimiter === void 0 ? Bp.delimiter : e.delimiter,
    encode: typeof e.encode == `boolean` ? e.encode : Bp.encode,
    encodeDotInKeys: typeof e.encodeDotInKeys == `boolean` ? e.encodeDotInKeys : Bp.encodeDotInKeys,
    encoder: typeof e.encoder == `function` ? e.encoder : Bp.encoder,
    encodeValuesOnly: typeof e.encodeValuesOnly == `boolean` ? e.encodeValuesOnly : Bp.encodeValuesOnly,
    filter: i,
    format: n,
    formatter: r,
    serializeDate: typeof e.serializeDate == `function` ? e.serializeDate : Bp.serializeDate,
    skipNulls: typeof e.skipNulls == `boolean` ? e.skipNulls : Bp.skipNulls,
    sort: typeof e.sort == `function` ? e.sort : null,
    strictNullHandling: typeof e.strictNullHandling == `boolean` ? e.strictNullHandling : Bp.strictNullHandling
  };
}
function Gp(e, t = {}) {
  let n = e,
    r = Wp(t),
    i,
    a;
  typeof r.filter == `function` ? (a = r.filter, n = a(``, n)) : ip(r.filter) && (a = r.filter, i = a);
  let o = [];
  if (typeof n != `object` || !n) return ``;
  let s = Lp[r.arrayFormat],
    c = s === `comma` && r.commaRoundTrip;
  i ||= Object.keys(n), r.sort && i.sort(r.sort);
  let l = new WeakMap();
  for (let e = 0; e < i.length; ++e) {
    let t = i[e];
    r.skipNulls && n[t] === null || Rp(o, Up(n[t], t, s, c, r.allowEmptyArrays, r.strictNullHandling, r.skipNulls, r.encodeDotInKeys, r.encode ? r.encoder : null, r.filter, r.sort, r.allowDots, r.serializeDate, r.format, r.formatter, r.encodeValuesOnly, r.charset, l));
  }
  let u = o.join(r.delimiter),
    d = r.addQueryPrefix === !0 ? `?` : ``;
  return r.charsetSentinel && (r.charset === `iso-8859-1` ? d += `utf8=%26%2310003%3B&` : d += `utf8=%E2%9C%93&`), u.length > 0 ? d + u : ``;
}
function Kp(e) {
  return Gp(e, {
    arrayFormat: `brackets`
  });
}
function qp(e) {
  let t = 0;
  for (let n of e) t += n.length;
  let n = new Uint8Array(t),
    r = 0;
  for (let t of e) n.set(t, r), r += t.length;
  return n;
}
var Jp;
function Yp(e) {
  let t;
  return (Jp ??= (t = new globalThis.TextEncoder(), t.encode.bind(t)))(e);
}
var Xp;
function Zp(e) {
  let t;
  return (Xp ??= (t = new globalThis.TextDecoder(), t.decode.bind(t)))(e);
}
var Qp,
  $p,
  em = class {
    constructor() {
      Qp.set(this, void 0), $p.set(this, void 0), P(this, Qp, new Uint8Array(), `f`), P(this, $p, null, `f`);
    }
    decode(e) {
      if (e == null) return [];
      let t = e instanceof ArrayBuffer ? new Uint8Array(e) : typeof e == `string` ? Yp(e) : e;
      P(this, Qp, qp([F(this, Qp, `f`), t]), `f`);
      let n = [],
        r;
      for (; (r = tm(F(this, Qp, `f`), F(this, $p, `f`))) != null;) {
        if (r.carriage && F(this, $p, `f`) == null) {
          P(this, $p, r.index, `f`);
          continue;
        }
        if (F(this, $p, `f`) != null && (r.index !== F(this, $p, `f`) + 1 || r.carriage)) {
          n.push(Zp(F(this, Qp, `f`).subarray(0, F(this, $p, `f`) - 1))), P(this, Qp, F(this, Qp, `f`).subarray(F(this, $p, `f`)), `f`), P(this, $p, null, `f`);
          continue;
        }
        let e = F(this, $p, `f`) === null ? r.preceding : r.preceding - 1,
          t = Zp(F(this, Qp, `f`).subarray(0, e));
        n.push(t), P(this, Qp, F(this, Qp, `f`).subarray(r.index), `f`), P(this, $p, null, `f`);
      }
      return n;
    }
    flush() {
      return F(this, Qp, `f`).length ? this.decode(`
`) : [];
    }
  };
Qp = new WeakMap(), $p = new WeakMap(), em.NEWLINE_CHARS = new Set([`
`, `\r`]), em.NEWLINE_REGEXP = /\r\n|[\n\r]/g;
function tm(e, t) {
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
function nm(e) {
  for (let t = 0; t < e.length - 1; t++) {
    if (e[t] === 10 && e[t + 1] === 10 || e[t] === 13 && e[t + 1] === 13) return t + 2;
    if (e[t] === 13 && e[t + 1] === 10 && t + 3 < e.length && e[t + 2] === 13 && e[t + 3] === 10) return t + 4;
  }
  return -1;
}
var rm = {
    off: 0,
    error: 200,
    warn: 300,
    info: 400,
    debug: 500
  },
  im = (e, t, n) => {
    if (e) {
      if (cp(rm, e)) return e;
      lm(n).warn(`${t} was set to ${JSON.stringify(e)}, expected one of ${JSON.stringify(Object.keys(rm))}`);
    }
  };
function am() {}
function om(e, t, n) {
  return !t || rm[e] > rm[n] ? am : t[e].bind(t);
}
var sm = {
    error: am,
    warn: am,
    info: am,
    debug: am
  },
  cm = new WeakMap();
function lm(e) {
  let t = e.logger,
    n = e.logLevel ?? `off`;
  if (!t) return sm;
  let r = cm.get(t);
  if (r && r[0] === n) return r[1];
  let i = {
    error: om(`error`, t, n),
    warn: om(`warn`, t, n),
    info: om(`info`, t, n),
    debug: om(`debug`, t, n)
  };
  return cm.set(t, [n, i]), i;
}
var um = e => (e.options && (e.options = {
    ...e.options
  }, delete e.options.headers), e.headers &&= Object.fromEntries((e.headers instanceof Headers ? [...e.headers] : Object.entries(e.headers)).map(([e, t]) => [e, e.toLowerCase() === `authorization` || e.toLowerCase() === `api-key` || e.toLowerCase() === `x-api-key` || e.toLowerCase() === `cookie` || e.toLowerCase() === `set-cookie` ? `***` : t])), `retryOfRequestLogID` in e && (e.retryOfRequestLogID && (e.retryOf = e.retryOfRequestLogID), delete e.retryOfRequestLogID), e),
  dm,
  fm = class e {
    constructor(e, t, n) {
      this.iterator = e, dm.set(this, void 0), this.controller = t, P(this, dm, n, `f`);
    }
    static fromSSEResponse(t, n, r, i) {
      let a = !1,
        o = r ? lm(r) : console;
      async function* s() {
        if (a) throw new I("Cannot iterate over a consumed stream, use `.tee()` to split the stream.");
        a = !0;
        let e = !1;
        try {
          for await (let r of pm(t, n)) if (!e) {
            if (r.data.startsWith(`[DONE]`)) {
              e = !0;
              continue;
            }
            if (r.event === null || !r.event.startsWith(`thread.`)) {
              let e;
              try {
                e = JSON.parse(r.data);
              } catch (e) {
                throw o.error(`Could not parse message into JSON:`, r.data), o.error(`From chunk:`, r.raw), e;
              }
              if (e && e.error) throw new zf(void 0, e.error, void 0, t.headers);
              yield i ? {
                event: r.event,
                data: e
              } : e;
            } else {
              let e;
              try {
                e = JSON.parse(r.data);
              } catch (e) {
                throw console.error(`Could not parse message into JSON:`, r.data), console.error(`From chunk:`, r.raw), e;
              }
              if (r.event == `error`) throw new zf(void 0, e.error, e.message, void 0);
              yield {
                event: r.event,
                data: e
              };
            }
          }
          e = !0;
        } catch (e) {
          if (Lf(e)) return;
          throw e;
        } finally {
          e || n.abort();
        }
      }
      return new e(s, n, r);
    }
    static fromReadableStream(t, n, r) {
      let i = !1;
      async function* a() {
        let e = new em(),
          n = Tp(t);
        for await (let t of n) for (let n of e.decode(t)) yield n;
        for (let t of e.flush()) yield t;
      }
      async function* o() {
        if (i) throw new I("Cannot iterate over a consumed stream, use `.tee()` to split the stream.");
        i = !0;
        let e = !1;
        try {
          for await (let t of a()) e || t && (yield JSON.parse(t));
          e = !0;
        } catch (e) {
          if (Lf(e)) return;
          throw e;
        } finally {
          e || n.abort();
        }
      }
      return new e(o, n, r);
    }
    [(dm = new WeakMap(), Symbol.asyncIterator)]() {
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
      return [new e(() => i(t), this.controller, F(this, dm, `f`)), new e(() => i(n), this.controller, F(this, dm, `f`))];
    }
    toReadableStream() {
      let e = this,
        t;
      return Cp({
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
            let i = Yp(JSON.stringify(n) + `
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
async function* pm(e, t) {
  if (!e.body) throw t.abort(), globalThis.navigator !== void 0 && globalThis.navigator.product === `ReactNative` ? new I(`The default react-native fetch implementation does not support streaming. Please use expo/fetch: https://docs.expo.dev/versions/latest/sdk/expo/#expofetch-api`) : new I(`Attempted to iterate over a response with no body`);
  let n = new hm(),
    r = new em(),
    i = Tp(e.body);
  for await (let e of mm(i)) for (let t of r.decode(e)) {
    let e = n.decode(t);
    e && (yield e);
  }
  for (let e of r.flush()) {
    let t = n.decode(e);
    t && (yield t);
  }
}
async function* mm(e) {
  let t = new Uint8Array();
  for await (let n of e) {
    if (n == null) continue;
    let e = n instanceof ArrayBuffer ? new Uint8Array(n) : typeof n == `string` ? Yp(n) : n,
      r = new Uint8Array(t.length + e.length);
    r.set(t), r.set(e, t.length), t = r;
    let i;
    for (; (i = nm(t)) !== -1;) yield t.slice(0, i), t = t.slice(i);
  }
  t.length > 0 && (yield t);
}
var hm = class {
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
    let [t, n, r] = gm(e, `:`);
    return r.startsWith(` `) && (r = r.substring(1)), t === `event` ? this.event = r : t === `data` && this.data.push(r), null;
  }
};
function gm(e, t) {
  let n = e.indexOf(t);
  return n === -1 ? [e, ``, ``] : [e.substring(0, n), t, e.substring(n + t.length)];
}
async function _m(e, t) {
  let {
      response: n,
      requestLogID: r,
      retryOfRequestLogID: i,
      startTime: a
    } = t,
    o = await (async () => {
      if (t.options.stream) return lm(e).debug(`response`, n.status, n.url, n.headers, n.body), t.options.__streamClass ? t.options.__streamClass.fromSSEResponse(n, t.controller, e, t.options.__synthesizeEventData) : fm.fromSSEResponse(n, t.controller, e, t.options.__synthesizeEventData);
      if (n.status === 204) return null;
      if (t.options.__binaryResponse) return n;
      let r = n.headers.get(`content-type`)?.split(`;`)[0]?.trim();
      return r?.includes(`application/json`) || r?.endsWith(`+json`) ? n.headers.get(`content-length`) === `0` ? void 0 : vm(await n.json(), n) : await n.text();
    })();
  return lm(e).debug(`[${r}] response parsed`, um({
    retryOfRequestLogID: i,
    url: n.url,
    status: n.status,
    body: o,
    durationMs: Date.now() - a
  })), o;
}
function vm(e, t) {
  return !e || typeof e != `object` || Array.isArray(e) ? e : Object.defineProperty(e, `_request_id`, {
    value: t.headers.get(`x-request-id`),
    enumerable: !1
  });
}
var ym,
  bm = class e extends Promise {
    constructor(e, t, n = _m) {
      super(e => {
        e(null);
      }), this.responsePromise = t, this.parseResponse = n, ym.set(this, void 0), P(this, ym, e, `f`);
    }
    _thenUnwrap(t) {
      return new e(F(this, ym, `f`), this.responsePromise, async (e, n) => vm(t(await this.parseResponse(e, n), n), n.response));
    }
    asResponse() {
      return this.responsePromise.then(e => e.response);
    }
    async withResponse() {
      let [e, t] = await Promise.all([this.parse(), this.asResponse()]);
      return {
        data: e,
        response: t,
        request_id: t.headers.get(`x-request-id`)
      };
    }
    parse() {
      return this.parsedPromise ||= this.responsePromise.then(e => this.parseResponse(F(this, ym, `f`), e)), this.parsedPromise;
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
ym = new WeakMap();
var xm,
  Sm = class {
    constructor(e, t, n, r) {
      xm.set(this, void 0), P(this, xm, e, `f`), this.options = r, this.response = t, this.body = n;
    }
    hasNextPage() {
      return this.getPaginatedItems().length ? this.nextPageRequestOptions() != null : !1;
    }
    async getNextPage() {
      let e = this.nextPageRequestOptions();
      if (!e) throw new I("No next page expected; please check `.hasNextPage()` before calling `.getNextPage()`.");
      return await F(this, xm, `f`).requestAPIList(this.constructor, e);
    }
    async *iterPages() {
      let e = this;
      for (yield e; e.hasNextPage();) e = await e.getNextPage(), yield e;
    }
    async *[(xm = new WeakMap(), Symbol.asyncIterator)]() {
      for await (let e of this.iterPages()) for (let t of e.getPaginatedItems()) yield t;
    }
  },
  Cm = class extends bm {
    constructor(e, t, n) {
      super(e, t, async (e, t) => new n(e, t.response, await _m(e, t), t.options));
    }
    async *[Symbol.asyncIterator]() {
      let e = await this;
      for await (let t of e) yield t;
    }
  },
  wm = class extends Sm {
    constructor(e, t, n, r) {
      super(e, t, n, r), this.data = n.data || [], this.object = n.object;
    }
    getPaginatedItems() {
      return this.data ?? [];
    }
    nextPageRequestOptions() {
      return null;
    }
  },
  Tm = class extends Sm {
    constructor(e, t, n, r) {
      super(e, t, n, r), this.data = n.data || [], this.has_more = n.has_more || !1;
    }
    getPaginatedItems() {
      return this.data ?? [];
    }
    hasNextPage() {
      return this.has_more === !1 ? !1 : super.hasNextPage();
    }
    nextPageRequestOptions() {
      let e = this.getPaginatedItems(),
        t = e[e.length - 1]?.id;
      return t ? {
        ...this.options,
        query: {
          ...op(this.options.query),
          after: t
        }
      } : null;
    }
  },
  Em = class extends Sm {
    constructor(e, t, n, r) {
      super(e, t, n, r), this.data = n.data || [], this.has_more = n.has_more || !1, this.last_id = n.last_id || ``;
    }
    getPaginatedItems() {
      return this.data ?? [];
    }
    hasNextPage() {
      return this.has_more === !1 ? !1 : super.hasNextPage();
    }
    nextPageRequestOptions() {
      let e = this.last_id;
      return e ? {
        ...this.options,
        query: {
          ...op(this.options.query),
          after: e
        }
      } : null;
    }
  },
  Dm = class extends Sm {
    constructor(e, t, n, r) {
      super(e, t, n, r), this.data = n.data || [], this.has_more = n.has_more || !1, this.next = n.next || null;
    }
    getPaginatedItems() {
      return this.data ?? [];
    }
    hasNextPage() {
      return this.has_more === !1 ? !1 : super.hasNextPage();
    }
    nextPageRequestOptions() {
      let e = this.next;
      return e ? {
        ...this.options,
        query: {
          ...op(this.options.query),
          after: e
        }
      } : null;
    }
  },
  Om = {
    jwt: `urn:ietf:params:oauth:token-type:jwt`,
    id: `urn:ietf:params:oauth:token-type:id_token`
  },
  km = `urn:ietf:params:oauth:grant-type:token-exchange`,
  Am = class {
    constructor(e, t) {
      this.cachedToken = null, this.refreshPromise = null, this.tokenExchangeUrl = `https://auth.openai.com/oauth/token`, this.config = e, this.fetch = t ?? Sp();
    }
    async getToken() {
      if (!this.cachedToken || this.isTokenExpired(this.cachedToken)) {
        if (this.refreshPromise) return await this.refreshPromise;
        this.refreshPromise = this.refreshToken();
        try {
          return await this.refreshPromise;
        } finally {
          this.refreshPromise = null;
        }
      }
      return this.needsRefresh(this.cachedToken) && !this.refreshPromise && (this.refreshPromise = this.refreshToken().finally(() => {
        this.refreshPromise = null;
      })), this.cachedToken.token;
    }
    async refreshToken() {
      let e = {
        grant_type: km,
        subject_token: await this.config.provider.getToken(),
        subject_token_type: Om[this.config.provider.tokenType],
        identity_provider_id: this.config.identityProviderId,
        service_account_id: this.config.serviceAccountId
      };
      this.config.clientId && (e.client_id = this.config.clientId);
      let t = await this.fetch(this.tokenExchangeUrl, {
        method: `POST`,
        headers: {
          "Content-Type": `application/json`
        },
        body: JSON.stringify(e)
      });
      if (!t.ok) {
        let e = await t.text(),
          n;
        try {
          n = JSON.parse(e);
        } catch {}
        throw t.status === 400 || t.status === 401 || t.status === 403 ? new ep(t.status, n, t.headers) : zf.generate(t.status, n, `Token exchange failed with status ${t.status}`, t.headers);
      }
      let n = await t.json(),
        r = n.expires_in || 3600,
        i = Date.now() + r * 1e3;
      return this.cachedToken = {
        token: n.access_token,
        expiresAt: i
      }, n.access_token;
    }
    isTokenExpired(e) {
      return Date.now() >= e.expiresAt;
    }
    needsRefresh(e) {
      let t = (this.config.refreshBufferSeconds ?? 1200) * 1e3;
      return Date.now() >= e.expiresAt - t;
    }
    invalidateToken() {
      this.cachedToken = null, this.refreshPromise = null;
    }
  },
  jm = () => {
    if (typeof File > `u`) {
      let {
          process: e
        } = globalThis,
        t = typeof e?.versions?.node == `string` && parseInt(e.versions.node.split(`.`)) < 20;
      throw Error("`File` is not defined as a global, which is required for file uploads." + (t ? " Update to Node 20 LTS or newer, or set `globalThis.File` to `import('node:buffer').File`." : ``));
    }
  };
function Mm(e, t, n) {
  return jm(), new File(e, t ?? `unknown_file`, n);
}
function Nm(e) {
  return (typeof e == `object` && !!e && (`name` in e && e.name && String(e.name) || `url` in e && e.url && String(e.url) || `filename` in e && e.filename && String(e.filename) || `path` in e && e.path && String(e.path)) || ``).split(/[\\/]/).pop() || void 0;
}
var Pm = e => typeof e == `object` && !!e && typeof e[Symbol.asyncIterator] == `function`,
  Fm = async (e, t) => Hm(e.body) ? {
    ...e,
    body: await zm(e.body, t)
  } : e,
  Im = async (e, t) => ({
    ...e,
    body: await zm(e.body, t)
  }),
  Lm = new WeakMap();
function Rm(e) {
  let t = typeof e == `function` ? e : e.fetch,
    n = Lm.get(t);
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
  return Lm.set(t, r), r;
}
var zm = async (e, t) => {
    if (!(await Rm(t))) throw TypeError(`The provided fetch function does not support file uploads with the current global FormData class.`);
    let n = new FormData();
    return await Promise.all(Object.entries(e || {}).map(([e, t]) => Um(n, e, t))), n;
  },
  Bm = e => e instanceof Blob && `name` in e,
  Vm = e => typeof e == `object` && !!e && (e instanceof Response || Pm(e) || Bm(e)),
  Hm = e => {
    if (Vm(e)) return !0;
    if (Array.isArray(e)) return e.some(Hm);
    if (e && typeof e == `object`) {
      for (let t in e) if (Hm(e[t])) return !0;
    }
    return !1;
  },
  Um = async (e, t, n) => {
    if (n !== void 0) {
      if (n == null) throw TypeError(`Received null for "${t}"; to pass null in FormData, you must use the string 'null'`);
      if (typeof n == `string` || typeof n == `number` || typeof n == `boolean`) e.append(t, String(n));else if (n instanceof Response) e.append(t, Mm([await n.blob()], Nm(n)));else if (Pm(n)) e.append(t, Mm([await new Response(wp(n)).blob()], Nm(n)));else if (Bm(n)) e.append(t, n, Nm(n));else if (Array.isArray(n)) await Promise.all(n.map(n => Um(e, t + `[]`, n)));else if (typeof n == `object`) await Promise.all(Object.entries(n).map(([n, r]) => Um(e, `${t}[${n}]`, r)));else throw TypeError(`Invalid value given to form, expected a string, number, boolean, object, Array, File or Blob but got ${n} instead`);
    }
  },
  Wm = e => typeof e == `object` && !!e && typeof e.size == `number` && typeof e.type == `string` && typeof e.text == `function` && typeof e.slice == `function` && typeof e.arrayBuffer == `function`,
  Gm = e => typeof e == `object` && !!e && typeof e.name == `string` && typeof e.lastModified == `number` && Wm(e),
  Km = e => typeof e == `object` && !!e && typeof e.url == `string` && typeof e.blob == `function`;
async function qm(e, t, n) {
  if (jm(), e = await e, Gm(e)) return e instanceof File ? e : Mm([await e.arrayBuffer()], e.name);
  if (Km(e)) {
    let r = await e.blob();
    return t ||= new URL(e.url).pathname.split(/[\\/]/).pop(), Mm(await Jm(r), t, n);
  }
  let r = await Jm(e);
  if (t ||= Nm(e), !n?.type) {
    let e = r.find(e => typeof e == `object` && `type` in e && e.type);
    typeof e == `string` && (n = {
      ...n,
      type: e
    });
  }
  return Mm(r, t, n);
}
async function Jm(e) {
  let t = [];
  if (typeof e == `string` || ArrayBuffer.isView(e) || e instanceof ArrayBuffer) t.push(e);else if (Wm(e)) t.push(e instanceof Blob ? e : await e.arrayBuffer());else if (Pm(e)) for await (let n of e) t.push(...(await Jm(n)));else {
    let t = e?.constructor?.name;
    throw Error(`Unexpected data type: ${typeof e}${t ? `; constructor: ${t}` : ``}${Ym(e)}`);
  }
  return t;
}
function Ym(e) {
  return typeof e != `object` || !e ? `` : `; props: [${Object.getOwnPropertyNames(e).map(e => `"${e}"`).join(`, `)}]`;
}
var L = class {
  constructor(e) {
    this._client = e;
  }
};
function Xm(e) {
  return e.replace(/[^A-Za-z0-9\-._~!$&'()*+,;=:@]+/g, encodeURIComponent);
}
var Zm = Object.freeze(Object.create(null)),
  R = ((e = Xm) => function (t, ...n) {
    if (t.length === 1) return t[0];
    let r = !1,
      i = [],
      a = t.reduce((t, a, o) => {
        /[?#]/.test(a) && (r = !0);
        let s = n[o],
          c = (r ? encodeURIComponent : e)(`` + s);
        return o !== n.length && (s == null || typeof s == `object` && s.toString === Object.getPrototypeOf(Object.getPrototypeOf(s.hasOwnProperty ?? Zm) ?? Zm)?.toString) && (c = s + ``, i.push({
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
      throw new I(`Path parameters result in path with invalid segments:\n${i.map(e => e.error).join(`
`)}\n${a}\n${t}`);
    }
    return a;
  })(Xm),
  Qm = class extends L {
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/chat/completions/${e}/messages`, Tm, {
        query: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
  };
function $m(e) {
  return e !== void 0 && `function` in e && e.function !== void 0;
}
function eh(e) {
  return e?.$brand === `auto-parseable-response-format`;
}
function th(e) {
  return e?.$brand === `auto-parseable-tool`;
}
function nh(e, t) {
  return !t || !sh(t) ? {
    ...e,
    choices: e.choices.map(e => (ch(e.message.tool_calls), {
      ...e,
      message: {
        ...e.message,
        parsed: null,
        ...(e.message.tool_calls ? {
          tool_calls: e.message.tool_calls
        } : void 0)
      }
    }))
  } : rh(e, t);
}
function rh(e, t) {
  let n = e.choices.map(e => {
    if (e.finish_reason === `length`) throw new Zf();
    if (e.finish_reason === `content_filter`) throw new Qf();
    return ch(e.message.tool_calls), {
      ...e,
      message: {
        ...e.message,
        ...(e.message.tool_calls ? {
          tool_calls: e.message.tool_calls?.map(e => ah(t, e)) ?? void 0
        } : void 0),
        parsed: e.message.content && !e.message.refusal ? ih(t, e.message.content) : null
      }
    };
  });
  return {
    ...e,
    choices: n
  };
}
function ih(e, t) {
  return e.response_format?.type === `json_schema` && e.response_format?.type === `json_schema` ? `$parseRaw` in e.response_format ? e.response_format.$parseRaw(t) : JSON.parse(t) : null;
}
function ah(e, t) {
  let n = e.tools?.find(e => $m(e) && e.function?.name === t.function.name);
  return {
    ...t,
    function: {
      ...t.function,
      parsed_arguments: th(n) ? n.$parseRaw(t.function.arguments) : n?.function.strict ? JSON.parse(t.function.arguments) : null
    }
  };
}
function oh(e, t) {
  if (!e || !(`tools` in e) || !e.tools) return !1;
  let n = e.tools?.find(e => $m(e) && e.function?.name === t.function.name);
  return $m(n) && (th(n) || n?.function.strict || !1);
}
function sh(e) {
  return eh(e.response_format) ? !0 : e.tools?.some(e => th(e) || e.type === `function` && e.function.strict === !0) ?? !1;
}
function ch(e) {
  for (let t of e || []) if (t.type !== `function`) throw new I(`Currently only \`function\` tool calls are supported; Received \`${t.type}\``);
}
function lh(e) {
  for (let t of e ?? []) {
    if (t.type !== `function`) throw new I(`Currently only \`function\` tool types support auto-parsing; Received \`${t.type}\``);
    if (t.function.strict !== !0) throw new I(`The \`${t.function.name}\` tool is not marked with \`strict: true\`. Only strict function tools can be auto-parsed`);
  }
}
var uh = e => e?.role === `assistant`,
  dh = e => e?.role === `tool`,
  fh,
  ph,
  mh,
  hh,
  gh,
  _h,
  vh,
  yh,
  bh,
  xh,
  Sh,
  Ch,
  wh,
  Th = class {
    constructor() {
      fh.add(this), this.controller = new AbortController(), ph.set(this, void 0), mh.set(this, () => {}), hh.set(this, () => {}), gh.set(this, void 0), _h.set(this, () => {}), vh.set(this, () => {}), yh.set(this, {}), bh.set(this, !1), xh.set(this, !1), Sh.set(this, !1), Ch.set(this, !1), P(this, ph, new Promise((e, t) => {
        P(this, mh, e, `f`), P(this, hh, t, `f`);
      }), `f`), P(this, gh, new Promise((e, t) => {
        P(this, _h, e, `f`), P(this, vh, t, `f`);
      }), `f`), F(this, ph, `f`).catch(() => {}), F(this, gh, `f`).catch(() => {});
    }
    _run(e) {
      setTimeout(() => {
        e().then(() => {
          this._emitFinal(), this._emit(`end`);
        }, F(this, fh, `m`, wh).bind(this));
      }, 0);
    }
    _connected() {
      this.ended || (F(this, mh, `f`).call(this), this._emit(`connect`));
    }
    get ended() {
      return F(this, bh, `f`);
    }
    get errored() {
      return F(this, xh, `f`);
    }
    get aborted() {
      return F(this, Sh, `f`);
    }
    abort() {
      this.controller.abort();
    }
    on(e, t) {
      return (F(this, yh, `f`)[e] || (F(this, yh, `f`)[e] = [])).push({
        listener: t
      }), this;
    }
    off(e, t) {
      let n = F(this, yh, `f`)[e];
      if (!n) return this;
      let r = n.findIndex(e => e.listener === t);
      return r >= 0 && n.splice(r, 1), this;
    }
    once(e, t) {
      return (F(this, yh, `f`)[e] || (F(this, yh, `f`)[e] = [])).push({
        listener: t,
        once: !0
      }), this;
    }
    emitted(e) {
      return new Promise((t, n) => {
        P(this, Ch, !0, `f`), e !== `error` && this.once(`error`, n), this.once(e, t);
      });
    }
    async done() {
      P(this, Ch, !0, `f`), await F(this, gh, `f`);
    }
    _emit(e, ...t) {
      if (F(this, bh, `f`)) return;
      e === `end` && (P(this, bh, !0, `f`), F(this, _h, `f`).call(this));
      let n = F(this, yh, `f`)[e];
      if (n && (F(this, yh, `f`)[e] = n.filter(e => !e.once), n.forEach(({
        listener: e
      }) => e(...t))), e === `abort`) {
        let e = t[0];
        !F(this, Ch, `f`) && !n?.length && Promise.reject(e), F(this, hh, `f`).call(this, e), F(this, vh, `f`).call(this, e), this._emit(`end`);
        return;
      }
      if (e === `error`) {
        let e = t[0];
        !F(this, Ch, `f`) && !n?.length && Promise.reject(e), F(this, hh, `f`).call(this, e), F(this, vh, `f`).call(this, e), this._emit(`end`);
      }
    }
    _emitFinal() {}
  };
ph = new WeakMap(), mh = new WeakMap(), hh = new WeakMap(), gh = new WeakMap(), _h = new WeakMap(), vh = new WeakMap(), yh = new WeakMap(), bh = new WeakMap(), xh = new WeakMap(), Sh = new WeakMap(), Ch = new WeakMap(), fh = new WeakSet(), wh = function (e) {
  if (P(this, xh, !0, `f`), e instanceof Error && e.name === `AbortError` && (e = new Bf()), e instanceof Bf) return P(this, Sh, !0, `f`), this._emit(`abort`, e);
  if (e instanceof I) return this._emit(`error`, e);
  if (e instanceof Error) {
    let t = new I(e.message);
    return t.cause = e, this._emit(`error`, t);
  }
  return this._emit(`error`, new I(String(e)));
};
function Eh(e) {
  return typeof e.parse == `function`;
}
var Dh,
  Oh,
  kh,
  Ah,
  jh,
  Mh,
  Nh,
  Ph,
  Fh = 10,
  Ih = class extends Th {
    constructor() {
      super(...arguments), Dh.add(this), this._chatCompletions = [], this.messages = [];
    }
    _addChatCompletion(e) {
      this._chatCompletions.push(e), this._emit(`chatCompletion`, e);
      let t = e.choices[0]?.message;
      return t && this._addMessage(t), e;
    }
    _addMessage(e, t = !0) {
      if (`content` in e || (e.content = null), this.messages.push(e), t) {
        if (this._emit(`message`, e), dh(e) && e.content) this._emit(`functionToolCallResult`, e.content);else if (uh(e) && e.tool_calls) for (let t of e.tool_calls) t.type === `function` && this._emit(`functionToolCall`, t.function);
      }
    }
    async finalChatCompletion() {
      await this.done();
      let e = this._chatCompletions[this._chatCompletions.length - 1];
      if (!e) throw new I(`stream ended without producing a ChatCompletion`);
      return e;
    }
    async finalContent() {
      return await this.done(), F(this, Dh, `m`, Oh).call(this);
    }
    async finalMessage() {
      return await this.done(), F(this, Dh, `m`, kh).call(this);
    }
    async finalFunctionToolCall() {
      return await this.done(), F(this, Dh, `m`, Ah).call(this);
    }
    async finalFunctionToolCallResult() {
      return await this.done(), F(this, Dh, `m`, jh).call(this);
    }
    async totalUsage() {
      return await this.done(), F(this, Dh, `m`, Mh).call(this);
    }
    allChatCompletions() {
      return [...this._chatCompletions];
    }
    _emitFinal() {
      let e = this._chatCompletions[this._chatCompletions.length - 1];
      e && this._emit(`finalChatCompletion`, e);
      let t = F(this, Dh, `m`, kh).call(this);
      t && this._emit(`finalMessage`, t);
      let n = F(this, Dh, `m`, Oh).call(this);
      n && this._emit(`finalContent`, n);
      let r = F(this, Dh, `m`, Ah).call(this);
      r && this._emit(`finalFunctionToolCall`, r);
      let i = F(this, Dh, `m`, jh).call(this);
      i != null && this._emit(`finalFunctionToolCallResult`, i), this._chatCompletions.some(e => e.usage) && this._emit(`totalUsage`, F(this, Dh, `m`, Mh).call(this));
    }
    async _createChatCompletion(e, t, n) {
      let r = n?.signal;
      r && (r.aborted && this.controller.abort(), r.addEventListener(`abort`, () => this.controller.abort())), F(this, Dh, `m`, Nh).call(this, t);
      let i = await e.chat.completions.create({
        ...t,
        stream: !1
      }, {
        ...n,
        signal: this.controller.signal
      });
      return this._connected(), this._addChatCompletion(rh(i, t));
    }
    async _runChatCompletion(e, t, n) {
      for (let e of t.messages) this._addMessage(e, !1);
      return await this._createChatCompletion(e, t, n);
    }
    async _runTools(e, t, n) {
      let r = `tool`,
        {
          tool_choice: i = `auto`,
          stream: a,
          ...o
        } = t,
        s = typeof i != `string` && i.type === `function` && i?.function?.name,
        {
          maxChatCompletions: c = Fh
        } = n || {},
        l = t.tools.map(e => {
          if (th(e)) {
            if (!e.$callback) throw new I("Tool given to `.runTools()` that does not have an associated function");
            return {
              type: `function`,
              function: {
                function: e.$callback,
                name: e.function.name,
                description: e.function.description || ``,
                parameters: e.function.parameters,
                parse: e.$parseRaw,
                strict: !0
              }
            };
          }
          return e;
        }),
        u = {};
      for (let e of l) e.type === `function` && (u[e.function.name || e.function.function.name] = e.function);
      let d = `tools` in t ? l.map(e => e.type === `function` ? {
        type: `function`,
        function: {
          name: e.function.name || e.function.function.name,
          parameters: e.function.parameters,
          description: e.function.description,
          strict: e.function.strict
        }
      } : e) : void 0;
      for (let e of t.messages) this._addMessage(e, !1);
      for (let t = 0; t < c; ++t) {
        let t = (await this._createChatCompletion(e, {
          ...o,
          tool_choice: i,
          tools: d,
          messages: [...this.messages]
        }, n)).choices[0]?.message;
        if (!t) throw new I(`missing message in ChatCompletion response`);
        if (!t.tool_calls?.length) return;
        for (let e of t.tool_calls) {
          if (e.type !== `function`) continue;
          let t = e.id,
            {
              name: n,
              arguments: i
            } = e.function,
            a = u[n];
          if (!a) {
            let e = `Invalid tool_call: ${JSON.stringify(n)}. Available options are: ${Object.keys(u).map(e => JSON.stringify(e)).join(`, `)}. Please try again`;
            this._addMessage({
              role: r,
              tool_call_id: t,
              content: e
            });
            continue;
          } else if (s && s !== n) {
            let e = `Invalid tool_call: ${JSON.stringify(n)}. ${JSON.stringify(s)} requested. Please try again`;
            this._addMessage({
              role: r,
              tool_call_id: t,
              content: e
            });
            continue;
          }
          let o;
          try {
            o = Eh(a) ? await a.parse(i) : i;
          } catch (e) {
            let n = e instanceof Error ? e.message : String(e);
            this._addMessage({
              role: r,
              tool_call_id: t,
              content: n
            });
            continue;
          }
          let c = await a.function(o, this),
            l = F(this, Dh, `m`, Ph).call(this, c);
          if (this._addMessage({
            role: r,
            tool_call_id: t,
            content: l
          }), s) return;
        }
      }
    }
  };
Dh = new WeakSet(), Oh = function () {
  return F(this, Dh, `m`, kh).call(this).content ?? null;
}, kh = function () {
  let e = this.messages.length;
  for (; e-- > 0;) {
    let t = this.messages[e];
    if (uh(t)) return {
      ...t,
      content: t.content ?? null,
      refusal: t.refusal ?? null
    };
  }
  throw new I(`stream ended without producing a ChatCompletionMessage with role=assistant`);
}, Ah = function () {
  for (let e = this.messages.length - 1; e >= 0; e--) {
    let t = this.messages[e];
    if (uh(t) && t?.tool_calls?.length) return t.tool_calls.filter(e => e.type === `function`).at(-1)?.function;
  }
}, jh = function () {
  for (let e = this.messages.length - 1; e >= 0; e--) {
    let t = this.messages[e];
    if (dh(t) && t.content != null && typeof t.content == `string` && this.messages.some(e => e.role === `assistant` && e.tool_calls?.some(e => e.type === `function` && e.id === t.tool_call_id))) return t.content;
  }
}, Mh = function () {
  let e = {
    completion_tokens: 0,
    prompt_tokens: 0,
    total_tokens: 0
  };
  for (let {
    usage: t
  } of this._chatCompletions) t && (e.completion_tokens += t.completion_tokens, e.prompt_tokens += t.prompt_tokens, e.total_tokens += t.total_tokens);
  return e;
}, Nh = function (e) {
  if (e.n != null && e.n > 1) throw new I(`ChatCompletion convenience helpers only support n=1 at this time. To use n>1, please use chat.completions.create() directly.`);
}, Ph = function (e) {
  return typeof e == `string` ? e : e === void 0 ? `undefined` : JSON.stringify(e);
};
var Lh = class e extends Ih {
    static runTools(t, n, r) {
      let i = new e(),
        a = {
          ...r,
          headers: {
            ...r?.headers,
            "X-Stainless-Helper-Method": `runTools`
          }
        };
      return i._run(() => i._runTools(t, n, a)), i;
    }
    _addMessage(e, t = !0) {
      super._addMessage(e, t), uh(e) && e.content && this._emit(`content`, e.content);
    }
  },
  Rh = 1,
  zh = 2,
  Bh = 4,
  Vh = 8,
  Hh = 16,
  Uh = 32,
  Wh = 64,
  Gh = 128,
  Kh = 256,
  qh = Gh | Kh,
  Jh = 496,
  Yh = zh | 497,
  Xh = Bh | Vh,
  Zh = {
    STR: Rh,
    NUM: zh,
    ARR: Bh,
    OBJ: Vh,
    NULL: Hh,
    BOOL: Uh,
    NAN: Wh,
    INFINITY: Gh,
    MINUS_INFINITY: Kh,
    INF: qh,
    SPECIAL: Jh,
    ATOM: Yh,
    COLLECTION: Xh,
    ALL: Yh | Xh
  },
  Qh = class extends Error {},
  $h = class extends Error {};
function eg(e, t = Zh.ALL) {
  if (typeof e != `string`) throw TypeError(`expecting str, got ${typeof e}`);
  if (!e.trim()) throw Error(`${e} is empty`);
  return tg(e.trim(), t);
}
var tg = (e, t) => {
    let n = e.length,
      r = 0,
      i = e => {
        throw new Qh(`${e} at position ${r}`);
      },
      a = e => {
        throw new $h(`${e} at position ${r}`);
      },
      o = () => (d(), r >= n && i(`Unexpected end of input`), e[r] === `"` ? s() : e[r] === `{` ? c() : e[r] === `[` ? l() : e.substring(r, r + 4) === `null` || Zh.NULL & t && n - r < 4 && `null`.startsWith(e.substring(r)) ? (r += 4, null) : e.substring(r, r + 4) === `true` || Zh.BOOL & t && n - r < 4 && `true`.startsWith(e.substring(r)) ? (r += 4, !0) : e.substring(r, r + 5) === `false` || Zh.BOOL & t && n - r < 5 && `false`.startsWith(e.substring(r)) ? (r += 5, !1) : e.substring(r, r + 8) === `Infinity` || Zh.INFINITY & t && n - r < 8 && `Infinity`.startsWith(e.substring(r)) ? (r += 8, 1 / 0) : e.substring(r, r + 9) === `-Infinity` || Zh.MINUS_INFINITY & t && 1 < n - r && n - r < 9 && `-Infinity`.startsWith(e.substring(r)) ? (r += 9, -1 / 0) : e.substring(r, r + 3) === `NaN` || Zh.NAN & t && n - r < 3 && `NaN`.startsWith(e.substring(r)) ? (r += 3, NaN) : u()),
      s = () => {
        let o = r,
          s = !1;
        for (r++; r < n && (e[r] !== `"` || s && e[r - 1] === `\\`);) s = e[r] === `\\` ? !s : !1, r++;
        if (e.charAt(r) == `"`) try {
          return JSON.parse(e.substring(o, ++r - Number(s)));
        } catch (e) {
          a(String(e));
        } else if (Zh.STR & t) try {
          return JSON.parse(e.substring(o, r - Number(s)) + `"`);
        } catch {
          return JSON.parse(e.substring(o, e.lastIndexOf(`\\`)) + `"`);
        }
        i(`Unterminated string literal`);
      },
      c = () => {
        r++, d();
        let a = {};
        try {
          for (; e[r] !== `}`;) {
            if (d(), r >= n && Zh.OBJ & t) return a;
            let i = s();
            d(), r++;
            try {
              let e = o();
              Object.defineProperty(a, i, {
                value: e,
                writable: !0,
                enumerable: !0,
                configurable: !0
              });
            } catch (e) {
              if (Zh.OBJ & t) return a;
              throw e;
            }
            d(), e[r] === `,` && r++;
          }
        } catch {
          if (Zh.OBJ & t) return a;
          i(`Expected '}' at end of object`);
        }
        return r++, a;
      },
      l = () => {
        r++;
        let n = [];
        try {
          for (; e[r] !== `]`;) n.push(o()), d(), e[r] === `,` && r++;
        } catch {
          if (Zh.ARR & t) return n;
          i(`Expected ']' at end of array`);
        }
        return r++, n;
      },
      u = () => {
        if (r === 0) {
          e === `-` && Zh.NUM & t && i(`Not sure what '-' is`);
          try {
            return JSON.parse(e);
          } catch (n) {
            if (Zh.NUM & t) try {
              return e[e.length - 1] === `.` ? JSON.parse(e.substring(0, e.lastIndexOf(`.`))) : JSON.parse(e.substring(0, e.lastIndexOf(`e`)));
            } catch {}
            a(String(n));
          }
        }
        let o = r;
        for (e[r] === `-` && r++; e[r] && !`,]}`.includes(e[r]);) r++;
        r == n && !(Zh.NUM & t) && i(`Unterminated number literal`);
        try {
          return JSON.parse(e.substring(o, r));
        } catch {
          e.substring(o, r) === `-` && Zh.NUM & t && i(`Not sure what '-' is`);
          try {
            return JSON.parse(e.substring(o, e.lastIndexOf(`e`)));
          } catch (e) {
            a(String(e));
          }
        }
      },
      d = () => {
        for (; r < n && ` 
\r	`.includes(e[r]);) r++;
      };
    return o();
  },
  ng = e => eg(e, Zh.ALL ^ Zh.NUM),
  rg,
  ig,
  ag,
  og,
  sg,
  cg,
  lg,
  ug,
  dg,
  fg,
  pg,
  mg,
  hg = class e extends Ih {
    constructor(e) {
      super(), rg.add(this), ig.set(this, void 0), ag.set(this, void 0), og.set(this, void 0), P(this, ig, e, `f`), P(this, ag, [], `f`);
    }
    get currentChatCompletionSnapshot() {
      return F(this, og, `f`);
    }
    static fromReadableStream(t) {
      let n = new e(null);
      return n._run(() => n._fromReadableStream(t)), n;
    }
    static createChatCompletion(t, n, r) {
      let i = new e(n);
      return i._run(() => i._runChatCompletion(t, {
        ...n,
        stream: !0
      }, {
        ...r,
        headers: {
          ...r?.headers,
          "X-Stainless-Helper-Method": `stream`
        }
      })), i;
    }
    async _createChatCompletion(e, t, n) {
      super._createChatCompletion;
      let r = n?.signal;
      r && (r.aborted && this.controller.abort(), r.addEventListener(`abort`, () => this.controller.abort())), F(this, rg, `m`, sg).call(this);
      let i = await e.chat.completions.create({
        ...t,
        stream: !0
      }, {
        ...n,
        signal: this.controller.signal
      });
      this._connected();
      for await (let e of i) F(this, rg, `m`, lg).call(this, e);
      if (i.controller.signal?.aborted) throw new Bf();
      return this._addChatCompletion(F(this, rg, `m`, fg).call(this));
    }
    async _fromReadableStream(e, t) {
      let n = t?.signal;
      n && (n.aborted && this.controller.abort(), n.addEventListener(`abort`, () => this.controller.abort())), F(this, rg, `m`, sg).call(this), this._connected();
      let r = fm.fromReadableStream(e, this.controller),
        i;
      for await (let e of r) i && i !== e.id && this._addChatCompletion(F(this, rg, `m`, fg).call(this)), F(this, rg, `m`, lg).call(this, e), i = e.id;
      if (r.controller.signal?.aborted) throw new Bf();
      return this._addChatCompletion(F(this, rg, `m`, fg).call(this));
    }
    [(ig = new WeakMap(), ag = new WeakMap(), og = new WeakMap(), rg = new WeakSet(), sg = function () {
      this.ended || P(this, og, void 0, `f`);
    }, cg = function (e) {
      let t = F(this, ag, `f`)[e.index];
      return t || (t = {
        content_done: !1,
        refusal_done: !1,
        logprobs_content_done: !1,
        logprobs_refusal_done: !1,
        done_tool_calls: new Set(),
        current_tool_call_index: null
      }, F(this, ag, `f`)[e.index] = t, t);
    }, lg = function (e) {
      if (this.ended) return;
      let t = F(this, rg, `m`, mg).call(this, e);
      this._emit(`chunk`, e, t);
      for (let n of e.choices) {
        let e = t.choices[n.index];
        n.delta.content != null && e.message?.role === `assistant` && e.message?.content && (this._emit(`content`, n.delta.content, e.message.content), this._emit(`content.delta`, {
          delta: n.delta.content,
          snapshot: e.message.content,
          parsed: e.message.parsed
        })), n.delta.refusal != null && e.message?.role === `assistant` && e.message?.refusal && this._emit(`refusal.delta`, {
          delta: n.delta.refusal,
          snapshot: e.message.refusal
        }), n.logprobs?.content != null && e.message?.role === `assistant` && this._emit(`logprobs.content.delta`, {
          content: n.logprobs?.content,
          snapshot: e.logprobs?.content ?? []
        }), n.logprobs?.refusal != null && e.message?.role === `assistant` && this._emit(`logprobs.refusal.delta`, {
          refusal: n.logprobs?.refusal,
          snapshot: e.logprobs?.refusal ?? []
        });
        let r = F(this, rg, `m`, cg).call(this, e);
        e.finish_reason && (F(this, rg, `m`, dg).call(this, e), r.current_tool_call_index != null && F(this, rg, `m`, ug).call(this, e, r.current_tool_call_index));
        for (let t of n.delta.tool_calls ?? []) r.current_tool_call_index !== t.index && (F(this, rg, `m`, dg).call(this, e), r.current_tool_call_index != null && F(this, rg, `m`, ug).call(this, e, r.current_tool_call_index)), r.current_tool_call_index = t.index;
        for (let t of n.delta.tool_calls ?? []) {
          let n = e.message.tool_calls?.[t.index];
          n?.type && (n?.type === `function` ? this._emit(`tool_calls.function.arguments.delta`, {
            name: n.function?.name,
            index: t.index,
            arguments: n.function.arguments,
            parsed_arguments: n.function.parsed_arguments,
            arguments_delta: t.function?.arguments ?? ``
          }) : n?.type);
        }
      }
    }, ug = function (e, t) {
      if (F(this, rg, `m`, cg).call(this, e).done_tool_calls.has(t)) return;
      let n = e.message.tool_calls?.[t];
      if (!n) throw Error(`no tool call snapshot`);
      if (!n.type) throw Error("tool call snapshot missing `type`");
      if (n.type === `function`) {
        let e = F(this, ig, `f`)?.tools?.find(e => $m(e) && e.function.name === n.function.name);
        this._emit(`tool_calls.function.arguments.done`, {
          name: n.function.name,
          index: t,
          arguments: n.function.arguments,
          parsed_arguments: th(e) ? e.$parseRaw(n.function.arguments) : e?.function.strict ? JSON.parse(n.function.arguments) : null
        });
      } else n.type;
    }, dg = function (e) {
      let t = F(this, rg, `m`, cg).call(this, e);
      if (e.message.content && !t.content_done) {
        t.content_done = !0;
        let n = F(this, rg, `m`, pg).call(this);
        this._emit(`content.done`, {
          content: e.message.content,
          parsed: n ? n.$parseRaw(e.message.content) : null
        });
      }
      e.message.refusal && !t.refusal_done && (t.refusal_done = !0, this._emit(`refusal.done`, {
        refusal: e.message.refusal
      })), e.logprobs?.content && !t.logprobs_content_done && (t.logprobs_content_done = !0, this._emit(`logprobs.content.done`, {
        content: e.logprobs.content
      })), e.logprobs?.refusal && !t.logprobs_refusal_done && (t.logprobs_refusal_done = !0, this._emit(`logprobs.refusal.done`, {
        refusal: e.logprobs.refusal
      }));
    }, fg = function () {
      if (this.ended) throw new I(`stream has ended, this shouldn't happen`);
      let e = F(this, og, `f`);
      if (!e) throw new I(`request ended without sending any chunks`);
      return P(this, og, void 0, `f`), P(this, ag, [], `f`), gg(e, F(this, ig, `f`));
    }, pg = function () {
      let e = F(this, ig, `f`)?.response_format;
      return eh(e) ? e : null;
    }, mg = function (e) {
      var t, n, r, i;
      let a = F(this, og, `f`),
        {
          choices: o,
          ...s
        } = e;
      a ? Object.assign(a, s) : a = P(this, og, {
        ...s,
        choices: []
      }, `f`);
      for (let {
        delta: o,
        finish_reason: s,
        index: c,
        logprobs: l = null,
        ...u
      } of e.choices) {
        let e = a.choices[c];
        if (e ||= a.choices[c] = {
          finish_reason: s,
          index: c,
          message: {},
          logprobs: l,
          ...u
        }, l) if (!e.logprobs) e.logprobs = Object.assign({}, l);else {
          let {
            content: r,
            refusal: i,
            ...a
          } = l;
          Object.assign(e.logprobs, a), r && ((t = e.logprobs).content ?? (t.content = []), e.logprobs.content.push(...r)), i && ((n = e.logprobs).refusal ?? (n.refusal = []), e.logprobs.refusal.push(...i));
        }
        if (s && (e.finish_reason = s, F(this, ig, `f`) && sh(F(this, ig, `f`)))) {
          if (s === `length`) throw new Zf();
          if (s === `content_filter`) throw new Qf();
        }
        if (Object.assign(e, u), !o) continue;
        let {
          content: d,
          refusal: f,
          function_call: p,
          role: m,
          tool_calls: h,
          ...g
        } = o;
        if (Object.assign(e.message, g), f && (e.message.refusal = (e.message.refusal || ``) + f), m && (e.message.role = m), p && (e.message.function_call ? (p.name && (e.message.function_call.name = p.name), p.arguments && ((r = e.message.function_call).arguments ?? (r.arguments = ``), e.message.function_call.arguments += p.arguments)) : e.message.function_call = p), d && (e.message.content = (e.message.content || ``) + d, !e.message.refusal && F(this, rg, `m`, pg).call(this) && (e.message.parsed = ng(e.message.content))), h) {
          e.message.tool_calls || (e.message.tool_calls = []);
          for (let {
            index: t,
            id: n,
            type: r,
            function: a,
            ...o
          } of h) {
            let s = (i = e.message.tool_calls)[t] ?? (i[t] = {});
            Object.assign(s, o), n && (s.id = n), r && (s.type = r), a && (s.function ??= {
              name: a.name ?? ``,
              arguments: ``
            }), a?.name && (s.function.name = a.name), a?.arguments && (s.function.arguments += a.arguments, oh(F(this, ig, `f`), s) && (s.function.parsed_arguments = ng(s.function.arguments)));
          }
        }
      }
      return a;
    }, Symbol.asyncIterator)]() {
      let e = [],
        t = [],
        n = !1;
      return this.on(`chunk`, n => {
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
      return new fm(this[Symbol.asyncIterator].bind(this), this.controller).toReadableStream();
    }
  };
function gg(e, t) {
  let {
    id: n,
    choices: r,
    created: i,
    model: a,
    system_fingerprint: o,
    ...s
  } = e;
  return nh({
    ...s,
    id: n,
    choices: r.map(({
      message: t,
      finish_reason: n,
      index: r,
      logprobs: i,
      ...a
    }) => {
      if (!n) throw new I(`missing finish_reason for choice ${r}`);
      let {
          content: o = null,
          function_call: s,
          tool_calls: c,
          ...l
        } = t,
        u = t.role;
      if (!u) throw new I(`missing role for choice ${r}`);
      if (s) {
        let {
          arguments: e,
          name: c
        } = s;
        if (e == null) throw new I(`missing function_call.arguments for choice ${r}`);
        if (!c) throw new I(`missing function_call.name for choice ${r}`);
        return {
          ...a,
          message: {
            content: o,
            function_call: {
              arguments: e,
              name: c
            },
            role: u,
            refusal: t.refusal ?? null
          },
          finish_reason: n,
          index: r,
          logprobs: i
        };
      }
      return c ? {
        ...a,
        index: r,
        finish_reason: n,
        logprobs: i,
        message: {
          ...l,
          role: u,
          content: o,
          refusal: t.refusal ?? null,
          tool_calls: c.map((t, n) => {
            let {
                function: i,
                type: a,
                id: o,
                ...s
              } = t,
              {
                arguments: c,
                name: l,
                ...u
              } = i || {};
            if (o == null) throw new I(`missing choices[${r}].tool_calls[${n}].id\n${_g(e)}`);
            if (a == null) throw new I(`missing choices[${r}].tool_calls[${n}].type\n${_g(e)}`);
            if (l == null) throw new I(`missing choices[${r}].tool_calls[${n}].function.name\n${_g(e)}`);
            if (c == null) throw new I(`missing choices[${r}].tool_calls[${n}].function.arguments\n${_g(e)}`);
            return {
              ...s,
              id: o,
              type: a,
              function: {
                ...u,
                name: l,
                arguments: c
              }
            };
          })
        }
      } : {
        ...a,
        message: {
          ...l,
          content: o,
          role: u,
          refusal: t.refusal ?? null
        },
        finish_reason: n,
        index: r,
        logprobs: i
      };
    }),
    created: i,
    model: a,
    object: `chat.completion`,
    ...(o ? {
      system_fingerprint: o
    } : {})
  }, t);
}
function _g(e) {
  return JSON.stringify(e);
}
var vg = class e extends hg {
    static fromReadableStream(t) {
      let n = new e(null);
      return n._run(() => n._fromReadableStream(t)), n;
    }
    static runTools(t, n, r) {
      let i = new e(n),
        a = {
          ...r,
          headers: {
            ...r?.headers,
            "X-Stainless-Helper-Method": `runTools`
          }
        };
      return i._run(() => i._runTools(t, n, a)), i;
    }
  },
  yg = class extends L {
    constructor() {
      super(...arguments), this.messages = new Qm(this._client);
    }
    create(e, t) {
      return this._client.post(`/chat/completions`, {
        body: e,
        ...t,
        stream: e.stream ?? !1,
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/chat/completions/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/chat/completions/${e}`, {
        body: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/chat/completions`, Tm, {
        query: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/chat/completions/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    parse(e, t) {
      return lh(e.tools), this._client.chat.completions.create(e, {
        ...t,
        headers: {
          ...t?.headers,
          "X-Stainless-Helper-Method": `chat.completions.parse`
        }
      })._thenUnwrap(t => rh(t, e));
    }
    runTools(e, t) {
      return e.stream ? vg.runTools(this._client, e, t) : Lh.runTools(this._client, e, t);
    }
    stream(e, t) {
      return hg.createChatCompletion(this._client, e, t);
    }
  };
yg.Messages = Qm;
var bg = class extends L {
  constructor() {
    super(...arguments), this.completions = new yg(this._client);
  }
};
bg.Completions = yg;
var xg = class extends L {
    create(e, t) {
      return this._client.post(`/organization/admin_api_keys`, {
        body: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/organization/admin_api_keys/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/organization/admin_api_keys`, Tm, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/organization/admin_api_keys/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Sg = class extends L {
    list(e = {}, t) {
      return this._client.getAPIList(`/organization/audit_logs`, Em, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Cg = class extends L {
    create(e, t) {
      return this._client.post(`/organization/certificates`, {
        body: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t = {}, n) {
      return this._client.get(R`/organization/certificates/${e}`, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/organization/certificates/${e}`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/organization/certificates`, Em, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/organization/certificates/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    activate(e, t) {
      return this._client.getAPIList(`/organization/certificates/activate`, wm, {
        body: e,
        method: `post`,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    deactivate(e, t) {
      return this._client.getAPIList(`/organization/certificates/deactivate`, wm, {
        body: e,
        method: `post`,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  wg = class extends L {
    retrieve(e) {
      return this._client.get(`/organization/data_retention`, {
        ...e,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t) {
      return this._client.post(`/organization/data_retention`, {
        body: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Tg = class extends L {
    create(e, t) {
      return this._client.post(`/organization/invites`, {
        body: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/organization/invites/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/organization/invites`, Em, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/organization/invites/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Eg = class extends L {
    create(e, t) {
      return this._client.post(`/organization/roles`, {
        body: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/organization/roles/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/organization/roles/${e}`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/organization/roles`, Dm, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/organization/roles/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Dg = class extends L {
    create(e, t) {
      return this._client.post(`/organization/spend_alerts`, {
        body: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/organization/spend_alerts/${e}`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/organization/spend_alerts`, Em, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/organization/spend_alerts/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Og = class extends L {
    audioSpeeches(e, t) {
      return this._client.get(`/organization/usage/audio_speeches`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    audioTranscriptions(e, t) {
      return this._client.get(`/organization/usage/audio_transcriptions`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    codeInterpreterSessions(e, t) {
      return this._client.get(`/organization/usage/code_interpreter_sessions`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    completions(e, t) {
      return this._client.get(`/organization/usage/completions`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    costs(e, t) {
      return this._client.get(`/organization/costs`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    embeddings(e, t) {
      return this._client.get(`/organization/usage/embeddings`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    fileSearchCalls(e, t) {
      return this._client.get(`/organization/usage/file_search_calls`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    images(e, t) {
      return this._client.get(`/organization/usage/images`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    moderations(e, t) {
      return this._client.get(`/organization/usage/moderations`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    vectorStores(e, t) {
      return this._client.get(`/organization/usage/vector_stores`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    webSearchCalls(e, t) {
      return this._client.get(`/organization/usage/web_search_calls`, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  kg = class extends L {
    create(e, t, n) {
      return this._client.post(R`/organization/groups/${e}/roles`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        group_id: r
      } = t;
      return this._client.get(R`/organization/groups/${r}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/groups/${e}/roles`, Dm, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        group_id: r
      } = t;
      return this._client.delete(R`/organization/groups/${r}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Ag = class extends L {
    create(e, t, n) {
      return this._client.post(R`/organization/groups/${e}/users`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        group_id: r
      } = t;
      return this._client.get(R`/organization/groups/${r}/users/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/groups/${e}/users`, Dm, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        group_id: r
      } = t;
      return this._client.delete(R`/organization/groups/${r}/users/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  jg = class extends L {
    constructor() {
      super(...arguments), this.users = new Ag(this._client), this.roles = new kg(this._client);
    }
    create(e, t) {
      return this._client.post(`/organization/groups`, {
        body: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/organization/groups/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/organization/groups/${e}`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/organization/groups`, Dm, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/organization/groups/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  };
jg.Users = Ag, jg.Roles = kg;
var Mg = class extends L {
    retrieve(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.get(R`/organization/projects/${r}/api_keys/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/projects/${e}/api_keys`, Em, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.delete(R`/organization/projects/${r}/api_keys/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Ng = class extends L {
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/projects/${e}/certificates`, Em, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    activate(e, t, n) {
      return this._client.getAPIList(R`/organization/projects/${e}/certificates/activate`, wm, {
        body: t,
        method: `post`,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    deactivate(e, t, n) {
      return this._client.getAPIList(R`/organization/projects/${e}/certificates/deactivate`, wm, {
        body: t,
        method: `post`,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Pg = class extends L {
    retrieve(e, t) {
      return this._client.get(R`/organization/projects/${e}/data_retention`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/organization/projects/${e}/data_retention`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Fg = class extends L {
    retrieve(e, t) {
      return this._client.get(R`/organization/projects/${e}/hosted_tool_permissions`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/organization/projects/${e}/hosted_tool_permissions`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Ig = class extends L {
    retrieve(e, t) {
      return this._client.get(R`/organization/projects/${e}/model_permissions`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/organization/projects/${e}/model_permissions`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/organization/projects/${e}/model_permissions`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Lg = class extends L {
    listRateLimits(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/projects/${e}/rate_limits`, Em, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    updateRateLimit(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.post(R`/organization/projects/${r}/rate_limits/${e}`, {
        body: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Rg = class extends L {
    create(e, t, n) {
      return this._client.post(R`/projects/${e}/roles`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.get(R`/projects/${r}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.post(R`/projects/${r}/roles/${e}`, {
        body: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/projects/${e}/roles`, Dm, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.delete(R`/projects/${r}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  zg = class extends L {
    create(e, t, n) {
      return this._client.post(R`/organization/projects/${e}/service_accounts`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.get(R`/organization/projects/${r}/service_accounts/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.post(R`/organization/projects/${r}/service_accounts/${e}`, {
        body: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/projects/${e}/service_accounts`, Em, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.delete(R`/organization/projects/${r}/service_accounts/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Bg = class extends L {
    create(e, t, n) {
      return this._client.post(R`/organization/projects/${e}/spend_alerts`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.post(R`/organization/projects/${r}/spend_alerts/${e}`, {
        body: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/projects/${e}/spend_alerts`, Em, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.delete(R`/organization/projects/${r}/spend_alerts/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Vg = class extends L {
    create(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.post(R`/projects/${r}/groups/${e}/roles`, {
        body: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        project_id: r,
        group_id: i
      } = t;
      return this._client.get(R`/projects/${r}/groups/${i}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.getAPIList(R`/projects/${r}/groups/${e}/roles`, Dm, {
        query: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        project_id: r,
        group_id: i
      } = t;
      return this._client.delete(R`/projects/${r}/groups/${i}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Hg = class extends L {
    constructor() {
      super(...arguments), this.roles = new Vg(this._client);
    }
    create(e, t, n) {
      return this._client.post(R`/organization/projects/${e}/groups`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.get(R`/organization/projects/${r}/groups/${e}`, {
        query: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/projects/${e}/groups`, Dm, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.delete(R`/organization/projects/${r}/groups/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  };
Hg.Roles = Vg;
var Ug = class extends L {
    create(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.post(R`/projects/${r}/users/${e}/roles`, {
        body: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        project_id: r,
        user_id: i
      } = t;
      return this._client.get(R`/projects/${r}/users/${i}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.getAPIList(R`/projects/${r}/users/${e}/roles`, Dm, {
        query: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        project_id: r,
        user_id: i
      } = t;
      return this._client.delete(R`/projects/${r}/users/${i}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  Wg = class extends L {
    constructor() {
      super(...arguments), this.roles = new Ug(this._client);
    }
    create(e, t, n) {
      return this._client.post(R`/organization/projects/${e}/users`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.get(R`/organization/projects/${r}/users/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      let {
        project_id: r,
        ...i
      } = t;
      return this._client.post(R`/organization/projects/${r}/users/${e}`, {
        body: i,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/projects/${e}/users`, Em, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        project_id: r
      } = t;
      return this._client.delete(R`/organization/projects/${r}/users/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  };
Wg.Roles = Ug;
var Gg = class extends L {
  constructor() {
    super(...arguments), this.users = new Wg(this._client), this.serviceAccounts = new zg(this._client), this.apiKeys = new Mg(this._client), this.rateLimits = new Lg(this._client), this.modelPermissions = new Ig(this._client), this.hostedToolPermissions = new Fg(this._client), this.groups = new Hg(this._client), this.roles = new Rg(this._client), this.dataRetention = new Pg(this._client), this.spendAlerts = new Bg(this._client), this.certificates = new Ng(this._client);
  }
  create(e, t) {
    return this._client.post(`/organization/projects`, {
      body: e,
      ...t,
      __security: {
        adminAPIKeyAuth: !0
      }
    });
  }
  retrieve(e, t) {
    return this._client.get(R`/organization/projects/${e}`, {
      ...t,
      __security: {
        adminAPIKeyAuth: !0
      }
    });
  }
  update(e, t, n) {
    return this._client.post(R`/organization/projects/${e}`, {
      body: t,
      ...n,
      __security: {
        adminAPIKeyAuth: !0
      }
    });
  }
  list(e = {}, t) {
    return this._client.getAPIList(`/organization/projects`, Em, {
      query: e,
      ...t,
      __security: {
        adminAPIKeyAuth: !0
      }
    });
  }
  archive(e, t) {
    return this._client.post(R`/organization/projects/${e}/archive`, {
      ...t,
      __security: {
        adminAPIKeyAuth: !0
      }
    });
  }
};
Gg.Users = Wg, Gg.ServiceAccounts = zg, Gg.APIKeys = Mg, Gg.RateLimits = Lg, Gg.ModelPermissions = Ig, Gg.HostedToolPermissions = Fg, Gg.Groups = Hg, Gg.Roles = Rg, Gg.DataRetention = Pg, Gg.SpendAlerts = Bg, Gg.Certificates = Ng;
var Kg = class extends L {
    create(e, t, n) {
      return this._client.post(R`/organization/users/${e}/roles`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        user_id: r
      } = t;
      return this._client.get(R`/organization/users/${r}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/organization/users/${e}/roles`, Dm, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        user_id: r
      } = t;
      return this._client.delete(R`/organization/users/${r}/roles/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  qg = class extends L {
    constructor() {
      super(...arguments), this.roles = new Kg(this._client);
    }
    retrieve(e, t) {
      return this._client.get(R`/organization/users/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/organization/users/${e}`, {
        body: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/organization/users`, Em, {
        query: e,
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/organization/users/${e}`, {
        ...t,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  };
qg.Roles = Kg;
var Jg = class extends L {
  constructor() {
    super(...arguments), this.auditLogs = new Sg(this._client), this.adminAPIKeys = new xg(this._client), this.usage = new Og(this._client), this.invites = new Tg(this._client), this.users = new qg(this._client), this.groups = new jg(this._client), this.roles = new Eg(this._client), this.dataRetention = new wg(this._client), this.spendAlerts = new Dg(this._client), this.certificates = new Cg(this._client), this.projects = new Gg(this._client);
  }
};
Jg.AuditLogs = Sg, Jg.AdminAPIKeys = xg, Jg.Usage = Og, Jg.Invites = Tg, Jg.Users = qg, Jg.Groups = jg, Jg.Roles = Eg, Jg.DataRetention = wg, Jg.SpendAlerts = Dg, Jg.Certificates = Cg, Jg.Projects = Gg;
var Yg = class extends L {
  constructor() {
    super(...arguments), this.organization = new Jg(this._client);
  }
};
Yg.Organization = Jg;
var Xg = Symbol(`brand.privateNullableHeaders`);
function* Zg(e) {
  if (!e) return;
  if (Xg in e) {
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
  e instanceof Headers ? n = e.entries() : ap(e) ? n = e : (t = !0, n = Object.entries(e ?? {}));
  for (let e of n) {
    let n = e[0];
    if (typeof n != `string`) throw TypeError(`expected header name to be a string`);
    let r = ap(e[1]) ? e[1] : [e[1]],
      i = !1;
    for (let e of r) e !== void 0 && (t && !i && (i = !0, yield [n, null]), yield [n, e]);
  }
}
var z = e => {
    let t = new Headers(),
      n = new Set();
    for (let r of e) {
      let e = new Set();
      for (let [i, a] of Zg(r)) {
        let r = i.toLowerCase();
        e.has(r) || (t.delete(i), e.add(r)), a === null ? (t.delete(i), n.add(r)) : (t.append(i, a), n.delete(r));
      }
    }
    return {
      [Xg]: !0,
      values: t,
      nulls: n
    };
  },
  Qg = class extends L {
    create(e, t) {
      return this._client.post(`/audio/speech`, {
        body: e,
        ...t,
        headers: z([{
          Accept: `application/octet-stream`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        },
        __binaryResponse: !0
      });
    }
  },
  $g = class extends L {
    create(e, t) {
      return this._client.post(`/audio/transcriptions`, Im({
        body: e,
        ...t,
        stream: e.stream ?? !1,
        __metadata: {
          model: e.model
        },
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
  },
  e_ = class extends L {
    create(e, t) {
      return this._client.post(`/audio/translations`, Im({
        body: e,
        ...t,
        __metadata: {
          model: e.model
        },
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
  },
  t_ = class extends L {
    constructor() {
      super(...arguments), this.transcriptions = new $g(this._client), this.translations = new e_(this._client), this.speech = new Qg(this._client);
    }
  };
t_.Transcriptions = $g, t_.Translations = e_, t_.Speech = Qg;
var n_ = class extends L {
    create(e, t) {
      return this._client.post(`/batches`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/batches/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/batches`, Tm, {
        query: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    cancel(e, t) {
      return this._client.post(R`/batches/${e}/cancel`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  r_ = class extends L {
    create(e, t) {
      return this._client.post(`/assistants`, {
        body: e,
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/assistants/${e}`, {
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/assistants/${e}`, {
        body: t,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/assistants`, Tm, {
        query: e,
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/assistants/${e}`, {
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  i_ = class extends L {
    create(e, t) {
      return this._client.post(`/realtime/sessions`, {
        body: e,
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  a_ = class extends L {
    create(e, t) {
      return this._client.post(`/realtime/transcription_sessions`, {
        body: e,
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  o_ = class extends L {
    constructor() {
      super(...arguments), this.sessions = new i_(this._client), this.transcriptionSessions = new a_(this._client);
    }
  };
o_.Sessions = i_, o_.TranscriptionSessions = a_;
var s_ = class extends L {
    create(e, t) {
      return this._client.post(`/chatkit/sessions`, {
        body: e,
        ...t,
        headers: z([{
          "OpenAI-Beta": `chatkit_beta=v1`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    cancel(e, t) {
      return this._client.post(R`/chatkit/sessions/${e}/cancel`, {
        ...t,
        headers: z([{
          "OpenAI-Beta": `chatkit_beta=v1`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  c_ = class extends L {
    retrieve(e, t) {
      return this._client.get(R`/chatkit/threads/${e}`, {
        ...t,
        headers: z([{
          "OpenAI-Beta": `chatkit_beta=v1`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/chatkit/threads`, Em, {
        query: e,
        ...t,
        headers: z([{
          "OpenAI-Beta": `chatkit_beta=v1`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/chatkit/threads/${e}`, {
        ...t,
        headers: z([{
          "OpenAI-Beta": `chatkit_beta=v1`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    listItems(e, t = {}, n) {
      return this._client.getAPIList(R`/chatkit/threads/${e}/items`, Em, {
        query: t,
        ...n,
        headers: z([{
          "OpenAI-Beta": `chatkit_beta=v1`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  l_ = class extends L {
    constructor() {
      super(...arguments), this.sessions = new s_(this._client), this.threads = new c_(this._client);
    }
  };
l_.Sessions = s_, l_.Threads = c_;
var u_ = class extends L {
    create(e, t, n) {
      return this._client.post(R`/threads/${e}/messages`, {
        body: t,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        thread_id: r
      } = t;
      return this._client.get(R`/threads/${r}/messages/${e}`, {
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    update(e, t, n) {
      let {
        thread_id: r,
        ...i
      } = t;
      return this._client.post(R`/threads/${r}/messages/${e}`, {
        body: i,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/threads/${e}/messages`, Tm, {
        query: t,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        thread_id: r
      } = t;
      return this._client.delete(R`/threads/${r}/messages/${e}`, {
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  d_ = class extends L {
    retrieve(e, t, n) {
      let {
        thread_id: r,
        run_id: i,
        ...a
      } = t;
      return this._client.get(R`/threads/${r}/runs/${i}/steps/${e}`, {
        query: a,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e, t, n) {
      let {
        thread_id: r,
        ...i
      } = t;
      return this._client.getAPIList(R`/threads/${r}/runs/${e}/steps`, Tm, {
        query: i,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  f_ = e => {
    if (typeof Buffer < `u`) {
      let t = Buffer.from(e, `base64`);
      return Array.from(new Float32Array(t.buffer, t.byteOffset, t.length / Float32Array.BYTES_PER_ELEMENT));
    } else {
      let t = atob(e),
        n = t.length,
        r = new Uint8Array(n);
      for (let e = 0; e < n; e++) r[e] = t.charCodeAt(e);
      return Array.from(new Float32Array(r.buffer));
    }
  },
  p_ = e => {
    if (globalThis.process !== void 0) return globalThis.process.env?.[e]?.trim() || void 0;
    if (globalThis.Deno !== void 0) return globalThis.Deno.env?.get?.(e)?.trim() || void 0;
  },
  m_,
  h_,
  g_,
  __,
  v_,
  y_,
  b_,
  x_,
  S_,
  C_,
  w_,
  T_,
  E_,
  D_,
  O_,
  k_,
  A_,
  j_,
  M_,
  N_,
  P_,
  F_,
  I_,
  L_ = class extends Th {
    constructor() {
      super(...arguments), m_.add(this), g_.set(this, []), __.set(this, {}), v_.set(this, {}), y_.set(this, void 0), b_.set(this, void 0), x_.set(this, void 0), S_.set(this, void 0), C_.set(this, void 0), w_.set(this, void 0), T_.set(this, void 0), E_.set(this, void 0), D_.set(this, void 0);
    }
    [(g_ = new WeakMap(), __ = new WeakMap(), v_ = new WeakMap(), y_ = new WeakMap(), b_ = new WeakMap(), x_ = new WeakMap(), S_ = new WeakMap(), C_ = new WeakMap(), w_ = new WeakMap(), T_ = new WeakMap(), E_ = new WeakMap(), D_ = new WeakMap(), m_ = new WeakSet(), Symbol.asyncIterator)]() {
      let e = [],
        t = [],
        n = !1;
      return this.on(`event`, n => {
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
    static fromReadableStream(e) {
      let t = new h_();
      return t._run(() => t._fromReadableStream(e)), t;
    }
    async _fromReadableStream(e, t) {
      let n = t?.signal;
      n && (n.aborted && this.controller.abort(), n.addEventListener(`abort`, () => this.controller.abort())), this._connected();
      let r = fm.fromReadableStream(e, this.controller);
      for await (let e of r) F(this, m_, `m`, O_).call(this, e);
      if (r.controller.signal?.aborted) throw new Bf();
      return this._addRun(F(this, m_, `m`, k_).call(this));
    }
    toReadableStream() {
      return new fm(this[Symbol.asyncIterator].bind(this), this.controller).toReadableStream();
    }
    static createToolAssistantStream(e, t, n, r) {
      let i = new h_();
      return i._run(() => i._runToolAssistantStream(e, t, n, {
        ...r,
        headers: {
          ...r?.headers,
          "X-Stainless-Helper-Method": `stream`
        }
      })), i;
    }
    async _createToolAssistantStream(e, t, n, r) {
      let i = r?.signal;
      i && (i.aborted && this.controller.abort(), i.addEventListener(`abort`, () => this.controller.abort()));
      let a = {
          ...n,
          stream: !0
        },
        o = await e.submitToolOutputs(t, a, {
          ...r,
          signal: this.controller.signal
        });
      this._connected();
      for await (let e of o) F(this, m_, `m`, O_).call(this, e);
      if (o.controller.signal?.aborted) throw new Bf();
      return this._addRun(F(this, m_, `m`, k_).call(this));
    }
    static createThreadAssistantStream(e, t, n) {
      let r = new h_();
      return r._run(() => r._threadAssistantStream(e, t, {
        ...n,
        headers: {
          ...n?.headers,
          "X-Stainless-Helper-Method": `stream`
        }
      })), r;
    }
    static createAssistantStream(e, t, n, r) {
      let i = new h_();
      return i._run(() => i._runAssistantStream(e, t, n, {
        ...r,
        headers: {
          ...r?.headers,
          "X-Stainless-Helper-Method": `stream`
        }
      })), i;
    }
    currentEvent() {
      return F(this, T_, `f`);
    }
    currentRun() {
      return F(this, E_, `f`);
    }
    currentMessageSnapshot() {
      return F(this, y_, `f`);
    }
    currentRunStepSnapshot() {
      return F(this, D_, `f`);
    }
    async finalRunSteps() {
      return await this.done(), Object.values(F(this, __, `f`));
    }
    async finalMessages() {
      return await this.done(), Object.values(F(this, v_, `f`));
    }
    async finalRun() {
      if (await this.done(), !F(this, b_, `f`)) throw Error(`Final run was not received.`);
      return F(this, b_, `f`);
    }
    async _createThreadAssistantStream(e, t, n) {
      let r = n?.signal;
      r && (r.aborted && this.controller.abort(), r.addEventListener(`abort`, () => this.controller.abort()));
      let i = {
          ...t,
          stream: !0
        },
        a = await e.createAndRun(i, {
          ...n,
          signal: this.controller.signal
        });
      this._connected();
      for await (let e of a) F(this, m_, `m`, O_).call(this, e);
      if (a.controller.signal?.aborted) throw new Bf();
      return this._addRun(F(this, m_, `m`, k_).call(this));
    }
    async _createAssistantStream(e, t, n, r) {
      let i = r?.signal;
      i && (i.aborted && this.controller.abort(), i.addEventListener(`abort`, () => this.controller.abort()));
      let a = {
          ...n,
          stream: !0
        },
        o = await e.create(t, a, {
          ...r,
          signal: this.controller.signal
        });
      this._connected();
      for await (let e of o) F(this, m_, `m`, O_).call(this, e);
      if (o.controller.signal?.aborted) throw new Bf();
      return this._addRun(F(this, m_, `m`, k_).call(this));
    }
    static accumulateDelta(e, t) {
      for (let [n, r] of Object.entries(t)) {
        if (!e.hasOwnProperty(n)) {
          e[n] = r;
          continue;
        }
        let t = e[n];
        if (t == null) {
          e[n] = r;
          continue;
        }
        if (n === `index` || n === `type`) {
          e[n] = r;
          continue;
        }
        if (typeof t == `string` && typeof r == `string`) t += r;else if (typeof t == `number` && typeof r == `number`) t += r;else if (lp(t) && lp(r)) t = this.accumulateDelta(t, r);else if (Array.isArray(t) && Array.isArray(r)) {
          if (t.every(e => typeof e == `string` || typeof e == `number`)) {
            t.push(...r);
            continue;
          }
          for (let e of r) {
            if (!lp(e)) throw Error(`Expected array delta entry to be an object but got: ${e}`);
            let n = e.index;
            if (n == null) throw console.error(e), Error("Expected array delta entry to have an `index` property");
            if (typeof n != `number`) throw Error(`Expected array delta entry \`index\` property to be a number but got ${n}`);
            let r = t[n];
            r == null ? t.push(e) : t[n] = this.accumulateDelta(r, e);
          }
          continue;
        } else throw Error(`Unhandled record type: ${n}, deltaValue: ${r}, accValue: ${t}`);
        e[n] = t;
      }
      return e;
    }
    _addRun(e) {
      return e;
    }
    async _threadAssistantStream(e, t, n) {
      return await this._createThreadAssistantStream(t, e, n);
    }
    async _runAssistantStream(e, t, n, r) {
      return await this._createAssistantStream(t, e, n, r);
    }
    async _runToolAssistantStream(e, t, n, r) {
      return await this._createToolAssistantStream(t, e, n, r);
    }
  };
h_ = L_, O_ = function (e) {
  if (!this.ended) switch (P(this, T_, e, `f`), F(this, m_, `m`, M_).call(this, e), e.event) {
    case `thread.created`:
      break;
    case `thread.run.created`:
    case `thread.run.queued`:
    case `thread.run.in_progress`:
    case `thread.run.requires_action`:
    case `thread.run.completed`:
    case `thread.run.incomplete`:
    case `thread.run.failed`:
    case `thread.run.cancelling`:
    case `thread.run.cancelled`:
    case `thread.run.expired`:
      F(this, m_, `m`, I_).call(this, e);
      break;
    case `thread.run.step.created`:
    case `thread.run.step.in_progress`:
    case `thread.run.step.delta`:
    case `thread.run.step.completed`:
    case `thread.run.step.failed`:
    case `thread.run.step.cancelled`:
    case `thread.run.step.expired`:
      F(this, m_, `m`, j_).call(this, e);
      break;
    case `thread.message.created`:
    case `thread.message.in_progress`:
    case `thread.message.delta`:
    case `thread.message.completed`:
    case `thread.message.incomplete`:
      F(this, m_, `m`, A_).call(this, e);
      break;
    case `error`:
      throw Error(`Encountered an error event in event processing - errors should be processed earlier`);
    default:
  }
}, k_ = function () {
  if (this.ended) throw new I(`stream has ended, this shouldn't happen`);
  if (!F(this, b_, `f`)) throw Error(`Final run has not been received`);
  return F(this, b_, `f`);
}, A_ = function (e) {
  let [t, n] = F(this, m_, `m`, P_).call(this, e, F(this, y_, `f`));
  P(this, y_, t, `f`), F(this, v_, `f`)[t.id] = t;
  for (let e of n) {
    let n = t.content[e.index];
    n?.type == `text` && this._emit(`textCreated`, n.text);
  }
  switch (e.event) {
    case `thread.message.created`:
      this._emit(`messageCreated`, e.data);
      break;
    case `thread.message.in_progress`:
      break;
    case `thread.message.delta`:
      if (this._emit(`messageDelta`, e.data.delta, t), e.data.delta.content) for (let n of e.data.delta.content) {
        if (n.type == `text` && n.text) {
          let e = n.text,
            r = t.content[n.index];
          if (r && r.type == `text`) this._emit(`textDelta`, e, r.text);else throw Error(`The snapshot associated with this text delta is not text or missing`);
        }
        if (n.index != F(this, x_, `f`)) {
          if (F(this, S_, `f`)) switch (F(this, S_, `f`).type) {
            case `text`:
              this._emit(`textDone`, F(this, S_, `f`).text, F(this, y_, `f`));
              break;
            case `image_file`:
              this._emit(`imageFileDone`, F(this, S_, `f`).image_file, F(this, y_, `f`));
              break;
          }
          P(this, x_, n.index, `f`);
        }
        P(this, S_, t.content[n.index], `f`);
      }
      break;
    case `thread.message.completed`:
    case `thread.message.incomplete`:
      if (F(this, x_, `f`) !== void 0) {
        let t = e.data.content[F(this, x_, `f`)];
        if (t) switch (t.type) {
          case `image_file`:
            this._emit(`imageFileDone`, t.image_file, F(this, y_, `f`));
            break;
          case `text`:
            this._emit(`textDone`, t.text, F(this, y_, `f`));
            break;
        }
      }
      F(this, y_, `f`) && this._emit(`messageDone`, e.data), P(this, y_, void 0, `f`);
  }
}, j_ = function (e) {
  let t = F(this, m_, `m`, N_).call(this, e);
  switch (P(this, D_, t, `f`), e.event) {
    case `thread.run.step.created`:
      this._emit(`runStepCreated`, e.data);
      break;
    case `thread.run.step.delta`:
      let n = e.data.delta;
      if (n.step_details && n.step_details.type == `tool_calls` && n.step_details.tool_calls && t.step_details.type == `tool_calls`) for (let e of n.step_details.tool_calls) e.index == F(this, C_, `f`) ? this._emit(`toolCallDelta`, e, t.step_details.tool_calls[e.index]) : (F(this, w_, `f`) && this._emit(`toolCallDone`, F(this, w_, `f`)), P(this, C_, e.index, `f`), P(this, w_, t.step_details.tool_calls[e.index], `f`), F(this, w_, `f`) && this._emit(`toolCallCreated`, F(this, w_, `f`)));
      this._emit(`runStepDelta`, e.data.delta, t);
      break;
    case `thread.run.step.completed`:
    case `thread.run.step.failed`:
    case `thread.run.step.cancelled`:
    case `thread.run.step.expired`:
      P(this, D_, void 0, `f`), e.data.step_details.type == `tool_calls` && F(this, w_, `f`) && (this._emit(`toolCallDone`, F(this, w_, `f`)), P(this, w_, void 0, `f`)), this._emit(`runStepDone`, e.data, t);
      break;
    case `thread.run.step.in_progress`:
      break;
  }
}, M_ = function (e) {
  F(this, g_, `f`).push(e), this._emit(`event`, e);
}, N_ = function (e) {
  switch (e.event) {
    case `thread.run.step.created`:
      return F(this, __, `f`)[e.data.id] = e.data, e.data;
    case `thread.run.step.delta`:
      let t = F(this, __, `f`)[e.data.id];
      if (!t) throw Error(`Received a RunStepDelta before creation of a snapshot`);
      let n = e.data;
      if (n.delta) {
        let r = h_.accumulateDelta(t, n.delta);
        F(this, __, `f`)[e.data.id] = r;
      }
      return F(this, __, `f`)[e.data.id];
    case `thread.run.step.completed`:
    case `thread.run.step.failed`:
    case `thread.run.step.cancelled`:
    case `thread.run.step.expired`:
    case `thread.run.step.in_progress`:
      F(this, __, `f`)[e.data.id] = e.data;
      break;
  }
  if (F(this, __, `f`)[e.data.id]) return F(this, __, `f`)[e.data.id];
  throw Error(`No snapshot available`);
}, P_ = function (e, t) {
  let n = [];
  switch (e.event) {
    case `thread.message.created`:
      return [e.data, n];
    case `thread.message.delta`:
      if (!t) throw Error(`Received a delta with no existing snapshot (there should be one from message creation)`);
      let r = e.data;
      if (r.delta.content) for (let e of r.delta.content) if (e.index in t.content) {
        let n = t.content[e.index];
        t.content[e.index] = F(this, m_, `m`, F_).call(this, e, n);
      } else t.content[e.index] = e, n.push(e);
      return [t, n];
    case `thread.message.in_progress`:
    case `thread.message.completed`:
    case `thread.message.incomplete`:
      if (t) return [t, n];
      throw Error(`Received thread message event with no existing snapshot`);
  }
  throw Error(`Tried to accumulate a non-message event`);
}, F_ = function (e, t) {
  return h_.accumulateDelta(t, e);
}, I_ = function (e) {
  switch (P(this, E_, e.data, `f`), e.event) {
    case `thread.run.created`:
      break;
    case `thread.run.queued`:
      break;
    case `thread.run.in_progress`:
      break;
    case `thread.run.requires_action`:
    case `thread.run.cancelled`:
    case `thread.run.failed`:
    case `thread.run.completed`:
    case `thread.run.expired`:
    case `thread.run.incomplete`:
      P(this, b_, e.data, `f`), F(this, w_, `f`) && (this._emit(`toolCallDone`, F(this, w_, `f`)), P(this, w_, void 0, `f`));
      break;
    case `thread.run.cancelling`:
      break;
  }
};
var R_ = class extends L {
  constructor() {
    super(...arguments), this.steps = new d_(this._client);
  }
  create(e, t, n) {
    let {
      include: r,
      ...i
    } = t;
    return this._client.post(R`/threads/${e}/runs`, {
      query: {
        include: r
      },
      body: i,
      ...n,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, n?.headers]),
      stream: t.stream ?? !1,
      __synthesizeEventData: !0,
      __security: {
        bearerAuth: !0
      }
    });
  }
  retrieve(e, t, n) {
    let {
      thread_id: r
    } = t;
    return this._client.get(R`/threads/${r}/runs/${e}`, {
      ...n,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, n?.headers]),
      __security: {
        bearerAuth: !0
      }
    });
  }
  update(e, t, n) {
    let {
      thread_id: r,
      ...i
    } = t;
    return this._client.post(R`/threads/${r}/runs/${e}`, {
      body: i,
      ...n,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, n?.headers]),
      __security: {
        bearerAuth: !0
      }
    });
  }
  list(e, t = {}, n) {
    return this._client.getAPIList(R`/threads/${e}/runs`, Tm, {
      query: t,
      ...n,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, n?.headers]),
      __security: {
        bearerAuth: !0
      }
    });
  }
  cancel(e, t, n) {
    let {
      thread_id: r
    } = t;
    return this._client.post(R`/threads/${r}/runs/${e}/cancel`, {
      ...n,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, n?.headers]),
      __security: {
        bearerAuth: !0
      }
    });
  }
  async createAndPoll(e, t, n) {
    let r = await this.create(e, t, n);
    return await this.poll(r.id, {
      thread_id: e
    }, n);
  }
  createAndStream(e, t, n) {
    return L_.createAssistantStream(e, this._client.beta.threads.runs, t, n);
  }
  async poll(e, t, n) {
    let r = z([n?.headers, {
      "X-Stainless-Poll-Helper": `true`,
      "X-Stainless-Custom-Poll-Interval": n?.pollIntervalMs?.toString() ?? void 0
    }]);
    for (;;) {
      let {
        data: i,
        response: a
      } = await this.retrieve(e, t, {
        ...n,
        headers: {
          ...n?.headers,
          ...r
        }
      }).withResponse();
      switch (i.status) {
        case `queued`:
        case `in_progress`:
        case `cancelling`:
          let e = 5e3;
          if (n?.pollIntervalMs) e = n.pollIntervalMs;else {
            let t = a.headers.get(`openai-poll-after-ms`);
            if (t) {
              let n = parseInt(t);
              isNaN(n) || (e = n);
            }
          }
          await fp(e);
          break;
        case `requires_action`:
        case `incomplete`:
        case `cancelled`:
        case `completed`:
        case `failed`:
        case `expired`:
          return i;
      }
    }
  }
  stream(e, t, n) {
    return L_.createAssistantStream(e, this._client.beta.threads.runs, t, n);
  }
  submitToolOutputs(e, t, n) {
    let {
      thread_id: r,
      ...i
    } = t;
    return this._client.post(R`/threads/${r}/runs/${e}/submit_tool_outputs`, {
      body: i,
      ...n,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, n?.headers]),
      stream: t.stream ?? !1,
      __synthesizeEventData: !0,
      __security: {
        bearerAuth: !0
      }
    });
  }
  async submitToolOutputsAndPoll(e, t, n) {
    let r = await this.submitToolOutputs(e, t, n);
    return await this.poll(r.id, t, n);
  }
  submitToolOutputsStream(e, t, n) {
    return L_.createToolAssistantStream(e, this._client.beta.threads.runs, t, n);
  }
};
R_.Steps = d_;
var z_ = class extends L {
  constructor() {
    super(...arguments), this.runs = new R_(this._client), this.messages = new u_(this._client);
  }
  create(e = {}, t) {
    return this._client.post(`/threads`, {
      body: e,
      ...t,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, t?.headers]),
      __security: {
        bearerAuth: !0
      }
    });
  }
  retrieve(e, t) {
    return this._client.get(R`/threads/${e}`, {
      ...t,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, t?.headers]),
      __security: {
        bearerAuth: !0
      }
    });
  }
  update(e, t, n) {
    return this._client.post(R`/threads/${e}`, {
      body: t,
      ...n,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, n?.headers]),
      __security: {
        bearerAuth: !0
      }
    });
  }
  delete(e, t) {
    return this._client.delete(R`/threads/${e}`, {
      ...t,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, t?.headers]),
      __security: {
        bearerAuth: !0
      }
    });
  }
  createAndRun(e, t) {
    return this._client.post(`/threads/runs`, {
      body: e,
      ...t,
      headers: z([{
        "OpenAI-Beta": `assistants=v2`
      }, t?.headers]),
      stream: e.stream ?? !1,
      __synthesizeEventData: !0,
      __security: {
        bearerAuth: !0
      }
    });
  }
  async createAndRunPoll(e, t) {
    let n = await this.createAndRun(e, t);
    return await this.runs.poll(n.id, {
      thread_id: n.thread_id
    }, t);
  }
  createAndRunStream(e, t) {
    return L_.createThreadAssistantStream(e, this._client.beta.threads, t);
  }
};
z_.Runs = R_, z_.Messages = u_;
var B_ = class extends L {
  constructor() {
    super(...arguments), this.realtime = new o_(this._client), this.chatkit = new l_(this._client), this.assistants = new r_(this._client), this.threads = new z_(this._client);
  }
};
B_.Realtime = o_, B_.ChatKit = l_, B_.Assistants = r_, B_.Threads = z_;
var V_ = class extends L {
    create(e, t) {
      return this._client.post(`/completions`, {
        body: e,
        ...t,
        stream: e.stream ?? !1,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  H_ = class extends L {
    retrieve(e, t, n) {
      let {
        container_id: r
      } = t;
      return this._client.get(R`/containers/${r}/files/${e}/content`, {
        ...n,
        headers: z([{
          Accept: `application/binary`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        },
        __binaryResponse: !0
      });
    }
  },
  U_ = class extends L {
    constructor() {
      super(...arguments), this.content = new H_(this._client);
    }
    create(e, t, n) {
      return this._client.post(R`/containers/${e}/files`, Fm({
        body: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
    retrieve(e, t, n) {
      let {
        container_id: r
      } = t;
      return this._client.get(R`/containers/${r}/files/${e}`, {
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/containers/${e}/files`, Tm, {
        query: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        container_id: r
      } = t;
      return this._client.delete(R`/containers/${r}/files/${e}`, {
        ...n,
        headers: z([{
          Accept: `*/*`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  };
U_.Content = H_;
var W_ = class extends L {
  constructor() {
    super(...arguments), this.files = new U_(this._client);
  }
  create(e, t) {
    return this._client.post(`/containers`, {
      body: e,
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
  retrieve(e, t) {
    return this._client.get(R`/containers/${e}`, {
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
  list(e = {}, t) {
    return this._client.getAPIList(`/containers`, Tm, {
      query: e,
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
  delete(e, t) {
    return this._client.delete(R`/containers/${e}`, {
      ...t,
      headers: z([{
        Accept: `*/*`
      }, t?.headers]),
      __security: {
        bearerAuth: !0
      }
    });
  }
};
W_.Files = U_;
var G_ = class extends L {
    create(e, t, n) {
      let {
        include: r,
        ...i
      } = t;
      return this._client.post(R`/conversations/${e}/items`, {
        query: {
          include: r
        },
        body: i,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        conversation_id: r,
        ...i
      } = t;
      return this._client.get(R`/conversations/${r}/items/${e}`, {
        query: i,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/conversations/${e}/items`, Em, {
        query: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        conversation_id: r
      } = t;
      return this._client.delete(R`/conversations/${r}/items/${e}`, {
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  K_ = class extends L {
    constructor() {
      super(...arguments), this.items = new G_(this._client);
    }
    create(e = {}, t) {
      return this._client.post(`/conversations`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/conversations/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/conversations/${e}`, {
        body: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/conversations/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
  };
K_.Items = G_;
var q_ = class extends L {
    create(e, t) {
      let n = !!e.encoding_format,
        r = n ? e.encoding_format : `base64`;
      n && lm(this._client).debug(`embeddings/user defined encoding_format:`, e.encoding_format);
      let i = this._client.post(`/embeddings`, {
        body: {
          ...e,
          encoding_format: r
        },
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
      return n ? i : (lm(this._client).debug(`embeddings/decoding base64 embeddings from base64`), i._thenUnwrap(e => (e && e.data && e.data.forEach(e => {
        let t = e.embedding;
        e.embedding = f_(t);
      }), e)));
    }
  },
  J_ = class extends L {
    retrieve(e, t, n) {
      let {
        eval_id: r,
        run_id: i
      } = t;
      return this._client.get(R`/evals/${r}/runs/${i}/output_items/${e}`, {
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e, t, n) {
      let {
        eval_id: r,
        ...i
      } = t;
      return this._client.getAPIList(R`/evals/${r}/runs/${e}/output_items`, Tm, {
        query: i,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  Y_ = class extends L {
    constructor() {
      super(...arguments), this.outputItems = new J_(this._client);
    }
    create(e, t, n) {
      return this._client.post(R`/evals/${e}/runs`, {
        body: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        eval_id: r
      } = t;
      return this._client.get(R`/evals/${r}/runs/${e}`, {
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/evals/${e}/runs`, Tm, {
        query: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        eval_id: r
      } = t;
      return this._client.delete(R`/evals/${r}/runs/${e}`, {
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    cancel(e, t, n) {
      let {
        eval_id: r
      } = t;
      return this._client.post(R`/evals/${r}/runs/${e}`, {
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
  };
Y_.OutputItems = J_;
var X_ = class extends L {
  constructor() {
    super(...arguments), this.runs = new Y_(this._client);
  }
  create(e, t) {
    return this._client.post(`/evals`, {
      body: e,
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
  retrieve(e, t) {
    return this._client.get(R`/evals/${e}`, {
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
  update(e, t, n) {
    return this._client.post(R`/evals/${e}`, {
      body: t,
      ...n,
      __security: {
        bearerAuth: !0
      }
    });
  }
  list(e = {}, t) {
    return this._client.getAPIList(`/evals`, Tm, {
      query: e,
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
  delete(e, t) {
    return this._client.delete(R`/evals/${e}`, {
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
};
X_.Runs = Y_;
var Z_ = class extends L {
    create(e, t) {
      return this._client.post(`/files`, Im({
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
    retrieve(e, t) {
      return this._client.get(R`/files/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/files`, Tm, {
        query: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/files/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    content(e, t) {
      return this._client.get(R`/files/${e}/content`, {
        ...t,
        headers: z([{
          Accept: `application/binary`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        },
        __binaryResponse: !0
      });
    }
    async waitForProcessing(e, {
      pollInterval: t = 5e3,
      maxWait: n = 1800 * 1e3
    } = {}) {
      let r = new Set([`processed`, `error`, `deleted`]),
        i = Date.now(),
        a = await this.retrieve(e);
      for (; !a.status || !r.has(a.status);) if (await fp(t), a = await this.retrieve(e), Date.now() - i > n) throw new Hf({
        message: `Giving up on waiting for file ${e} to finish processing after ${n} milliseconds.`
      });
      return a;
    }
  },
  Q_ = class extends L {},
  $_ = class extends L {
    run(e, t) {
      return this._client.post(`/fine_tuning/alpha/graders/run`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    validate(e, t) {
      return this._client.post(`/fine_tuning/alpha/graders/validate`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  ev = class extends L {
    constructor() {
      super(...arguments), this.graders = new $_(this._client);
    }
  };
ev.Graders = $_;
var tv = class extends L {
    create(e, t, n) {
      return this._client.getAPIList(R`/fine_tuning/checkpoints/${e}/permissions`, wm, {
        body: t,
        method: `post`,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    retrieve(e, t = {}, n) {
      return this._client.get(R`/fine_tuning/checkpoints/${e}/permissions`, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/fine_tuning/checkpoints/${e}/permissions`, Em, {
        query: t,
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        fine_tuned_model_checkpoint: r
      } = t;
      return this._client.delete(R`/fine_tuning/checkpoints/${r}/permissions/${e}`, {
        ...n,
        __security: {
          adminAPIKeyAuth: !0
        }
      });
    }
  },
  nv = class extends L {
    constructor() {
      super(...arguments), this.permissions = new tv(this._client);
    }
  };
nv.Permissions = tv;
var rv = class extends L {
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/fine_tuning/jobs/${e}/checkpoints`, Tm, {
        query: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  iv = class extends L {
    constructor() {
      super(...arguments), this.checkpoints = new rv(this._client);
    }
    create(e, t) {
      return this._client.post(`/fine_tuning/jobs`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/fine_tuning/jobs/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/fine_tuning/jobs`, Tm, {
        query: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    cancel(e, t) {
      return this._client.post(R`/fine_tuning/jobs/${e}/cancel`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    listEvents(e, t = {}, n) {
      return this._client.getAPIList(R`/fine_tuning/jobs/${e}/events`, Tm, {
        query: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    pause(e, t) {
      return this._client.post(R`/fine_tuning/jobs/${e}/pause`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    resume(e, t) {
      return this._client.post(R`/fine_tuning/jobs/${e}/resume`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
  };
iv.Checkpoints = rv;
var av = class extends L {
  constructor() {
    super(...arguments), this.methods = new Q_(this._client), this.jobs = new iv(this._client), this.checkpoints = new nv(this._client), this.alpha = new ev(this._client);
  }
};
av.Methods = Q_, av.Jobs = iv, av.Checkpoints = nv, av.Alpha = ev;
var ov = class extends L {},
  sv = class extends L {
    constructor() {
      super(...arguments), this.graderModels = new ov(this._client);
    }
  };
sv.GraderModels = ov;
var cv = class extends L {
    createVariation(e, t) {
      return this._client.post(`/images/variations`, Im({
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
    edit(e, t) {
      return this._client.post(`/images/edits`, Im({
        body: e,
        ...t,
        stream: e.stream ?? !1,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
    generate(e, t) {
      return this._client.post(`/images/generations`, {
        body: e,
        ...t,
        stream: e.stream ?? !1,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  lv = class extends L {
    retrieve(e, t) {
      return this._client.get(R`/models/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e) {
      return this._client.getAPIList(`/models`, wm, {
        ...e,
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/models/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  uv = class extends L {
    create(e, t) {
      return this._client.post(`/moderations`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  dv = class extends L {
    accept(e, t, n) {
      return this._client.post(R`/realtime/calls/${e}/accept`, {
        body: t,
        ...n,
        headers: z([{
          Accept: `*/*`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    hangup(e, t) {
      return this._client.post(R`/realtime/calls/${e}/hangup`, {
        ...t,
        headers: z([{
          Accept: `*/*`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    refer(e, t, n) {
      return this._client.post(R`/realtime/calls/${e}/refer`, {
        body: t,
        ...n,
        headers: z([{
          Accept: `*/*`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    reject(e, t = {}, n) {
      return this._client.post(R`/realtime/calls/${e}/reject`, {
        body: t,
        ...n,
        headers: z([{
          Accept: `*/*`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  fv = class extends L {
    create(e, t) {
      return this._client.post(`/realtime/client_secrets`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  pv = class extends L {
    constructor() {
      super(...arguments), this.clientSecrets = new fv(this._client), this.calls = new dv(this._client);
    }
  };
pv.ClientSecrets = fv, pv.Calls = dv;
function mv(e, t) {
  return !t || !_v(t) ? {
    ...e,
    output_parsed: null,
    output: e.output.map(e => e.type === `function_call` ? {
      ...e,
      parsed_arguments: null
    } : e.type === `message` ? {
      ...e,
      content: e.content.map(e => ({
        ...e,
        parsed: null
      }))
    } : e)
  } : hv(e, t);
}
function hv(e, t) {
  let n = e.output.map(e => {
      if (e.type === `function_call`) return {
        ...e,
        parsed_arguments: bv(t, e)
      };
      if (e.type === `message`) {
        let n = e.content.map(e => e.type === `output_text` ? {
          ...e,
          parsed: gv(t, e.text)
        } : e);
        return {
          ...e,
          content: n
        };
      }
      return e;
    }),
    r = Object.assign({}, e, {
      output: n
    });
  return Object.getOwnPropertyDescriptor(e, `output_text`) || xv(r), Object.defineProperty(r, `output_parsed`, {
    enumerable: !0,
    get() {
      for (let e of r.output) if (e.type === `message`) {
        for (let t of e.content) if (t.type === `output_text` && t.parsed !== null) return t.parsed;
      }
      return null;
    }
  }), r;
}
function gv(e, t) {
  return e.text?.format?.type === `json_schema` ? `$parseRaw` in e.text?.format ? (e.text?.format).$parseRaw(t) : JSON.parse(t) : null;
}
function _v(e) {
  return !!eh(e.text?.format);
}
function vv(e) {
  return e?.$brand === `auto-parseable-tool`;
}
function yv(e, t) {
  return e.find(e => e.type === `function` && e.name === t);
}
function bv(e, t) {
  let n = yv(e.tools ?? [], t.name);
  return {
    ...t,
    ...t,
    parsed_arguments: vv(n) ? n.$parseRaw(t.arguments) : n?.strict ? JSON.parse(t.arguments) : null
  };
}
function xv(e) {
  let t = [];
  for (let n of e.output) if (n.type === `message`) for (let e of n.content) e.type === `output_text` && t.push(e.text);
  e.output_text = t.join(``);
}
var Sv,
  Cv,
  wv,
  Tv,
  Ev,
  Dv,
  Ov,
  kv,
  Av = class e extends Th {
    constructor(e) {
      super(), Sv.add(this), Cv.set(this, void 0), wv.set(this, void 0), Tv.set(this, void 0), P(this, Cv, e, `f`);
    }
    static createResponse(t, n, r) {
      let i = new e(n);
      return i._run(() => i._createOrRetrieveResponse(t, n, {
        ...r,
        headers: {
          ...r?.headers,
          "X-Stainless-Helper-Method": `stream`
        }
      })), i;
    }
    async _createOrRetrieveResponse(e, t, n) {
      let r = n?.signal;
      r && (r.aborted && this.controller.abort(), r.addEventListener(`abort`, () => this.controller.abort())), F(this, Sv, `m`, Ev).call(this);
      let i,
        a = null;
      `response_id` in t ? (i = await e.responses.retrieve(t.response_id, {
        stream: !0
      }, {
        ...n,
        signal: this.controller.signal,
        stream: !0
      }), a = t.starting_after ?? null) : i = await e.responses.create({
        ...t,
        stream: !0
      }, {
        ...n,
        signal: this.controller.signal
      }), this._connected();
      for await (let e of i) F(this, Sv, `m`, Dv).call(this, e, a);
      if (i.controller.signal?.aborted) throw new Bf();
      return F(this, Sv, `m`, Ov).call(this);
    }
    [(Cv = new WeakMap(), wv = new WeakMap(), Tv = new WeakMap(), Sv = new WeakSet(), Ev = function () {
      this.ended || P(this, wv, void 0, `f`);
    }, Dv = function (e, t) {
      if (this.ended) return;
      let n = (e, n) => {
          (t == null || n.sequence_number > t) && this._emit(e, n);
        },
        r = F(this, Sv, `m`, kv).call(this, e);
      switch (n(`event`, e), e.type) {
        case `response.output_text.delta`:
          {
            let t = r.output[e.output_index];
            if (!t) throw new I(`missing output at index ${e.output_index}`);
            if (t.type === `message`) {
              let r = t.content[e.content_index];
              if (!r) throw new I(`missing content at index ${e.content_index}`);
              if (r.type !== `output_text`) throw new I(`expected content to be 'output_text', got ${r.type}`);
              n(`response.output_text.delta`, {
                ...e,
                snapshot: r.text
              });
            }
            break;
          }
        case `response.function_call_arguments.delta`:
          {
            let t = r.output[e.output_index];
            if (!t) throw new I(`missing output at index ${e.output_index}`);
            t.type === `function_call` && n(`response.function_call_arguments.delta`, {
              ...e,
              snapshot: t.arguments
            });
            break;
          }
        default:
          n(e.type, e);
          break;
      }
    }, Ov = function () {
      if (this.ended) throw new I(`stream has ended, this shouldn't happen`);
      let e = F(this, wv, `f`);
      if (!e) throw new I(`request ended without sending any events`);
      P(this, wv, void 0, `f`);
      let t = jv(e, F(this, Cv, `f`));
      return P(this, Tv, t, `f`), t;
    }, kv = function (e) {
      let t = F(this, wv, `f`);
      if (!t) {
        if (e.type !== `response.created`) throw new I(`When snapshot hasn't been set yet, expected 'response.created' event, got ${e.type}`);
        return t = P(this, wv, e.response, `f`), t;
      }
      switch (e.type) {
        case `response.output_item.added`:
          t.output.push(e.item);
          break;
        case `response.content_part.added`:
          {
            let n = t.output[e.output_index];
            if (!n) throw new I(`missing output at index ${e.output_index}`);
            let r = n.type,
              i = e.part;
            r === `message` && i.type !== `reasoning_text` ? n.content.push(i) : r === `reasoning` && i.type === `reasoning_text` && (n.content ||= [], n.content.push(i));
            break;
          }
        case `response.output_text.delta`:
          {
            let n = t.output[e.output_index];
            if (!n) throw new I(`missing output at index ${e.output_index}`);
            if (n.type === `message`) {
              let t = n.content[e.content_index];
              if (!t) throw new I(`missing content at index ${e.content_index}`);
              if (t.type !== `output_text`) throw new I(`expected content to be 'output_text', got ${t.type}`);
              t.text += e.delta;
            }
            break;
          }
        case `response.function_call_arguments.delta`:
          {
            let n = t.output[e.output_index];
            if (!n) throw new I(`missing output at index ${e.output_index}`);
            n.type === `function_call` && (n.arguments += e.delta);
            break;
          }
        case `response.reasoning_text.delta`:
          {
            let n = t.output[e.output_index];
            if (!n) throw new I(`missing output at index ${e.output_index}`);
            if (n.type === `reasoning`) {
              let t = n.content?.[e.content_index];
              if (!t) throw new I(`missing content at index ${e.content_index}`);
              if (t.type !== `reasoning_text`) throw new I(`expected content to be 'reasoning_text', got ${t.type}`);
              t.text += e.delta;
            }
            break;
          }
        case `response.completed`:
          P(this, wv, e.response, `f`);
          break;
      }
      return t;
    }, Symbol.asyncIterator)]() {
      let e = [],
        t = [],
        n = !1;
      return this.on(`event`, n => {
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
    async finalResponse() {
      await this.done();
      let e = F(this, Tv, `f`);
      if (!e) throw new I(`stream ended without producing a ChatCompletion`);
      return e;
    }
  };
function jv(e, t) {
  return mv(e, t);
}
var Mv = class extends L {
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/responses/${e}/input_items`, Tm, {
        query: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  Nv = class extends L {
    count(e = {}, t) {
      return this._client.post(`/responses/input_tokens`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  Pv = class extends L {
    constructor() {
      super(...arguments), this.inputItems = new Mv(this._client), this.inputTokens = new Nv(this._client);
    }
    create(e, t) {
      return this._client.post(`/responses`, {
        body: e,
        ...t,
        stream: e.stream ?? !1,
        __security: {
          bearerAuth: !0
        }
      })._thenUnwrap(e => (`object` in e && e.object === `response` && xv(e), e));
    }
    retrieve(e, t = {}, n) {
      return this._client.get(R`/responses/${e}`, {
        query: t,
        ...n,
        stream: t?.stream ?? !1,
        __security: {
          bearerAuth: !0
        }
      })._thenUnwrap(e => (`object` in e && e.object === `response` && xv(e), e));
    }
    delete(e, t) {
      return this._client.delete(R`/responses/${e}`, {
        ...t,
        headers: z([{
          Accept: `*/*`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    parse(e, t) {
      return this._client.responses.create(e, t)._thenUnwrap(t => hv(t, e));
    }
    stream(e, t) {
      return Av.createResponse(this._client, e, t);
    }
    cancel(e, t) {
      return this._client.post(R`/responses/${e}/cancel`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    compact(e, t) {
      return this._client.post(`/responses/compact`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
  };
Pv.InputItems = Mv, Pv.InputTokens = Nv;
var Fv = class extends L {
    retrieve(e, t) {
      return this._client.get(R`/skills/${e}/content`, {
        ...t,
        headers: z([{
          Accept: `application/binary`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        },
        __binaryResponse: !0
      });
    }
  },
  Iv = class extends L {
    retrieve(e, t, n) {
      let {
        skill_id: r
      } = t;
      return this._client.get(R`/skills/${r}/versions/${e}/content`, {
        ...n,
        headers: z([{
          Accept: `application/binary`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        },
        __binaryResponse: !0
      });
    }
  },
  Lv = class extends L {
    constructor() {
      super(...arguments), this.content = new Iv(this._client);
    }
    create(e, t = {}, n) {
      return this._client.post(R`/skills/${e}/versions`, Fm({
        body: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
    retrieve(e, t, n) {
      let {
        skill_id: r
      } = t;
      return this._client.get(R`/skills/${r}/versions/${e}`, {
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/skills/${e}/versions`, Tm, {
        query: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        skill_id: r
      } = t;
      return this._client.delete(R`/skills/${r}/versions/${e}`, {
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
  };
Lv.Content = Iv;
var Rv = class extends L {
  constructor() {
    super(...arguments), this.content = new Fv(this._client), this.versions = new Lv(this._client);
  }
  create(e = {}, t) {
    return this._client.post(`/skills`, Fm({
      body: e,
      ...t,
      __security: {
        bearerAuth: !0
      }
    }, this._client));
  }
  retrieve(e, t) {
    return this._client.get(R`/skills/${e}`, {
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
  update(e, t, n) {
    return this._client.post(R`/skills/${e}`, {
      body: t,
      ...n,
      __security: {
        bearerAuth: !0
      }
    });
  }
  list(e = {}, t) {
    return this._client.getAPIList(`/skills`, Tm, {
      query: e,
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
  delete(e, t) {
    return this._client.delete(R`/skills/${e}`, {
      ...t,
      __security: {
        bearerAuth: !0
      }
    });
  }
};
Rv.Content = Fv, Rv.Versions = Lv;
var zv = class extends L {
    create(e, t, n) {
      return this._client.post(R`/uploads/${e}/parts`, Im({
        body: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
  },
  Bv = class extends L {
    constructor() {
      super(...arguments), this.parts = new zv(this._client);
    }
    create(e, t) {
      return this._client.post(`/uploads`, {
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    cancel(e, t) {
      return this._client.post(R`/uploads/${e}/cancel`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    complete(e, t, n) {
      return this._client.post(R`/uploads/${e}/complete`, {
        body: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      });
    }
  };
Bv.Parts = zv;
var Vv = async e => {
    let t = await Promise.allSettled(e),
      n = t.filter(e => e.status === `rejected`);
    if (n.length) {
      for (let e of n) console.error(e.reason);
      throw Error(`${n.length} promise(s) failed - see the above errors`);
    }
    let r = [];
    for (let e of t) e.status === `fulfilled` && r.push(e.value);
    return r;
  },
  Hv = class extends L {
    create(e, t, n) {
      return this._client.post(R`/vector_stores/${e}/file_batches`, {
        body: t,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        vector_store_id: r
      } = t;
      return this._client.get(R`/vector_stores/${r}/file_batches/${e}`, {
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    cancel(e, t, n) {
      let {
        vector_store_id: r
      } = t;
      return this._client.post(R`/vector_stores/${r}/file_batches/${e}/cancel`, {
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    async createAndPoll(e, t, n) {
      let r = await this.create(e, t);
      return await this.poll(e, r.id, n);
    }
    listFiles(e, t, n) {
      let {
        vector_store_id: r,
        ...i
      } = t;
      return this._client.getAPIList(R`/vector_stores/${r}/file_batches/${e}/files`, Tm, {
        query: i,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    async poll(e, t, n) {
      let r = z([n?.headers, {
        "X-Stainless-Poll-Helper": `true`,
        "X-Stainless-Custom-Poll-Interval": n?.pollIntervalMs?.toString() ?? void 0
      }]);
      for (;;) {
        let {
          data: i,
          response: a
        } = await this.retrieve(t, {
          vector_store_id: e
        }, {
          ...n,
          headers: r
        }).withResponse();
        switch (i.status) {
          case `in_progress`:
            let e = 5e3;
            if (n?.pollIntervalMs) e = n.pollIntervalMs;else {
              let t = a.headers.get(`openai-poll-after-ms`);
              if (t) {
                let n = parseInt(t);
                isNaN(n) || (e = n);
              }
            }
            await fp(e);
            break;
          case `failed`:
          case `cancelled`:
          case `completed`:
            return i;
        }
      }
    }
    async uploadAndPoll(e, {
      files: t,
      fileIds: n = []
    }, r) {
      if (t == null || t.length == 0) throw Error("No `files` provided to process. If you've already uploaded files you should use `.createAndPoll()` instead");
      let i = r?.maxConcurrency ?? 5,
        a = Math.min(i, t.length),
        o = this._client,
        s = t.values(),
        c = [...n];
      async function l(e) {
        for (let t of e) {
          let e = await o.files.create({
            file: t,
            purpose: `assistants`
          }, r);
          c.push(e.id);
        }
      }
      return await Vv(Array(a).fill(s).map(l)), await this.createAndPoll(e, {
        file_ids: c
      });
    }
  },
  Uv = class extends L {
    create(e, t, n) {
      return this._client.post(R`/vector_stores/${e}/files`, {
        body: t,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t, n) {
      let {
        vector_store_id: r
      } = t;
      return this._client.get(R`/vector_stores/${r}/files/${e}`, {
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    update(e, t, n) {
      let {
        vector_store_id: r,
        ...i
      } = t;
      return this._client.post(R`/vector_stores/${r}/files/${e}`, {
        body: i,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e, t = {}, n) {
      return this._client.getAPIList(R`/vector_stores/${e}/files`, Tm, {
        query: t,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t, n) {
      let {
        vector_store_id: r
      } = t;
      return this._client.delete(R`/vector_stores/${r}/files/${e}`, {
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    async createAndPoll(e, t, n) {
      let r = await this.create(e, t, n);
      return await this.poll(e, r.id, n);
    }
    async poll(e, t, n) {
      let r = z([n?.headers, {
        "X-Stainless-Poll-Helper": `true`,
        "X-Stainless-Custom-Poll-Interval": n?.pollIntervalMs?.toString() ?? void 0
      }]);
      for (;;) {
        let i = await this.retrieve(t, {
            vector_store_id: e
          }, {
            ...n,
            headers: r
          }).withResponse(),
          a = i.data;
        switch (a.status) {
          case `in_progress`:
            let e = 5e3;
            if (n?.pollIntervalMs) e = n.pollIntervalMs;else {
              let t = i.response.headers.get(`openai-poll-after-ms`);
              if (t) {
                let n = parseInt(t);
                isNaN(n) || (e = n);
              }
            }
            await fp(e);
            break;
          case `failed`:
          case `completed`:
            return a;
        }
      }
    }
    async upload(e, t, n) {
      let r = await this._client.files.create({
        file: t,
        purpose: `assistants`
      }, n);
      return this.create(e, {
        file_id: r.id
      }, n);
    }
    async uploadAndPoll(e, t, n) {
      let r = await this.upload(e, t, n);
      return await this.poll(e, r.id, n);
    }
    content(e, t, n) {
      let {
        vector_store_id: r
      } = t;
      return this._client.getAPIList(R`/vector_stores/${r}/files/${e}/content`, wm, {
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  },
  Wv = class extends L {
    constructor() {
      super(...arguments), this.files = new Uv(this._client), this.fileBatches = new Hv(this._client);
    }
    create(e, t) {
      return this._client.post(`/vector_stores`, {
        body: e,
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    retrieve(e, t) {
      return this._client.get(R`/vector_stores/${e}`, {
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    update(e, t, n) {
      return this._client.post(R`/vector_stores/${e}`, {
        body: t,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/vector_stores`, Tm, {
        query: e,
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/vector_stores/${e}`, {
        ...t,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, t?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
    search(e, t, n) {
      return this._client.getAPIList(R`/vector_stores/${e}/search`, wm, {
        body: t,
        method: `post`,
        ...n,
        headers: z([{
          "OpenAI-Beta": `assistants=v2`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        }
      });
    }
  };
Wv.Files = Uv, Wv.FileBatches = Hv;
var Gv = class extends L {
    create(e, t) {
      return this._client.post(`/videos`, Im({
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
    retrieve(e, t) {
      return this._client.get(R`/videos/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    list(e = {}, t) {
      return this._client.getAPIList(`/videos`, Em, {
        query: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    delete(e, t) {
      return this._client.delete(R`/videos/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    createCharacter(e, t) {
      return this._client.post(`/videos/characters`, Im({
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
    downloadContent(e, t = {}, n) {
      return this._client.get(R`/videos/${e}/content`, {
        query: t,
        ...n,
        headers: z([{
          Accept: `application/binary`
        }, n?.headers]),
        __security: {
          bearerAuth: !0
        },
        __binaryResponse: !0
      });
    }
    edit(e, t) {
      return this._client.post(`/videos/edits`, Im({
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
    extend(e, t) {
      return this._client.post(`/videos/extensions`, Im({
        body: e,
        ...t,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
    getCharacter(e, t) {
      return this._client.get(R`/videos/characters/${e}`, {
        ...t,
        __security: {
          bearerAuth: !0
        }
      });
    }
    remix(e, t, n) {
      return this._client.post(R`/videos/${e}/remix`, Fm({
        body: t,
        ...n,
        __security: {
          bearerAuth: !0
        }
      }, this._client));
    }
  },
  Kv,
  qv,
  Jv,
  Yv = class extends L {
    constructor() {
      super(...arguments), Kv.add(this);
    }
    async unwrap(e, t, n = this._client.webhookSecret, r = 300) {
      return await this.verifySignature(e, t, n, r), JSON.parse(e);
    }
    async verifySignature(e, t, n = this._client.webhookSecret, r = 300) {
      if (typeof crypto > `u` || typeof crypto.subtle.importKey != `function` || typeof crypto.subtle.verify != `function`) throw Error("Webhook signature verification is only supported when the `crypto` global is defined");
      F(this, Kv, `m`, qv).call(this, n);
      let i = z([t]).values,
        a = F(this, Kv, `m`, Jv).call(this, i, `webhook-signature`),
        o = F(this, Kv, `m`, Jv).call(this, i, `webhook-timestamp`),
        s = F(this, Kv, `m`, Jv).call(this, i, `webhook-id`),
        c = parseInt(o, 10);
      if (isNaN(c)) throw new $f(`Invalid webhook timestamp format`);
      let l = Math.floor(Date.now() / 1e3);
      if (l - c > r) throw new $f(`Webhook timestamp is too old`);
      if (c > l + r) throw new $f(`Webhook timestamp is too new`);
      let u = a.split(` `).map(e => e.startsWith(`v1,`) ? e.substring(3) : e),
        d = n.startsWith(`whsec_`) ? Buffer.from(n.replace(`whsec_`, ``), `base64`) : Buffer.from(n, `utf-8`),
        f = s ? `${s}.${o}.${e}` : `${o}.${e}`,
        p = await crypto.subtle.importKey(`raw`, d, {
          name: `HMAC`,
          hash: `SHA-256`
        }, !1, [`verify`]);
      for (let e of u) try {
        let t = Buffer.from(e, `base64`);
        if (await crypto.subtle.verify(`HMAC`, p, t, new TextEncoder().encode(f))) return;
      } catch {
        continue;
      }
      throw new $f(`The given webhook signature does not match the expected signature`);
    }
  };
Kv = new WeakSet(), qv = function (e) {
  if (typeof e != `string` || e.length === 0) throw Error(`The webhook secret must either be set using the env var, OPENAI_WEBHOOK_SECRET, on the client class, OpenAI({ webhookSecret: '123' }), or passed to this function`);
}, Jv = function (e, t) {
  if (!e) throw Error(`Headers are required`);
  let n = e.get(t);
  if (n == null) throw Error(`Missing required header: ${t}`);
  return n;
};
var Xv,
  Zv,
  Qv,
  $v,
  ey = `workload-identity-auth`,
  B = class {
    constructor({
      baseURL: e = p_(`OPENAI_BASE_URL`),
      apiKey: t = p_(`OPENAI_API_KEY`) ?? null,
      adminAPIKey: n = p_(`OPENAI_ADMIN_KEY`) ?? null,
      organization: r = p_(`OPENAI_ORG_ID`) ?? null,
      project: i = p_(`OPENAI_PROJECT_ID`) ?? null,
      webhookSecret: a = p_(`OPENAI_WEBHOOK_SECRET`) ?? null,
      workloadIdentity: o,
      ...s
    } = {}) {
      Xv.add(this), Qv.set(this, void 0), this.completions = new V_(this), this.chat = new bg(this), this.embeddings = new q_(this), this.files = new Z_(this), this.images = new cv(this), this.audio = new t_(this), this.moderations = new uv(this), this.models = new lv(this), this.fineTuning = new av(this), this.graders = new sv(this), this.vectorStores = new Wv(this), this.webhooks = new Yv(this), this.beta = new B_(this), this.batches = new n_(this), this.uploads = new Bv(this), this.admin = new Yg(this), this.responses = new Pv(this), this.realtime = new pv(this), this.conversations = new K_(this), this.evals = new X_(this), this.containers = new W_(this), this.skills = new Rv(this), this.videos = new Gv(this);
      let c = {
        apiKey: t,
        adminAPIKey: n,
        organization: r,
        project: i,
        webhookSecret: a,
        workloadIdentity: o,
        ...s,
        baseURL: e || `https://api.openai.com/v1`
      };
      if (t && o) throw new I("The `apiKey` and `workloadIdentity` options are mutually exclusive");
      if (!t && !n && !o) throw new I("Missing credentials. Please pass an `apiKey`, `workloadIdentity`, `adminAPIKey`, or set the `OPENAI_API_KEY` or `OPENAI_ADMIN_KEY` environment variable.");
      if (!c.dangerouslyAllowBrowser && mp()) throw new I(`It looks like you're running in a browser-like environment.

This is disabled by default, as it risks exposing your secret API credentials to attackers.
If you understand the risks and have appropriate mitigations in place,
you can set the \`dangerouslyAllowBrowser\` option to \`true\`, e.g.,

new OpenAI({ apiKey, dangerouslyAllowBrowser: true });

https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety
`);
      this.baseURL = c.baseURL, this.timeout = c.timeout ?? Zv.DEFAULT_TIMEOUT, this.logger = c.logger ?? console;
      let l = `warn`;
      this.logLevel = l, this.logLevel = im(c.logLevel, `ClientOptions.logLevel`, this) ?? im(p_(`OPENAI_LOG`), `process.env['OPENAI_LOG']`, this) ?? l, this.fetchOptions = c.fetchOptions, this.maxRetries = c.maxRetries ?? 2, this.fetch = c.fetch ?? Sp(), P(this, Qv, Dp, `f`);
      let u = p_(`OPENAI_CUSTOM_HEADERS`);
      if (u) {
        let e = {};
        for (let t of u.split(`
`)) {
          let n = t.indexOf(`:`);
          n >= 0 && (e[t.substring(0, n).trim()] = t.substring(n + 1).trim());
        }
        c.defaultHeaders = z([e, c.defaultHeaders]);
      }
      this._options = c, o && (this._workloadIdentityAuth = new Am(o, this.fetch)), this.apiKey = typeof t == `string` ? t : null, this.adminAPIKey = n, this.organization = r, this.project = i, this.webhookSecret = a;
    }
    withOptions(e) {
      return new this.constructor({
        ...this._options,
        baseURL: this.baseURL,
        maxRetries: this.maxRetries,
        timeout: this.timeout,
        logger: this.logger,
        logLevel: this.logLevel,
        fetch: this.fetch,
        fetchOptions: this.fetchOptions,
        apiKey: this._options.apiKey,
        adminAPIKey: this.adminAPIKey,
        workloadIdentity: this._options.workloadIdentity,
        organization: this.organization,
        project: this.project,
        webhookSecret: this.webhookSecret,
        ...e
      });
    }
    defaultQuery() {
      return this._options.defaultQuery;
    }
    validateHeaders({
      values: e,
      nulls: t
    }, n = {
      bearerAuth: !0,
      adminAPIKeyAuth: !0
    }) {
      if (!(e.get(`authorization`) || e.get(`api-key`)) && !(t.has(`authorization`) || t.has(`api-key`)) && !(this._workloadIdentityAuth && n.bearerAuth)) throw Error(`Could not resolve authentication method. Expected either apiKey or adminAPIKey to be set. Or for one of the "Authorization" or "api-key" headers to be explicitly omitted`);
    }
    async authHeaders(e, t = {
      bearerAuth: !0,
      adminAPIKeyAuth: !0
    }) {
      return z([t.bearerAuth ? await this.bearerAuth(e) : null, t.adminAPIKeyAuth ? await this.adminAPIKeyAuth(e) : null]);
    }
    async bearerAuth(e) {
      if (this._workloadIdentityAuth) return z([{
        Authorization: `Bearer ${await this._workloadIdentityAuth.getToken()}`
      }]);
      if (this.apiKey != null) return z([{
        Authorization: `Bearer ${this.apiKey}`
      }]);
    }
    async adminAPIKeyAuth(e) {
      if (this.adminAPIKey != null) return z([{
        Authorization: `Bearer ${this.adminAPIKey}`
      }]);
    }
    stringifyQuery(e) {
      return Kp(e);
    }
    getUserAgent() {
      return `${this.constructor.name}/JS ${pp}`;
    }
    defaultIdempotencyKey() {
      return `stainless-node-retry-${If()}`;
    }
    makeStatusError(e, t, n, r) {
      return zf.generate(e, t, n, r);
    }
    async _callApiKey() {
      let e = this._options.apiKey;
      if (typeof e != `function`) return !1;
      let t;
      try {
        t = await e();
      } catch (e) {
        throw e instanceof I ? e : new I(`Failed to get token from 'apiKey' function: ${e.message}`, {
          cause: e
        });
      }
      if (typeof t != `string` || !t) throw new I(`Expected 'apiKey' function argument to return a string but it returned ${t}`);
      return this.apiKey = t, !0;
    }
    buildURL(e, t, n) {
      let r = !F(this, Xv, `m`, $v).call(this) && n || this.baseURL,
        i = rp(e) ? new URL(e) : new URL(r + (r.endsWith(`/`) && e.startsWith(`/`) ? e.slice(1) : e)),
        a = this.defaultQuery(),
        o = Object.fromEntries(i.searchParams);
      return (!sp(a) || !sp(o)) && (t = {
        ...o,
        ...a,
        ...t
      }), typeof t == `object` && t && !Array.isArray(t) && (i.search = this.stringifyQuery(t)), i.toString();
    }
    async prepareOptions(e) {
      (e.__security ?? {
        bearerAuth: !0
      }).bearerAuth && (await this._callApiKey());
    }
    async prepareRequest(e, {
      url: t,
      options: n
    }) {}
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
      return new bm(this, this.makeRequest(e, t, void 0));
    }
    async makeRequest(e, t, n) {
      let r = await e,
        i = r.maxRetries ?? this.maxRetries;
      t ??= i, await this.prepareOptions(r);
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
      if (lm(this).debug(`[${c}] sending request`, um({
        retryOfRequestLogID: n,
        method: r.method,
        url: o,
        options: r,
        headers: a.headers
      })), r.signal?.aborted) throw new Bf();
      let d = r.__security ?? {
          bearerAuth: !0
        },
        f = new AbortController(),
        p = await this.fetchWithAuth(o, a, s, f, d).catch(Rf),
        m = Date.now();
      if (p instanceof globalThis.Error) {
        let e = `retrying, ${t} attempts remaining`;
        if (r.signal?.aborted) throw new Bf();
        let i = Lf(p) || /timed? ?out/i.test(String(p) + (`cause` in p ? String(p.cause) : ``));
        if (t) return lm(this).info(`[${c}] connection ${i ? `timed out` : `failed`} - ${e}`), lm(this).debug(`[${c}] connection ${i ? `timed out` : `failed`} (${e})`, um({
          retryOfRequestLogID: n,
          url: o,
          durationMs: m - u,
          message: p.message
        })), this.retryRequest(r, t, n ?? c);
        throw lm(this).info(`[${c}] connection ${i ? `timed out` : `failed`} - error; no more retries left`), lm(this).debug(`[${c}] connection ${i ? `timed out` : `failed`} (error; no more retries left)`, um({
          retryOfRequestLogID: n,
          url: o,
          durationMs: m - u,
          message: p.message
        })), p instanceof ep || p instanceof tp ? p : i ? new Hf() : new Vf({
          message: ty(p),
          cause: p
        });
      }
      let h = `[${c}${l}${[...p.headers.entries()].filter(([e]) => e === `x-request-id`).map(([e, t]) => `, ` + e + `: ` + JSON.stringify(t)).join(``)}] ${a.method} ${o} ${p.ok ? `succeeded` : `failed`} with status ${p.status} in ${m - u}ms`;
      if (!p.ok) {
        if (p.status === 401 && this._workloadIdentityAuth && d.bearerAuth && !r.__metadata?.hasStreamingBody && !r.__metadata?.workloadIdentityTokenRefreshed) return await Ep(p.body), this._workloadIdentityAuth.invalidateToken(), this.makeRequest({
          ...r,
          __metadata: {
            ...r.__metadata,
            workloadIdentityTokenRefreshed: !0
          }
        }, t, n ?? c);
        let e = await this.shouldRetry(p);
        if (t && e) {
          let e = `retrying, ${t} attempts remaining`;
          return await Ep(p.body), lm(this).info(`${h} - ${e}`), lm(this).debug(`[${c}] response error (${e})`, um({
            retryOfRequestLogID: n,
            url: p.url,
            status: p.status,
            headers: p.headers,
            durationMs: m - u
          })), this.retryRequest(r, t, n ?? c, p.headers);
        }
        let i = e ? `error; no more retries left` : `error; not retryable`;
        lm(this).info(`${h} - ${i}`);
        let a = await p.text().catch(e => Rf(e).message),
          o = dp(a),
          s = o ? void 0 : a;
        throw lm(this).debug(`[${c}] response error (${i})`, um({
          retryOfRequestLogID: n,
          url: p.url,
          status: p.status,
          headers: p.headers,
          message: s,
          durationMs: Date.now() - u
        })), this.makeStatusError(p.status, o, s, p.headers);
      }
      return lm(this).info(h), lm(this).debug(`[${c}] response start`, um({
        retryOfRequestLogID: n,
        url: p.url,
        status: p.status,
        headers: p.headers,
        durationMs: m - u
      })), {
        response: p,
        options: r,
        controller: f,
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
      return new Cm(this, n, e);
    }
    async fetchWithAuth(e, t, n, r, i = {
      bearerAuth: !0,
      adminAPIKeyAuth: !0
    }) {
      if (this._workloadIdentityAuth && i.bearerAuth) {
        let e = t.headers,
          n = e.get(`Authorization`);
        if (!n || n === `Bearer ${ey}`) {
          let t = await this._workloadIdentityAuth.getToken();
          e.set(`Authorization`, `Bearer ${t}`);
        }
      }
      return await this.fetchWithTimeout(e, t, n, r);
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
    async shouldRetry(e) {
      let t = e.headers.get(`x-should-retry`);
      return t === `true` ? !0 : t === `false` ? !1 : e.status === 408 || e.status === 409 || e.status === 429 || e.status >= 500;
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
      return await fp(i), this.makeRequest(e, t - 1, n);
    }
    calculateDefaultRetryTimeoutMillis(e, t) {
      let n = t - e;
      return Math.min(.5 * 2 ** n, 8) * (1 - Math.random() * .25) * 1e3;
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
        } = n,
        s = this.buildURL(i, a, o);
      `timeout` in n && up(`timeout`, n.timeout), n.timeout = n.timeout ?? this.timeout;
      let {
        bodyHeaders: c,
        body: l,
        isStreamingBody: u
      } = this.buildBody({
        options: n
      });
      return u && (e.__metadata = {
        ...e.__metadata,
        hasStreamingBody: !0
      }), {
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
      let a = z([i, {
        Accept: `application/json`,
        "User-Agent": this.getUserAgent(),
        "X-Stainless-Retry-Count": String(r),
        ...(e.timeout ? {
          "X-Stainless-Timeout": String(Math.trunc(e.timeout / 1e3))
        } : {}),
        ...xp(),
        "OpenAI-Organization": this.organization,
        "OpenAI-Project": this.project
      }, await this.authHeaders(e, e.__security ?? {
        bearerAuth: !0
      }), this._options.defaultHeaders, n, e.headers]);
      return this.validateHeaders(a, e.__security ?? {
        bearerAuth: !0
      }), a.values;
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
        body: void 0,
        isStreamingBody: !1
      };
      let n = z([t]),
        r = globalThis.ReadableStream !== void 0 && e instanceof globalThis.ReadableStream,
        i = !r && (typeof e == `string` || e instanceof ArrayBuffer || ArrayBuffer.isView(e) || globalThis.Blob !== void 0 && e instanceof globalThis.Blob || e instanceof URLSearchParams || e instanceof FormData);
      return ArrayBuffer.isView(e) || e instanceof ArrayBuffer || e instanceof DataView || typeof e == `string` && n.values.has(`content-type`) || globalThis.Blob && e instanceof globalThis.Blob || e instanceof FormData || e instanceof URLSearchParams || r ? {
        bodyHeaders: void 0,
        body: e,
        isStreamingBody: !i
      } : typeof e == `object` && (Symbol.asyncIterator in e || Symbol.iterator in e && `next` in e && typeof e.next == `function`) ? {
        bodyHeaders: void 0,
        body: wp(e),
        isStreamingBody: !0
      } : typeof e == `object` && n.values.get(`content-type`) === `application/x-www-form-urlencoded` ? {
        bodyHeaders: {
          "content-type": `application/x-www-form-urlencoded`
        },
        body: this.stringifyQuery(e),
        isStreamingBody: !1
      } : {
        ...F(this, Qv, `f`).call(this, {
          body: e,
          headers: n
        }),
        isStreamingBody: !1
      };
    }
  };
Zv = B, Qv = new WeakMap(), Xv = new WeakSet(), $v = function () {
  return this.baseURL !== `https://api.openai.com/v1`;
}, B.OpenAI = Zv, B.DEFAULT_TIMEOUT = 6e5, B.OpenAIError = I, B.APIError = zf, B.APIConnectionError = Vf, B.APIConnectionTimeoutError = Hf, B.APIUserAbortError = Bf, B.NotFoundError = Kf, B.ConflictError = qf, B.RateLimitError = Yf, B.BadRequestError = Uf, B.AuthenticationError = Wf, B.InternalServerError = Xf, B.PermissionDeniedError = Gf, B.UnprocessableEntityError = Jf, B.InvalidWebhookSignatureError = $f, B.toFile = qm, B.Completions = V_, B.Chat = bg, B.Embeddings = q_, B.Files = Z_, B.Images = cv, B.Audio = t_, B.Moderations = uv, B.Models = lv, B.FineTuning = av, B.Graders = sv, B.VectorStores = Wv, B.Webhooks = Yv, B.Beta = B_, B.Batches = n_, B.Uploads = Bv, B.Admin = Yg, B.Responses = Pv, B.Realtime = pv, B.Conversations = K_, B.Evals = X_, B.Containers = W_, B.Skills = Rv, B.Videos = Gv;
function ty(e) {
  if (ny(e)) return `Connection error. This may be caused by passing an undici dispatcher, such as ProxyAgent, that is incompatible with the fetch implementation. If you are using undici's ProxyAgent, pass the fetch implementation from the same undici package: import { fetch, ProxyAgent } from 'undici'; new OpenAI({ fetch, fetchOptions: { dispatcher: new ProxyAgent(...) } });`;
}
function ny(e) {
  let t = e;
  for (let e = 0; e < 8 && t && typeof t == `object`; e++) {
    let e = t;
    if (e.code === `UND_ERR_INVALID_ARG` && typeof e.message == `string` && e.message.includes(`invalid onRequestStart method`)) return !0;
    t = e.cause;
  }
  return !1;
}
export { I as OpenAIError, zf as APIError, Vf as APIConnectionError, Hf as APIConnectionTimeoutError, B as OpenAI };
