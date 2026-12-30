var navigationKeys = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Shift"]);
function isNavigationKey(e) {
  return navigationKeys.has(e);
}
function editableElement(e) {
  return e ? e.tagName === "INPUT" || e.tagName === "TEXTAREA" || e.isContentEditable === true : false;
}
function selectedText(e) {
  const t = (e ?? "").trim();
  return t.length > 0 ? t : null;
}
var languageKey = "sidepanel_language";
function asLanguage(e) {
  return e === "zh-CN" || e === "en" ? e : null;
}
function browserLanguage() {
  try {
    return chrome.i18n.getUILanguage().toLowerCase().startsWith("zh") ? "zh-CN" : "en";
  } catch {
    return "en";
  }
}
async function readLanguage() {
  try {
    return asLanguage((await chrome.storage.local.get(languageKey))[languageKey]) ?? browserLanguage();
  } catch {
    return browserLanguage();
  }
}
function onLanguageChange(e) {
  const t = (t, n) => {
    if (n !== "local" || !(languageKey in t)) return;
    const r = asLanguage(t[languageKey].newValue);
    if (r) {
      e(r);
    }
  };
  chrome.storage.onChanged.addListener(t);
  return () => chrome.storage.onChanged.removeListener(t);
}
var themeKey = "sidepanel_theme";
function asTheme(e) {
  return e === "light" || e === "dark" || e === "system" ? e : "system";
}
function effectiveTheme(e) {
  if (e !== "system") return e;
  try {
    return typeof window < "u" && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}
async function readTheme() {
  try {
    return asTheme((await chrome.storage.local.get(themeKey))[themeKey]);
  } catch {
    return "system";
  }
}
function onThemeChange(e) {
  const t = (t, n) => {
    if (!(n !== "local" || !(themeKey in t))) {
      e(asTheme(t[themeKey].newValue));
    }
  };
  chrome.storage.onChanged.addListener(t);
  return () => chrome.storage.onChanged.removeListener(t);
}
var toolbarLabels = {
  "zh-CN": {
    translate: "翻译",
    explain: "解释",
    pin: "问问 cert-x",
  },
  en: {
    translate: "Translate",
    explain: "Explain",
    pin: "Ask cert-x",
  },
};
function colorChannel(e) {
  return Math.min(255, Math.max(0, Math.round(e)));
}
function parseChannel(e) {
  if (e === undefined || e.trim() === "") return 1;
  const t = e.trim();
  const n = t.endsWith("%") ? Number.parseFloat(t) / 100 : Number.parseFloat(t);
  return Number.isFinite(n) ? n : 1;
}
function parseAlpha(e) {
  const t = e.trim();
  const n = t.endsWith("%") ? (Number.parseFloat(t) / 100) * 255 : Number.parseFloat(t);
  return Number.isFinite(n) ? colorChannel(n) : null;
}
function parseColor(e) {
  if (!e) return null;
  const t = e.trim().toLowerCase();
  if (!t || t === "transparent") return null;
  const n = t.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (n) {
    const e = n[1];
    const t =
      e.length <= 4
        ? e
            .split("")
            .map((e) => `${e}${e}`)
            .join("")
        : e;
    return t.length === 8 && Number.parseInt(t.slice(6, 8), 16) <= 2
      ? null
      : {
          red: Number.parseInt(t.slice(0, 2), 16),
          green: Number.parseInt(t.slice(2, 4), 16),
          blue: Number.parseInt(t.slice(4, 6), 16),
        };
  }
  const r = t.match(/^rgba?\((.*)\)$/i);
  if (!r) return null;
  const [i, a] = r[1].split("/").map((e) => e.trim());
  const o = i.includes(",");
  const s = i
    .split(o ? "," : /\s+/)
    .map((e) => e.trim())
    .filter(Boolean);
  if (s.length < 3 || parseChannel(a ?? (o ? s[3] : undefined)) <= 0.01) return null;
  const c = s.slice(0, 3).map(parseAlpha);
  return c.some((e) => e === null)
    ? null
    : {
        red: c[0],
        green: c[1],
        blue: c[2],
      };
}
function firstColor(e) {
  for (let t of e) {
    const e = parseColor(t);
    if (e) return e;
  }
  return null;
}
function trackSelection(e, t, n, r = {}) {
  let i = false;
  let a;
  let o;
  const s = (s) => {
    if (s.button !== 0 || o || r.shouldStart?.(s) === false) return;
    i = false;
    clearTimeout(a);
    s.preventDefault();
    const c = t.getBoundingClientRect();
    const l = s.clientX;
    const u = s.clientY;
    const d = Math.max(8, window.innerWidth - c.width - 8);
    const f = Math.max(8, window.innerHeight - c.height - 8);
    let p = false;
    let m = 0;
    let h = 0;
    let g;
    const _ = () => {
      g = undefined;
      t.style.translate = `${m}px ${h}px`;
    };
    const v = (n) => {
      if (!(y && n.pointerId !== s.pointerId)) {
        if (!p) {
          if (Math.hypot(n.clientX - l, n.clientY - u) < (r.threshold ?? 0)) return;
          p = true;
          r.onStart?.();
          if (y)
            try {
              e.setPointerCapture?.(s.pointerId);
            } catch {}
          t.style.willChange = "translate";
          t.classList.add("dragging");
          e.style.cursor = "grabbing";
        }
        n.stopImmediatePropagation();
        m = Math.max(8, Math.min(c.left + n.clientX - l, d)) - c.left;
        h = Math.max(8, Math.min(c.top + n.clientY - u, f)) - c.top;
        if (g === undefined) {
          g = requestAnimationFrame(_);
        }
      }
    };
    const y = s.type === "pointerdown";
    const b = y ? "pointermove" : "mousemove";
    const x = y ? "pointerup" : "mouseup";
    const S = e.getRootNode();
    const C = () => {
      if (g !== undefined) {
        cancelAnimationFrame(g);
      }
      window.removeEventListener(b, v, true);
      window.removeEventListener(x, w, true);
      window.removeEventListener("pointercancel", w, true);
      window.removeEventListener("blur", w);
      S.removeEventListener(x, w);
      S.removeEventListener("pointercancel", w);
      S.removeEventListener("lostpointercapture", w);
      t.style.translate = "";
      t.style.willChange = "";
      t.classList.remove("dragging");
      if (y) {
        const t = s.pointerId;
        if (e.hasPointerCapture?.(t)) {
          e.releasePointerCapture(t);
        }
      }
      if (p) {
        r.onEnd?.();
      }
      e.style.cursor = "";
      o = undefined;
    };
    const w = () => {
      if (o) {
        C();
        if (p) {
          i = true;
          a = setTimeout(() => {
            i = false;
          }, 0);
          n(c.left + m, c.top + h);
        }
      }
    };
    o = C;
    window.addEventListener(b, v, true);
    window.addEventListener(x, w, true);
    window.addEventListener("pointercancel", w, true);
    window.addEventListener("blur", w);
    S.addEventListener(x, w);
    S.addEventListener("pointercancel", w);
    S.addEventListener("lostpointercapture", w);
  };
  const c = (e) => {
    if (!(!i || e.detail === 0)) {
      i = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  e.addEventListener("click", c, true);
  e.style.touchAction = "none";
  e.addEventListener("pointerdown", s);
  e.addEventListener("mousedown", s);
  return () => {
    o?.();
    clearTimeout(a);
    e.removeEventListener("click", c, true);
    e.removeEventListener("pointerdown", s);
    e.removeEventListener("mousedown", s);
  };
}
function isolateEvents(e, t) {
  const n = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "focusin", "focusout"];
  const r = (e) => e.stopPropagation();
  for (let t of n) e.addEventListener(t, r);
  let i = false;
  const a = (n) => {
    if (i || !n.isTrusted || !t || !n.composedPath().includes(e)) return;
    const r = n;
    const a =
      n.composedPath().find((n) => n instanceof Element && n !== e && t.contains(n)) ??
      (n.type === "click" && r.detail === 0 ? t.activeElement : null) ??
      t.elementFromPoint?.(r.clientX, r.clientY);
    if (!(a instanceof Element)) return;
    n.stopImmediatePropagation();
    const o = {
      bubbles: true,
      cancelable: n.cancelable,
      composed: false,
      clientX: r.clientX,
      clientY: r.clientY,
      screenX: r.screenX,
      screenY: r.screenY,
      button: r.button,
      buttons: r.buttons,
      detail: r.detail,
      ctrlKey: r.ctrlKey,
      altKey: r.altKey,
      shiftKey: r.shiftKey,
      metaKey: r.metaKey,
    };
    const s =
      n instanceof PointerEvent
        ? new PointerEvent(n.type, {
            ...o,
            pointerId: n.pointerId,
            pointerType: n.pointerType,
            isPrimary: n.isPrimary,
            pressure: n.pressure,
          })
        : new MouseEvent(n.type, o);
    i = true;
    try {
      a.dispatchEvent(s);
    } finally {
      i = false;
    }
    if (s.defaultPrevented) {
      n.preventDefault();
    }
  };
  const o = ["pointerdown", "pointerup", "mousedown", "mouseup", "click"];
  for (let e of o) window.addEventListener(e, a, true);
  const s = (t) => {
    if (e.isConnected && t.relatedTarget === e) {
      t.stopPropagation();
    }
  };
  const c = e.ownerDocument.documentElement;
  c.addEventListener("focusout", s);
  return () => {
    for (let t of n) e.removeEventListener(t, r);
    for (let e of o) window.removeEventListener(e, a, true);
    c.removeEventListener("focusout", s);
  };
}
var logoSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M11 2H13V3H11V2Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M10 3H11V4H10V3Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M9 4H10V6H9V4Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M8 6H9V8H8V6Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M11.5 7H12.5V14H11.5V7Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M11.5 16H12.5V18H11.5V16Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M11.5 16.5V17.5H11V16.5H11.5Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M13 16.5V17.5H12.5V16.5H13Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M7 8H8V10H7V8Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M6 10H7V12H6V10Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M5 12H6V14H5V12Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M18 12H19V14H18V12Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M19 14H20V16H19V14Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M4 14H5V16H4V14Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M3 16H4V18H3V16Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M2 18H3V19H2V18Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M3 19H4V20H3V19Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M20 19H21V20H20V19Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M21 18H22V19H21V18Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M4 20H20V21H4V20Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M20 16H21V18H20V16Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M14 4H15V6H14V4Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M15 6H16V8H15V6Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M16 8H17V10H16V8Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M17 10H18V12H17V10Z" fill="currentColor" fill-opacity="0.45"/>
<path d="M13 3H14V4H13V3Z" fill="currentColor" fill-opacity="0.45"/>
</svg>
`;
var actionSvg = `<svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ka-g0" x1="38.8001" y1="33.0086" x2="25.6404" y2="23.5806" gradientUnits="userSpaceOnUse">
      <stop stop-color="#9EF7FF" stop-opacity="0.2"/>
      <stop offset="1" stop-color="#79D4FF" stop-opacity="0.2"/>
    </linearGradient>
    <linearGradient id="ka-g1" x1="22.4984" y1="23.9939" x2="29.0903" y2="0.580508" gradientUnits="userSpaceOnUse">
      <stop stop-color="#8CBAFF" stop-opacity="0.2"/>
      <stop offset="1" stop-color="#C0A0FF" stop-opacity="0.2"/>
    </linearGradient>
    <linearGradient id="ka-g2" x1="19.0224" y1="23.7554" x2="41.1093" y2="8.99934" gradientUnits="userSpaceOnUse">
      <stop stop-color="white" stop-opacity="0.2"/>
      <stop offset="1" stop-color="#93B7FF" stop-opacity="0.2"/>
    </linearGradient>
    <linearGradient id="ka-g3" x1="1.80421e-06" y1="41.6" x2="37.6158" y2="-3.12" gradientUnits="userSpaceOnUse">
      <stop stop-color="#2389FF"/>
      <stop offset="0.511533" stop-color="#2389FF"/>
      <stop offset="1" stop-color="#2389FF"/>
    </linearGradient>
    <radialGradient id="ka-g4" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(19.24 16.8981) scale(19.4762)">
      <stop stop-color="#117DFB"/>
      <stop offset="0.759254" stop-color="#449BFF"/>
      <stop offset="1" stop-color="#77B6FF"/>
    </radialGradient>
  </defs>
  <!-- v0: cyan sheen, rotated -0.73deg about its box center -->
  <g transform="translate(26.2656 25.9656) rotate(-0.73) translate(-20.5682 -20.7999)">
    <path d="M20.5682 0C31.9277 0 41.1364 9.31244 41.1364 20.7999C41.1364 32.2874 31.9277 41.5999 20.5682 41.5999C9.20871 41.5999 0 32.2874 0 20.7999C0 9.31244 9.20871 0 20.5682 0Z" fill="url(#ka-g0)"/>
  </g>
  <!-- v1: violet sheen -->
  <g transform="translate(3.4896 1.392)">
    <path d="M21.255 0C32.9938 0 42.51 9.64714 42.51 21.5475C42.51 33.4479 32.9938 43.095 21.255 43.095C9.51619 43.095 0 33.4479 0 21.5475C0 9.64714 9.51619 0 21.255 0Z" fill="url(#ka-g1)"/>
  </g>
  <!-- v2: white-blue sheen, rotated 172.44deg about its box center -->
  <g transform="translate(23.772 25.0152) rotate(172.44) translate(-22.1649 -21.2874)">
    <path d="M22.1649 0C34.4063 0 44.3299 9.5307 44.3299 21.2874C44.3299 33.0442 34.4063 42.5749 22.1649 42.5749C9.92359 42.5749 0 33.0442 0 21.2874C0 9.5307 9.92359 0 22.1649 0Z" fill="url(#ka-g2)"/>
  </g>
  <!-- v3: flat base sphere -->
  <g transform="translate(5.3088 5.0928)">
    <path d="M19.24 0C29.866 0 38.48 8.61405 38.48 19.24C38.48 29.866 29.866 38.48 19.24 38.48C8.61405 38.48 0 29.866 0 19.24C0 8.61405 8.61405 0 19.24 0Z" fill="url(#ka-g3)"/>
  </g>
  <!-- v4: radial sphere -->
  <g transform="translate(5.3088 5.0928)">
    <path d="M19.24 0C29.866 0 38.48 8.61405 38.48 19.24C38.48 29.866 29.866 38.48 19.24 38.48C8.61405 38.48 0 29.866 0 19.24C0 8.61405 8.61405 0 19.24 0Z" fill="url(#ka-g4)"/>
  </g>
  <!-- v5: left eye, rotated -7.82deg -->
  <g transform="translate(24.8952 18.5064) rotate(-7.82) translate(-2.43444 -4.51751)" style="mix-blend-mode:luminosity">
    <path d="M0 2.45395C0 1.09867 1.08993 0 2.43444 0C3.77894 0 4.86887 1.09867 4.86887 2.45395V6.58106C4.86887 7.93633 3.77894 9.03501 2.43444 9.03501C1.08993 9.03501 0 7.93633 0 6.58106V2.45395Z" fill="white"/>
  </g>
  <!-- v6: right eye, rotated -7.82deg -->
  <g transform="translate(34.7616 17.1528) rotate(-7.82) translate(-2.191 -4.29165)" style="mix-blend-mode:luminosity">
    <path d="M0 2.33126C0 1.04374 0.980941 0 2.191 0C3.40106 0 4.382 1.04374 4.382 2.33126V6.25202C4.382 7.53955 3.40106 8.58329 2.191 8.58329C0.980941 8.58329 0 7.53955 0 6.25202V2.33126Z" fill="white"/>
  </g>
</svg>
`;
function findMathEnd(e, t, n) {
  let r = 0;
  for (let i = t; i < e.length; i++) {
    if (r <= 0 && e.startsWith(n, i))
      return {
        end: i + n.length,
        closed: true,
      };
    if (e[i] === "\\") {
      i++;
    } else {
      if (e[i] === "{") {
        r++;
      } else {
        if (e[i] === "}") {
          r--;
        }
      }
    }
  }
  const i = /\n[ \t]*\n|\n(?= {0,3}(?:#{1,6}(?:[ \t]|$)|>|[-+*][ \t]|\d+[.)][ \t]|`{3,}|~{3,}))/u.exec(
    e.slice(t)
  );
  return {
    end: i ? t + i.index : e.length,
    closed: false,
  };
}
function splitParagraphs(e) {
  const t = e.split(`
`);
  const n = [];
  let r = [];
  let i = 0;
  let a = false;
  let o = "";
  let s = 0;
  let c = false;
  let l = null;
  let u = 0;
  const d = () => {
    if (r.length > 0) {
      n.push(
        r.join(`
`)
      );
      r = [];
    }
    i = 0;
  };
  for (let n of t) {
    const t = u;
    u += n.length + 1;
    if (l && t >= l.end) {
      if (!l.closed) {
        d();
      }
      l = null;
    }
    if (/^\s*$/.test(n)) {
      i += 1;
      continue;
    }
    if (i > 0)
      if (!a && !c && !l && !/^[ \t]/.test(n)) d();
      else {
        for (let e = 0; e < i; e++) r.push("");
        i = 0;
      }
    const f = !c && !l ? n.match(/^\s{0,3}(`{3,}|~{3,})/) : null;
    if (f) {
      if (a) {
        if (f[1][0] === o && f[1].length >= s && /^[ \t]*$/.test(n.slice(f[0].length))) {
          a = false;
        }
      } else {
        a = true;
        o = f[1][0];
        s = f[1].length;
      }
    }
    if (!a && !l) {
      const r = !c && n.match(/^ {0,3}(\\\[|\$\$)/);
      if (r) l = findMathEnd(e, t + r[0].length, r[1] === "$$" ? "$$" : "\\]");
      else {
        const e = n.replace(/`[^`\n]*`/g, "").match(/(?<!\\)\$\$/g);
        if (e && e.length % 2 == 1) {
          c = !c;
        }
      }
    }
    r.push(n);
  }
  d();
  return n;
}
