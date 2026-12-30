var cardLogo = logoSvg.replace(/>\s+</g, "><").trim();
var cardCloseIcon = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
var cardActionIcon = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
var cardSendIcon = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function splitParagraph(e, t) {
  let n = "";
  const r = () => {
    if (n) {
      e.append(n);
    }
    n = "";
  };
  for (let i = 0; i < t.length;) {
    if (t[i] === "\\" && /[\\*`]/.test(t[i + 1] ?? "")) {
      n += t[i + 1];
      i += 2;
      continue;
    }
    const a = readInlineCode(t, i);
    if (a) {
      r();
      if (a.closed) {
        const t = document.createElement("code");
        t.textContent = a.text;
        e.append(t);
      } else e.append(a.text);
      i += a.length;
      continue;
    }
    if (t.startsWith("**", i)) {
      let n = i + 2;
      for (; n < t.length && !t.startsWith("**", n);)
        if (t[n] === "\\") {
          n += 2;
        } else {
          n += readInlineCode(t, n)?.length ?? 1;
        }
      if (n < t.length) {
        r();
        const a = document.createElement("strong");
        splitParagraph(a, t.slice(i + 2, n));
        e.append(a);
        i = n + 2;
      } else i += 2;
      continue;
    }
    n += t[i++];
  }
  r();
}
function splitText(e, t) {
  const n = [];
  let r = null;
  let i = null;
  for (let e of t.split(`
`)) {
    const t = /^(\s*)[-*•]\s+(.*)$/.exec(e);
    if (t) {
      i = null;
      const e = document.createElement("li");
      splitParagraph(e, t[2] ?? "");
      const a = (t[1] ?? "").length >= 2 ? r?.lastElementChild : null;
      if (a) {
        let t = a.querySelector(":scope > ul");
        if (!t) {
          t = document.createElement("ul");
          a.append(t);
        }
        t.append(e);
      } else {
        if (!r) {
          r = document.createElement("ul");
          n.push(r);
        }
        r.append(e);
      }
      continue;
    }
    r = null;
    if (e.trim() === "") {
      i = null;
      continue;
    }
    if (i) {
      i.append(document.createElement("br"));
    } else {
      i = document.createElement("p");
      n.push(i);
    }
    splitParagraph(i, e);
  }
  e.replaceChildren(...n);
}
var actionAsset = `data:image/svg+xml,${encodeURIComponent(actionSvg)}`;
var palettes = {
  light: {
    bg: "#ffffff",
    line: "rgba(0, 0, 0, 0.08)",
    text: "rgba(0, 0, 0, 0.9)",
    mid: "rgba(0, 0, 0, 0.6)",
    dim: "rgba(0, 0, 0, 0.45)",
    "line-strong": "rgba(0, 0, 0, 0.25)",
    "fill-1": "rgba(0, 0, 0, 0.03)",
    "fill-2": "rgba(0, 0, 0, 0.05)",
    "fill-3": "rgba(0, 0, 0, 0.15)",
    accent: "rgba(0, 0, 0, 0.9)",
    "accent-hover": "rgba(37, 37, 37, 1)",
    "accent-ink": "#ffffff",
    error: "#ff3849",
    shadow: "0 1px 2px rgba(0, 0, 0, 0.05), 0 4px 12px rgba(0, 0, 0, 0.08), 0 12px 28px rgba(0, 0, 0, 0.1)",
  },
  dark: {
    bg: "#292929",
    line: "rgba(255, 255, 255, 0.1)",
    text: "rgba(255, 255, 255, 0.84)",
    mid: "rgba(255, 255, 255, 0.56)",
    dim: "rgba(255, 255, 255, 0.42)",
    "line-strong": "rgba(255, 255, 255, 0.25)",
    "fill-1": "rgba(255, 255, 255, 0.06)",
    "fill-2": "rgba(255, 255, 255, 0.1)",
    "fill-3": "rgba(255, 255, 255, 0.18)",
    accent: "rgba(255, 255, 255, 0.84)",
    "accent-hover": "#ffffff",
    "accent-ink": "rgba(0, 0, 0, 0.9)",
    error: "#ff4756",
    shadow: "0 1px 2px rgba(0, 0, 0, 0.3), 0 4px 12px rgba(0, 0, 0, 0.35), 0 12px 28px rgba(0, 0, 0, 0.4)",
  },
};
function cssVariables(e) {
  return Object.entries(e)
    .map(([e, t]) => `--${e}: ${t};`)
    .join(" ");
}
var fontFamily = `"PingFang SC", -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans GB", "Microsoft YaHei", Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
var transition = "0.2s";
var fadeDuration = "150ms";
var normalWidth = 480;
var paddingX = 20;
var paddingY = 20;
var lineHeight = 24;
var maxLines = 8;
var inputGap = 12;
var inputHeight = 44;
var bottomPadding = 16;
var maxCardHeight = paddingY + maxLines * lineHeight + inputGap + inputHeight + bottomPadding;
var viewportMargin = 8;
var cardWidth = 560;
var cardHeight = maxCardHeight;
var minHeight = paddingY + lineHeight + inputGap + inputHeight + bottomPadding;
function cardPosition(e, t, n, r) {
  const i = (e, t, n) => Math.min(Math.max(e, t), Math.max(t, n));
  return {
    width: e === "s" ? t.width : i(t.width + n.x, Math.min(240, t.width), r.width),
    height: e === "e" ? t.height : i(t.height + n.y, Math.min(minHeight, t.height), r.height),
  };
}
function keepInViewport(e, t, n) {
  const r = (e, t, n) => Math.max(Math.min(e, t), Math.min(n, e));
  const i = (e, t) => Math.max(viewportMargin, Math.min(e, t));
  const a = r(e.width, t.width - 2 * viewportMargin, 240);
  const o = e.height === null ? null : r(e.height, t.height - 2 * viewportMargin, minHeight);
  let s = null;
  const c = () => o ?? (s ??= n(a));
  const l = e.bottom == null ? e.top : e.bottom - c();
  return {
    left: i(e.left, t.width - viewportMargin - a),
    top: i(l, t.height - viewportMargin - c()),
    width: a,
    height: o,
  };
}
function viewportSize() {
  const e = document.compatMode === "CSS1Compat" ? document.documentElement : null;
  return {
    width: e?.clientWidth || window.innerWidth,
    height: e?.clientHeight || window.innerHeight,
  };
}
var transitionMs = 200;
var cardLabels = {
  "zh-CN": {
    loading: "正在解释…",
    failed: "这次没能解释出来，去侧边栏重试",
    interrupted: "回答中断了，可以去侧边栏继续",
    followUp: "继续追问",
    send: "去侧边栏继续",
    noModel: "请先设置模型，再解释或翻译选中的文本。",
    setup: "设置模型",
    autoDetect: "自动检测",
    followSidepanel: "跟随侧边栏语言",
    targetLanguage: "目标语言",
    translating: "正在翻译…",
    translateFailed: "这次没能翻译出来",
    translateInterrupted: "翻译中断了",
  },
  en: {
    loading: "Explaining…",
    failed: "Couldn't explain this. Try again in the side panel",
    interrupted: "The answer was cut off. Continue in the side panel",
    followUp: "Ask a follow-up",
    send: "Continue in the side panel",
    noModel: "Choose a model to explain or translate your selection.",
    setup: "Set up models",
    autoDetect: "Auto-detect",
    followSidepanel: "Follow side panel language",
    targetLanguage: "Target language",
    translating: "Translating…",
    translateFailed: "Couldn't translate this",
    translateInterrupted: "The translation was cut off",
  },
};
function createSelectionCard(options) {
  const t = document.createElement("cert-x-selection-card");
  const n = t.attachShadow({
    mode: "closed",
  });
  const r = isolateEvents(t, n);
  t.addEventListener("wheel", (e) => e.stopPropagation(), {
    passive: true,
  });
  const i = options.side === "above";
  const a = i ? -10 : 10;
  const o = document.createElement("style");
  o.textContent = `${mathStyles}
    :host { all: initial; }
    /* The spec's popover: solid, a 0.5px hairline, radius.xl and a small lift. */
    .card {
      ${cssVariables(palettes.light)}
      position: fixed;
      z-index: 2147483647;
      box-sizing: border-box;
      /* A narrow viewport narrows it through fitCard, not a max-width. */
      width: ${normalWidth}px;
      max-height: ${maxCardHeight}px;
      display: flex;
      flex-flow: column;
      overflow: hidden;
      /* Contain native scroll chaining too, including on the card's padding
         and controls where there may be no scrollable answer underneath. */
      overscroll-behavior: contain;
      border: 0.5px solid var(--line);
      border-radius: 16px;
      background: var(--bg);
      box-shadow: var(--shadow);
      color: var(--text);
      font-family: ${fontFamily};
      opacity: 0;
      transform: translateY(${a}px);
      transition: opacity ${transition} ease, transform ${transition} ease;
    }
    .card.dark { ${cssVariables(palettes.dark)} color-scheme: dark; }
    .card.shown { opacity: 1; transform: translateY(0); }
    .card.hiding { opacity: 0; transform: translateY(${a}px); }
    .handle { height: ${paddingY}px; flex-shrink: 0; cursor: grab; }
    .handle:active { cursor: grabbing; }
    /* Answers scroll within the existing card height. The explanation's
       fade hints at content below and clears at the end. */
    .body {
      position: relative;
      flex: 1;
      min-height: 0;
      overflow: hidden;
      margin: 0 ${paddingX}px;
      font-size: 15px;
      line-height: ${lineHeight}px;
      color: var(--text);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      scrollbar-width: thin;
      scrollbar-color: var(--line) transparent;
    }
    .card:not(.translating) .body {
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .body.muted { color: var(--mid); }
    .body.clipped::after {
      content: '';
      display: block;
      position: sticky;
      bottom: 0;
      height: 40px;
      margin-top: -40px;
      background: linear-gradient(transparent, var(--bg));
      pointer-events: none;
    }
    .body:focus-visible { outline: 1px solid var(--accent); outline-offset: -1px; border-radius: 4px; }
    /* The card's ordinary answer type stays 15/24. Hierarchy comes from
       spacing and the few semantic blocks allowed by the prompt; prose never
       becomes heavier merely because it is the first block. */
    .text { white-space: normal; }
    .text > * { margin: 0; }
    .text > * + * { margin-top: 12px; }
    .text p, .text li {
      white-space: normal;
      overflow-wrap: break-word;
    }
    .text ul, .text ol { margin: 0; padding-inline-start: 24px; }
    .text li + li, .text li > ul, .text li > ol { margin-top: 8px; }
    .text code, .rich code { font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 1em; direction: ltr; unicode-bidi: isolate; }
    .text :not(pre) > code, .rich code { padding: 0 4px; border-radius: 4px; background: var(--fill-1); }
    .text pre {
      padding: 12px;
      border-radius: 8px;
      background: var(--fill-1);
      font-size: 14px;
      line-height: 22px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      tab-size: 2;
      direction: ltr;
    }
    .text .math-inline { display: inline-block; max-width: 100%; vertical-align: baseline; }
    .text .math-inline.math-wide { display: block; overflow-x: auto; padding: 8px 0; }
    .text .math-display { display: block; max-width: 100%; overflow-x: auto; padding: 8px 0; }
    .text .math-inline, .text .math-display { direction: ltr; unicode-bidi: isolate; }
    .text .katex { font-size: 1.05em; }
    .text .katex-display { margin: 0; }
    .text .katex-display > .katex { display: inline-block; min-width: 100%; }
    .text .math-source { white-space: pre-wrap; overflow-wrap: anywhere; }
    .text .math-pending { color: var(--mid); }
    /* Resize grips: invisible, in the card's own edge margins — the right
       padding beside the answer, the padding under the launcher — so they sit
       on no control. */
    .grip { position: absolute; z-index: 10; }
    .grip-e { top: 12px; bottom: 12px; right: 0; width: 4px; cursor: ew-resize; }
    .grip-s { left: 12px; right: 12px; bottom: 0; height: 6px; cursor: ns-resize; }
    .grip-se { right: 0; bottom: 0; width: 8px; height: 8px; cursor: nwse-resize; }
    /* The spec's launcher: a filled field, no stroke, and a round send key. */
    .ask {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
      box-sizing: border-box;
      height: ${inputHeight}px;
      margin: ${inputGap}px ${paddingX}px ${bottomPadding}px;
      padding: 0 8px 0 14px;
      border-radius: 10px;
      background: var(--fill-1);
    }
    .ask input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      font-family: inherit;
      font-size: 14px;
      line-height: 20px;
      padding: 0;
      color: var(--text);
    }
    .ask input::placeholder { color: var(--dim); }
    /* Idle as the spec draws it; with something typed it turns into the
       panel's primary send key, and so it does under the pointer — an empty
       launcher still acts (see launch). */
    button.send {
      flex-shrink: 0;
      width: 28px;
      height: 28px;
      padding: 0;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--fill-2);
      color: var(--dim);
      transition: background-color ${fadeDuration} ease, color ${fadeDuration} ease;
    }
    button.send.ready { background: var(--accent); color: var(--accent-ink); }
    button.send:hover,
    button.send:focus-visible {
      background: var(--accent-hover);
      color: var(--accent-ink);
      outline: none;
    }
    .door { display: none; flex-shrink: 0; padding: ${inputGap}px ${paddingX}px ${bottomPadding}px; }
    .card.setup .ask { display: none; }
    .card.setup .door { display: flex; }
    button.primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      min-width: 62px;
      height: 32px;
      padding: 6px 10px;
      border: none;
      border-radius: 10px;
      cursor: pointer;
      background: var(--accent);
      color: var(--accent-ink);
      font-family: inherit;
      font-size: 14px;
      font-weight: 500;
      line-height: 20px;
      white-space: nowrap;
      transition: background-color ${fadeDuration} ease;
    }
    button.primary:hover,
    button.primary:focus-visible { background: var(--accent-hover); outline: none; }
    /* The run's tail, as the sidepanel keeps it: ONE row where the answer
       ends — its WorkingIndicator (mascot and a breathing label) while the
       answer is on its way, its error notice when it stopped short — never
       chrome on the answer itself. Before the first token that is the top of
       the box, where the answer will appear. Sticky to the bottom of the
       answer's box only while the answer overflows it (body.clipped), so a
       cut answer still shows it under the fade; before that it flows right
       after the text — a status row parked at the bottom of a half-filled
       box reads detached from the answer it belongs to. 8px (spacing.sm)
       under the answer — nearer to it than the launcher is (12), so it reads
       as the answer's own status. */
    .tail {
      position: static;
      z-index: 1;
      padding-top: 8px;
      background: linear-gradient(to bottom, transparent, var(--bg) 8px);
      white-space: normal;
    }
    .body.clipped .tail {
      position: sticky;
      bottom: 0;
    }
    .tail:empty { display: none; }
    /* With no answer yet — waiting on it, or failed before it came — the row
       IS the answer's place, so it starts where the answer would. */
    .card:not(.answered) .tail { padding-top: 0; background: var(--bg); }
    .working { display: inline-flex; align-items: center; gap: 8px; }
    .working img { width: 16px; height: 16px; flex: none; }
    .working span {
      color: var(--mid);
      font-size: 14px;
      line-height: 20px;
      animation: breathe 1.6s ease-in-out infinite;
    }
    @keyframes breathe { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
    /* A failed or cut-off answer, as the design system words feedback
       (Toast, type error): the semantic colour is the
       icon's alone — ErrorIcon in color.status.danger — and the line is plain
       typography.webUI.b2Regular in color.labels.secondary, with no frame and
       no tinted fill (Toast: only the icon colour changes by type). The
       Toast's floating dark frame is left out: this is in place, inside the
       card. Its metrics are the Toast's — a 20px icon, 8px to the text, the
       icon keeping to the first line when the line wraps. */
    .notice {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      color: var(--mid);
      font-size: 14px;
      line-height: 20px;
    }
    .notice svg { flex: none; width: 20px; height: 20px; color: var(--error); }
    /* Translate mode: the language row, the passage quoted, then the answer —
       which there can be a dictionary entry, so the card may grow past eight
       lines and the answer scrolls rather than being cut. */
    .card.translating { max-height: min(${cardWidth}px, calc(100vh - ${2 * viewportMargin}px)); }
    .card.translating .body { overflow-y: auto; }
    .card.translating .body.clipped::after { display: none; }
    .card.translating .text,
    .card:not(.translating) .langs,
    .card:not(.translating) .quote,
    .card:not(.translating) .rich { display: none; }
    /* Source, arrow, target: two equal boxes on the answer's fill — the design
       system's field text (typography.webUI.b2Regular, as the launcher's), 12
       in from the sides, radius.md, at the default Button size (32). */
    .langs { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; white-space: nowrap; }
    .lang {
      flex: 1 1 0;
      min-width: 0;
      height: 32px;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 12px;
      border: none;
      border-radius: 10px;
      background: var(--fill-1);
      color: var(--text);
      font-family: inherit;
      font-size: 14px;
      line-height: 20px;
    }
    .lang .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; text-align: left; }
    .lang.source { color: var(--mid); }
    button.lang { cursor: pointer; transition: background-color ${fadeDuration} ease; }
    button.lang:hover, button.lang:focus-visible, button.lang[aria-expanded='true'] {
      background: var(--fill-2);
      outline: none;
    }
    .lang svg { flex: none; width: 16px; height: 16px; color: var(--mid); }
    .langs > svg { flex: none; width: 16px; height: 16px; color: var(--dim); }
    /* The passage, quoted as the sidepanel quotes (.wb-rt-quote): a 2px strong
       rule, 12 in, secondary ink — and a step SMALLER than the answer (13/20
       against 15/24), so reference and answer read apart at a glance. */
    .quote {
      margin: 0 0 12px;
      padding-left: 12px;
      border-left: 2px solid var(--line-strong);
      color: var(--mid);
      font-size: 13px;
      line-height: 20px;
      white-space: normal;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
    }
    .rich { white-space: normal; }
    .rich p { margin: 0 0 8px; }
    .rich p:last-child { margin-bottom: 0; }
    .rich ul { margin: 0 0 8px; padding-left: 20px; }
    .rich ul ul { margin: 2px 0 0; }
    .rich li { margin: 2px 0; }
    .rich strong { font-weight: 600; }
    /* The target list: outside the card, which clips, and above everything the
       card is — as the tooltip is. A row per language, its own name over its
       name in the reader's language; the picked one checked. */
    .menu {
      ${cssVariables(palettes.light)}
      position: fixed;
      z-index: 2147483647;
      box-sizing: border-box;
      display: none;
      flex-direction: column;
      width: 240px;
      max-height: 320px;
      overflow-y: auto;
      /* The menu is a sibling of the card, so it contains its own scroll chain. */
      overscroll-behavior: contain;
      padding: 8px;
      border: 0.5px solid var(--line);
      border-radius: 12px;
      background: var(--bg);
      box-shadow: var(--shadow);
      font-family: ${fontFamily};
    }
    .menu.dark { ${cssVariables(palettes.dark)} color-scheme: dark; }
    .menu.open { display: flex; }
    .menu .opt {
      display: flex;
      flex: none;
      align-items: center;
      gap: 8px;
      width: 100%;
      min-height: 36px;
      box-sizing: border-box;
      padding: 8px;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: var(--text);
      font-family: inherit;
      text-align: left;
      cursor: pointer;
    }
    .menu .opt:hover, .menu .opt:focus-visible { background: var(--fill-1); outline: none; }
    .menu .opt .words { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .menu .opt .own { font-size: 14px; line-height: 20px; }
    .menu .opt .detail { color: var(--dim); font-size: 12px; line-height: 18px; }
    .menu .opt svg { flex: none; width: 18px; height: 18px; color: var(--text); }
    /* Motion off keeps the label still and readable, as the panel's does. */
    @media (prefers-reduced-motion: reduce) {
      .card { transition: none; }
      .working span { animation: none; }
    }
    @media print { :host { display: none; } }
  `;
  const s = document.createElement("div");
  s.className = options.theme === "dark" ? "card dark" : "card";
  s.setAttribute("role", "dialog");
  s.setAttribute("aria-label", options.labels.loading);
  const c = document.createElement("div");
  c.className = "handle";
  const l = ["e", "s", "se"].map((e) => {
    const t = document.createElement("div");
    t.className = `grip grip-${e}`;
    return {
      edge: e,
      grip: t,
    };
  });
  const u = document.createElement("div");
  u.className = "body";
  const d = document.createElement("div");
  d.className = "text";
  d.setAttribute("aria-live", "polite");
  const f = renderBlocks(d);
  if (options.mode !== "translate") {
    u.tabIndex = 0;
  }
  const p = document.createElement("div");
  p.className = "langs";
  const m = document.createElement("span");
  m.className = "lang source";
  const h = document.createElement("span");
  h.className = "name";
  h.textContent = options.labels.autoDetect;
  m.append(h);
  const g = document.createElement("button");
  g.type = "button";
  g.className = "lang target";
  g.setAttribute("aria-haspopup", "listbox");
  g.setAttribute("aria-expanded", "false");
  g.setAttribute("aria-label", options.labels.targetLanguage);
  const _ = document.createElement("span");
  _.className = "name";
  g.append(_);
  g.insertAdjacentHTML("beforeend", cardActionIcon);
  p.append(m);
  p.insertAdjacentHTML("beforeend", cardCloseIcon);
  p.append(g);
  const v = document.createElement("div");
  v.className = "quote";
  v.textContent = options.passage;
  const y = document.createElement("div");
  y.className = "rich";
  y.setAttribute("aria-live", "polite");
  const b = document.createElement("div");
  b.className = "tail";
  u.append(p, v, d, y, b);
  const C = document.createElement("div");
  C.className = options.theme === "dark" ? "menu dark" : "menu";
  C.setAttribute("role", "listbox");
  C.setAttribute("aria-label", options.labels.targetLanguage);
  const w = document.createElement("div");
  w.className = "working";
  w.setAttribute("role", "status");
  w.setAttribute("aria-live", "polite");
  const T = document.createElement("img");
  T.src = actionAsset;
  T.alt = "";
  T.setAttribute("aria-hidden", "true");
  const E = document.createElement("span");
  E.textContent = options.labels.loading;
  w.append(T, E);
  const D = (e) => {
    const t = document.createElement("div");
    t.className = "notice";
    t.setAttribute("role", "alert");
    t.innerHTML = cardLogo;
    t.firstElementChild?.setAttribute("aria-hidden", "true");
    const n = document.createElement("span");
    n.textContent = e;
    t.append(n);
    return t;
  };
  const ee = (e) => {
    if (e === null ? b.firstChild !== null : b.firstChild !== e) {
      b.replaceChildren(...(e ? [e] : []));
    }
    Oe();
  };
  const te = document.createElement("div");
  te.className = "ask";
  const ne = document.createElement("input");
  ne.type = "text";
  ne.placeholder = options.labels.followUp;
  ne.setAttribute("aria-label", options.labels.followUp);
  const re = document.createElement("button");
  re.type = "button";
  re.className = "send";
  re.setAttribute("aria-label", options.labels.send);
  re.title = options.labels.send;
  re.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  ne.addEventListener("input", () => {
    re.classList.toggle("ready", ne.value.trim().length > 0);
  });
  te.append(ne, re);
  const O = document.createElement("div");
  O.className = "door";
  const ie = (e, t, n) => {
    const r = document.createElement("button");
    r.type = "button";
    r.className = e;
    r.textContent = t;
    r.addEventListener("click", (e) => {
      e.stopPropagation();
      n();
    });
    return r;
  };
  s.append(c, u, te, O, ...l.map((e) => e.grip));
  n.append(o, s, C);
  let k = {
    left: options.x,
    top: options.y,
    width: normalWidth,
    height: null,
    bottom: i ? options.y : null,
  };
  let ae = false;
  let oe = options.anchor?.getBoundingClientRect();
  let se = options.x;
  const ce = () => {
    if (!options.anchor || !oe)
      return {
        x: 0,
        y: 0,
      };
    const n = options.anchor.getBoundingClientRect();
    t.style.visibility =
      options.anchor.commonAncestorContainer.isConnected && (n.width > 0 || n.height > 0) ? "" : "hidden";
    return {
      x: n.left - oe.left,
      y: i ? n.top - oe.top : n.bottom - oe.bottom,
    };
  };
  const le = () => {
    const t = ce();
    k = {
      ...k,
      left: k.left + t.x,
      top: k.top + t.y,
      bottom: k.bottom == null ? null : k.bottom + t.y,
    };
    se += t.x;
    oe = options.anchor?.getBoundingClientRect();
  };
  const ue = () => {
    const e = ce();
    const t = keepInViewport(k, viewportSize(), (e) => ((s.style.width = `${e}px`), s.offsetHeight));
    s.style.width = `${t.width}px`;
    if (t.height !== null) {
      s.style.height = `${t.height}px`;
    }
    s.style.left = `${t.left + e.x}px`;
    s.style.top = `${t.top + e.y}px`;
    return t;
  };
  const de = () => {
    const { left: e, top: t } = ue();
    k =
      k.bottom == null
        ? {
            ...k,
            left: e,
            top: t,
          }
        : {
            ...k,
            left: e,
          };
  };
  const fe = () => {
    le();
    ue();
    if (Pe()) {
      Fe();
    }
  };
  let pe = null;
  const me = (e) => {
    if (!(e.composedPath().includes(t) || pe)) {
      pe = animateText(() => {
        pe = null;
        if (!j) {
          ue();
          Re();
        }
      });
    }
  };
  const he = (e, t, n = 0) => {
    const r = document.createElement("span");
    r.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-size:${t}px;`;
    r.textContent = e;
    u.append(r);
    const i = r.getBoundingClientRect().width;
    r.remove();
    k = {
      ...k,
      left: ae ? k.left : se,
      width: Math.max(240, Math.min(normalWidth, Math.ceil(i + n) + 2 * paddingX + 3)),
    };
    de();
  };
  const ge = options.mode ?? "explain";
  const _e = {
    explain: {
      received: "",
      shown: 0,
      asked: ge === "explain",
      ended: null,
    },
    translate: {
      received: "",
      shown: 0,
      asked: false,
      ended: null,
    },
  };
  let A = ge;
  let ve = null;
  let j = false;
  let ye = null;
  let be = null;
  const xe = {
    explain: {
      working: options.labels.loading,
      failed: options.labels.failed,
      cut: options.labels.interrupted,
    },
    translate: {
      working: options.labels.translating,
      failed: options.labels.translateFailed,
      cut: options.labels.translateInterrupted,
    },
  };
  const Se = new Map();
  const Ce = (e) => {
    let t = Se.get(e);
    if (!t) {
      t = D(e);
      Se.set(e, t);
    }
    return t;
  };
  const we = () => {
    const e = _e[A];
    const t = xe[A];
    return e.ended === null
      ? ((E.textContent = t.working), w)
      : e.received.length === 0
        ? e.ended === "aborted"
          ? null
          : Ce(t.failed)
        : e.ended === "failed" && e.shown >= e.received.length
          ? Ce(t.cut)
          : null;
  };
  const Te = () => (A === "translate" ? y : d);
  const M = (e) => {
    if (A === "translate") splitText(y, e);
    else {
      const t = _e.explain;
      f(e, t.ended !== null && e.length === t.received.length);
    }
  };
  const Ee = () => {
    if (ve) return;
    let e = performance.now();
    const t = (n) => {
      ve = null;
      if (j) return;
      const r = _e[A];
      const i = Math.min(100, n - e);
      e = n;
      r.shown = advanceText(r.shown, r.received.length, i);
      M(r.received.slice(0, splitAt(r.received, Math.floor(r.shown))));
      if (r.shown < r.received.length) {
        ve = animateText(t);
        return;
      }
      if (A === "translate" || r.ended !== null) {
        Te().removeAttribute("aria-busy");
      }
      ee(we());
    };
    ve = animateText(t);
  };
  const De = () => {
    u.classList.toggle(
      "clipped",
      u.clientHeight > 0 && u.scrollHeight - Math.max(0, u.scrollTop) > u.clientHeight + 1
    );
  };
  const Oe = () => {
    for (let e of d.querySelectorAll(".math-inline")) {
      const t = e.parentElement?.clientWidth ?? u.clientWidth;
      e.classList.toggle("math-wide", e.scrollWidth > t + 2);
    }
    De();
  };
  u.addEventListener("scroll", De, {
    passive: true,
  });
  let ke = null;
  const N =
    typeof ResizeObserver > "u"
      ? null
      : new ResizeObserver(() => {
          ke ||= animateText(() => {
            ke = null;
            if (!j) {
              Oe();
              ue();
              if (Pe()) {
                Fe();
              }
            }
          });
        });
  N?.observe(u);
  N?.observe(d);
  N?.observe(y);
  N?.observe(s);
  ee(we());
  let Ae = null;
  let je = 0;
  const Me = () => {
    je += 1;
    _e.translate = {
      received: "",
      shown: 0,
      asked: true,
      ended: null,
    };
    options.onTranslate(je);
  };
  const Ne = () => {
    const e = _e.translate;
    return !e.asked || e.ended === "failed" || (e.ended === "success" && e.received.length === 0);
  };
  const Pe = () => C.classList.contains("open");
  const Fe = () => {
    const e = g.getBoundingClientRect();
    const t = viewportSize();
    const n = t.height - viewportMargin - 4 - e.bottom;
    const r = e.top - viewportMargin - 4;
    const i = n >= 200 || n >= r;
    C.style.width = "240px";
    C.style.left = `${Math.max(viewportMargin, Math.min(e.right - 240, t.width - viewportMargin - 240))}px`;
    C.style.maxHeight = `${Math.min(320, i ? n : r)}px`;
    C.style.top = `${i ? e.bottom + 4 : e.top - 4 - C.offsetHeight}px`;
  };
  const Ie = () => {
    C.replaceChildren(
      ...options.translateLanguages().map((e) => {
        const t = document.createElement("button");
        t.type = "button";
        t.className = "opt";
        t.setAttribute("role", "option");
        const n = e.value === Ae;
        t.setAttribute("aria-selected", String(n));
        const r = document.createElement("span");
        r.className = "words";
        const i = document.createElement("span");
        i.className = "own";
        i.textContent = e.label;
        r.append(i);
        if (e.detail) {
          const t = document.createElement("span");
          t.className = "detail";
          t.textContent = e.detail;
          r.append(t);
        }
        t.append(r);
        if (n) {
          t.insertAdjacentHTML("beforeend", cardSendIcon);
        }
        t.addEventListener("click", (t) => {
          t.stopPropagation();
          ze(e.value);
        });
        return t;
      })
    );
  };
  const Le = () => {
    if (!(j || be)) {
      Ie();
      C.classList.add("open");
      g.setAttribute("aria-expanded", "true");
      Fe();
      (C.querySelector('[aria-selected="true"]') ?? C.querySelector(".opt"))?.focus();
    }
  };
  const Re = (e = false) => {
    if (Pe()) {
      C.classList.remove("open");
      g.setAttribute("aria-expanded", "false");
      if (e) {
        g.focus();
      }
    }
  };
  const ze = (t) => {
    const n = Ae;
    Re(true);
    options.onTranslateLanguage(t);
    if (!(Ae === n && !Ne())) {
      ve?.();
      ve = null;
      Me();
      if (A === "translate") {
        M("");
        y.removeAttribute("aria-busy");
        s.classList.remove("answered");
        ee(we());
      }
    }
  };
  if (ge === "translate") {
    s.classList.add("translating");
    Me();
    ee(we());
  }
  const Be = (n = "programmatic") => {
    if (!j) {
      j = true;
      We();
      ye?.();
      ve?.();
      C.classList.remove("open");
      ke?.();
      pe?.();
      N?.disconnect();
      u.removeEventListener("scroll", De);
      document.removeEventListener("mousedown", Ve, true);
      document.removeEventListener("keydown", He, true);
      document.removeEventListener("scroll", me, true);
      window.removeEventListener("resize", fe);
      s.classList.add("hiding");
      setTimeout(() => {
        r();
        t.remove();
      }, transitionMs);
      options.onDismiss(n);
    }
  };
  const Ve = (e) => {
    if (!e.composedPath().includes(t)) {
      Be("outside_click");
    }
  };
  const He = (e) => {
    if (e.key === "Escape") {
      if (Pe()) {
        e.preventDefault();
        e.stopPropagation();
        Re(true);
        return;
      }
      Be("escape");
    }
  };
  const Ue = () => {
    options.onFollowUp(ne.value.trim(), A);
  };
  g.addEventListener("click", (e) => {
    e.stopPropagation();
    if (Pe()) {
      Re();
    } else {
      Le();
    }
  });
  C.addEventListener("keydown", (e) => {
    const t = Array.from(C.querySelectorAll(".opt"));
    const r = t.indexOf(n.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = e.key === "ArrowDown" ? 1 : -1;
      t[Math.max(0, Math.min(t.length - 1, r + n))]?.focus();
    } else if (e.key === "Tab") {
      Re();
    }
    e.stopPropagation();
  });
  n.addEventListener("mousedown", (e) => {
    if (!Pe()) return;
    const t = e.composedPath();
    if (!(t.includes(C) || t.includes(g))) {
      Re();
    }
  });
  u.addEventListener("scroll", () => Re(), {
    passive: true,
  });
  const We = trackSelection(c, s, (e, t) => {
    Re();
    ae = true;
    le();
    k = {
      ...k,
      left: e,
      top: t,
      bottom: null,
    };
    de();
  });
  for (let { edge: e, grip: t } of l)
    t.addEventListener("mousedown", (t) => {
      t.preventDefault();
      t.stopPropagation();
      ye?.();
      Re();
      le();
      const r = s.getBoundingClientRect();
      const i = {
        width: r.width,
        height: r.height,
      };
      const a = viewportSize();
      const o = {
        width: a.width - viewportMargin - r.left,
        height: a.height - viewportMargin - r.top,
      };
      const c = t.clientX;
      const l = t.clientY;
      ae = true;
      if (e !== "e") {
        s.style.maxHeight = "none";
        k = {
          ...k,
          top: parseFloat(s.style.top),
          height: i.height,
          bottom: null,
        };
      }
      ue();
      const u = (t) => {
        const n = cardPosition(
          e,
          i,
          {
            x: t.clientX - c,
            y: t.clientY - l,
          },
          o
        );
        k = {
          ...k,
          width: n.width,
          height: e === "e" ? k.height : n.height,
        };
        ue();
      };
      const d = () => {
        document.removeEventListener("mousemove", u, true);
        document.removeEventListener("mouseup", d, true);
        n.removeEventListener("mouseup", d);
        window.removeEventListener("blur", d);
        ye = null;
      };
      ye = d;
      document.addEventListener("mousemove", u, true);
      document.addEventListener("mouseup", d, true);
      n.addEventListener("mouseup", d);
      window.addEventListener("blur", d);
    });
  re.addEventListener("click", (e) => {
    e.stopPropagation();
    Ue();
  });
  ne.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      Ue();
    }
  });
  document.addEventListener("mousedown", Ve, true);
  document.addEventListener("keydown", He, true);
  if (options.anchor) {
    document.addEventListener("scroll", me, {
      capture: true,
      passive: true,
    });
  }
  window.addEventListener("resize", fe);
  (document.body ?? document.documentElement).appendChild(t);
  de();
  requestAnimationFrame(() => {
    s.classList.add("shown");
  });
  return {
    appendText(e, t = "explain", n) {
      if (t === "translate" && n !== undefined && n !== je) return;
      const r = _e[t];
      if (!(j || be || e.length === 0 || !r.asked)) {
        r.received += e;
        if (t === A) {
          if (r.received.length === e.length) {
            s.classList.add("answered");
            ee(we());
          }
          Te().setAttribute("aria-busy", "true");
          Ee();
        }
      }
    },
    finish(t, n = "explain", r) {
      if (j || be || (n === "translate" && r !== undefined && r !== je)) return;
      if (t === "setup") {
        Re();
        A = "explain";
        be = "setup";
        ve?.();
        ve = null;
        ee(null);
        s.classList.remove("translating");
        s.classList.add("setup");
        s.setAttribute("aria-label", options.labels.noModel);
        u.classList.add("muted");
        d.textContent = options.labels.noModel;
        O.replaceChildren(ie("primary", options.labels.setup, options.onSetup));
        he(options.labels.noModel, 15);
        Oe();
        return;
      }
      const i = _e[n];
      if (!(!i.asked || i.ended !== null)) {
        i.ended = t;
        if (n === "explain" && t !== "failed" && i.received.length === 0 && !_e.translate.asked) {
          Be();
          return;
        }
        if (n === A) {
          if (A === "explain" && i.shown >= i.received.length) {
            M(i.received);
            Te().removeAttribute("aria-busy");
          }
          ee(we());
        }
      }
    },
    setTranslateTarget({ value: e, label: t }) {
      Ae = e;
      _.textContent = t;
      if (Pe()) {
        Ie();
      }
    },
    setTranslateSource(e) {
      h.textContent = e;
    },
    dismiss: Be,
  };
}
