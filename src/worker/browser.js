var zr = class {
    name = `read_page`;
    async execute(e) {
      let t = e._maxResultChars ?? e.max_chars,
        n = typeof t == `number` && t > 0 ? Math.round(t) : Pr.maxChars,
        r = e.start,
        i = typeof r == `number` && r > 0 ? Math.round(r) : 0,
        a = await D(e._tabId),
        o = a.id;
      await T(o);
      let s = typeof e.frame == `string` ? e.frame.trim() : ``,
        c = s ? await $n(o, s, `read_page`) : null;
      if (c?.viewer === `pdfjs`)
        return await this.readPdfFrame(o, c, {
          maxChars: n,
          start: i,
        });
      let l = c ? c.url : a.url,
        u = {
          ...Pr,
          maxChars: n,
          start: i,
        },
        d;
      try {
        d = c
          ? {
              result: {
                type: `object`,
                value: await er(o, c, u),
              },
            }
          : await E(o, `Runtime.evaluate`, {
              expression: e._kiReading ? "(" + kiCheckPageRead.toString() + ")(()=>" + Ir(u) + ")" : Ir(u),
              returnByValue: !0,
              awaitPromise: !0,
            });
      } catch (e) {
        throw e instanceof Error && /timed out/i.test(e.message)
          ? Error(
              `read_page: the in-page scan did not finish in time — the page is extremely heavy or continuously loading. Do not retry read_page on this page; use snapshot to read the currently visible content instead.`
            )
          : e;
      }
      if (d.exceptionDetails) {
        let e = d.exceptionDetails.exception?.description || d.exceptionDetails.text;
        throw Error(`read_page: ${e}`);
      }
      let f = d.result.value;
      if (!f || typeof f.text != `string`) throw Error(`read_page: page returned no readable text`);
      if (f.startOutOfRange)
        return kiReadingStatus({
          freshness: f.freshness,
          text: Lr(``, l),
          complete: !0,
          screens: f.screens,
          chars: 0,
          note: `start (${String(i)}) is at or past the end of the page text (${String(f.totalChars)} chars). Nothing left to read.`,
        });
      let p;
      return (
        f.complete &&
          f.backgroundTab &&
          f.chars < 200 &&
          (p = `The page has almost no text. If it is a JS-rendered app, a background tab may not have finished rendering yet.`),
        f.complete ||
          (p = f.gatedContent
            ? f.note
            : f.totalChars < 200 && f.shadowHosts > 0
              ? `The page exposed almost no text to this reader: its content is rendered inside web components (shadow DOM), which this text scan cannot see into. This is a limitation of read_page on this page, not an empty page — use snapshot to read it.`
              : f.endlessFeed
                ? `This page loads more content every time the bottom is approached (an endless feed) — it has no end to read to. Collected the content present when the read started (${String(f.screens)} screens, ${String(f.totalChars)} chars)${f.truncated ? `, more of it than fits in this window` : ``}. Do not call read_page again to "finish" the feed; answer from what was collected, or use snapshot for the current view.`
                : f.truncated && f.nextStart !== null
                  ? `Partial: returned chars ${String(i)}-${String(i + f.chars)} of ${String(f.totalChars)} collected. Call read_page again with start=${String(f.nextStart)} to continue. Offsets are relative to a fresh scan, so dynamic pages may shift slightly between calls.`
                  : f.renderFrozen && f.backgroundTab
                    ? `Partial: this page renders content on demand, and background tabs pause that rendering — scrolling could not load anything beyond the portion already mounted. Only that portion was collected. The rest needs the page rendering: if you have the cdp tool, turn on focus emulation for this tab (cdp Emulation.setFocusEmulationEnabled {"enabled":true}) and read again — the tab then renders as if it were in front, without being switched to. Otherwise answer from what was collected, or ask the user to open this tab and then read again. Do not activate the tab or take over the tab the user is viewing — that steals their focus.`
                    : f.renderFrozen || f.stalled
                      ? `Partial: the page did not render content all the way to the bottom during the scan; what was collected may miss later sections.`
                      : f.budgetExhausted
                        ? `Partial: the scan stopped at its time budget before reaching the bottom. What was collected is returned; a repeat call can make further progress on a document, but if this page is a feed that keeps loading, answer from what was collected instead.`
                        : `Partial: the scan step budget ran out before reaching the bottom.`),
        kiReadingStatus({
          freshness: f.freshness,
          buttonLabel: f.buttonLabel,
          text: Lr(f.text, l),
          complete: f.complete,
          screens: f.screens,
          chars: f.chars,
          totalChars: f.totalChars,
          ...(c
            ? {
                frame: c.handle || c.url.slice(0, 120),
                strategy: `dom`,
              }
            : {}),
          ...(f.nextStart === null
            ? {}
            : {
                nextStart: f.nextStart,
              }),
          ...(f.gatedContent
            ? {
                gatedContent: f.gatedContent,
              }
            : {}),
          ...(p === void 0
            ? {}
            : {
                note: p,
              }),
        })
      );
    }
    async readPdfFrame(e, t, n) {
      let r = await tr(e, t, Rr, [n]);
      if (!r?.ok)
        throw Error(
          `read_page: frame ${t.handle || t.url.slice(0, 120)} is a PDF viewer whose document has not loaded yet — read it again in a moment.`
        );
      let i = r.truncated ? n.start + r.text.length : null;
      return {
        text: Lr(r.text, t.url),
        complete: !r.truncated,
        chars: r.text.length,
        ...(r.pagesRead >= r.pages
          ? {
              totalChars: r.totalChars,
            }
          : {}),
        frame: t.handle || t.url.slice(0, 120),
        strategy: `pdfjs`,
        pages: r.pages,
        pagesRead: r.pagesRead,
        ...(i === null
          ? {}
          : {
              nextStart: i,
            }),
        ...(r.truncated
          ? {
              note: `Partial: chars ${String(n.start)}-${String(n.start + r.text.length)} of the ${String(r.pagesRead)} page(s) read so far (document has ${String(r.pages)}). Call read_page again with frame:"${t.handle || t.url.slice(0, 120)}" and start=${String(i)}.`,
            }
          : {}),
      };
    }
  },
  Br = `zebbern-webbridge-agent-visuals`,
  Vr = 1e4,
  Hr = `data-zebbern-webbridge-visuals`,
  Ur = `v4`,
  Wr = `
  <div class="wb-surface" aria-hidden="true">
    <div class="wb-frame">
      <i class="wb-edge wb-edge-top"></i>
      <i class="wb-edge wb-edge-right"></i>
      <i class="wb-edge wb-edge-bottom"></i>
      <i class="wb-edge wb-edge-left"></i>
      <i class="wb-corner wb-corner-tl"></i>
      <i class="wb-corner wb-corner-tr"></i>
      <i class="wb-corner wb-corner-br"></i>
      <i class="wb-corner wb-corner-bl"></i>
    </div>
    <div class="wb-trails"></div>
    <div class="wb-effects"></div>
    <div class="wb-pointer" data-visible="false" data-pressed="false">
      <!-- width/height ATTRIBUTES are deliberate: on strict-CSP pages (style-src
           without 'unsafe-inline') the stylesheet may never apply, and an SVG
           with only a viewBox would balloon to its container's full width.
           Attributes are not CSS, so CSP cannot strip them — the worst-case
           failure degrades to a small icon, never a screen-covering arrow. -->
      <svg class="wb-pointer-arrow" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <path d="M4.8739 4.99573C4.68111 2.59553 7.36173 1.04788 9.34396 2.41493L21.1558 10.561C23.3276 12.0589 22.4824 15.4485 19.8616 15.7513L15.9008 16.2089C14.9599 16.3176 14.106 16.8107 13.5414 17.5711L11.1647 20.7725C9.59208 22.8908 6.23393 21.9279 6.0227 19.2981L4.8739 4.99573Z"
          fill="#3B7CD7" stroke="#ffffff" stroke-width="1.71429" stroke-linejoin="round"/>
      </svg>
    </div>
  </div>
`,
  Gr = String.raw`
  :host {
    --wb-core: #f8faf8;
    --wb-ice: #deedef;
    --wb-sky: #bed8de;
    --wb-blue: #96b8c2;
    --wb-deep: #5e7984;
    --wb-night: #0b1322;
    --wb-moon-steel: #33517a;
    --wb-moonlight: #7c9cc4;
    all: initial;
    color-scheme: light dark;
    contain: strict;
  }

  *, *::before, *::after { box-sizing: border-box; }

  .wb-surface {
    position: fixed;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    user-select: none;
    font-size: 0;
  }

  .wb-frame {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--wb-core) 82%, var(--wb-blue));
    box-shadow:
      inset 0 0 3px rgba(248, 250, 248, .96),
      inset 0 0 10px rgba(190, 216, 222, .58),
      inset 0 0 26px rgba(150, 184, 194, .24),
      inset 0 0 54px rgba(94, 121, 132, .1);
    animation: wb-frame-breathe 4.8s ease-in-out infinite alternate;
  }

  .wb-frame::before,
  .wb-frame::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .wb-frame::before {
    border: 1px solid rgba(222, 237, 239, .68);
    box-shadow:
      inset 0 0 8px rgba(248, 250, 248, .7),
      inset 0 0 34px rgba(150, 184, 194, .16);
  }

  .wb-frame::after {
    opacity: .25;
    background:
      repeating-linear-gradient(101deg, transparent 0 17px, rgba(248,250,248,.15) 18px 19px, transparent 20px 43px),
      repeating-linear-gradient(11deg, transparent 0 29px, rgba(150,184,194,.09) 30px 31px, transparent 32px 61px);
    -webkit-mask: linear-gradient(#000, transparent 42px, transparent calc(100% - 42px), #000),
                  linear-gradient(90deg, #000, transparent 42px, transparent calc(100% - 42px), #000);
    -webkit-mask-composite: source-over;
    mask: linear-gradient(#000, transparent 42px, transparent calc(100% - 42px), #000),
          linear-gradient(90deg, #000, transparent 42px, transparent calc(100% - 42px), #000);
    animation: wb-grain-drift 8s linear infinite;
  }

  .wb-edge {
    position: absolute;
    display: block;
    opacity: .72;
    filter: blur(9px);
    will-change: transform, opacity;
  }

  .wb-edge::before,
  .wb-edge::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at 8% 54%, rgba(248,250,248,.7) 0 1%, rgba(190,216,222,.3) 7%, transparent 29%),
      radial-gradient(ellipse at 34% 45%, rgba(222,237,239,.6) 0 2%, rgba(150,184,194,.24) 9%, transparent 34%),
      radial-gradient(ellipse at 63% 62%, rgba(248,250,248,.56) 0 1%, rgba(190,216,222,.27) 8%, transparent 31%),
      radial-gradient(ellipse at 88% 42%, rgba(222,237,239,.64) 0 2%, rgba(94,121,132,.18) 10%, transparent 35%);
  }

  .wb-edge::after {
    opacity: .65;
    transform: translate3d(7%, -8%, 0) scale(1.08);
  }

  .wb-edge-top,
  .wb-edge-bottom {
    left: -7%;
    width: 114%;
    height: 34px;
    animation: wb-mist-x 7.6s ease-in-out infinite alternate;
  }

  .wb-edge-top { top: -17px; }
  .wb-edge-bottom { bottom: -17px; transform: rotate(180deg); animation-delay: -3.1s; }

  .wb-edge-left,
  .wb-edge-right {
    top: -8%;
    width: 34px;
    height: 116%;
    animation: wb-mist-y 8.4s ease-in-out infinite alternate;
  }

  .wb-edge-left { left: -17px; }
  .wb-edge-right { right: -17px; transform: rotate(180deg); animation-delay: -4.2s; }

  .wb-corner {
    position: absolute;
    width: 24px;
    height: 24px;
    opacity: .92;
    filter: drop-shadow(0 0 5px rgba(222,237,239,.88)) drop-shadow(0 0 13px rgba(150,184,194,.62));
  }

  .wb-corner-tl { top: 0; left: 0; border-top: 2px solid var(--wb-core); border-left: 2px solid var(--wb-core); }
  .wb-corner-tr { top: 0; right: 0; border-top: 2px solid var(--wb-core); border-right: 2px solid var(--wb-core); }
  .wb-corner-br { right: 0; bottom: 0; border-right: 2px solid var(--wb-core); border-bottom: 2px solid var(--wb-core); }
  .wb-corner-bl { bottom: 0; left: 0; border-bottom: 2px solid var(--wb-core); border-left: 2px solid var(--wb-core); }

  .wb-trails,
  .wb-effects {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }

  .wb-pointer {
    position: fixed;
    /* The glyph's tip sits at ~(5.3, 5.4) inside the 26px box; the offset puts
       the arrow tip — the click hotspot — exactly on the coordinate. */
    top: -5px;
    left: -5px;
    width: 26px;
    height: 26px;
    opacity: 0;
    transform: translate3d(-80px, -80px, 0);
    transition: opacity 220ms ease-out;
    will-change: transform, opacity;
  }

  .wb-pointer[data-visible="true"] { opacity: 1; }

  /* Same glyph as the favicon badge; the arrow tip is the click hotspot. */
  .wb-pointer-arrow {
    display: block;
    width: 26px;
    height: 26px;
    transform-origin: 5px 5px;
    transition: transform 140ms ease-out;
    filter:
      drop-shadow(0 1px 2px rgba(11, 19, 34, .38))
      drop-shadow(0 0 5px rgba(59, 124, 215, .4));
  }

  /* Cursor-style halo: a soft product-blue radial glow behind the arrow,
     centered on the tip hotspot (5, 5) so the light source reads as the
     pointer itself. Pure low-alpha gradient — cheap to composite, and it
     fades with .wb-pointer's opacity when the pointer hides. z-index:-1
     stays inside the pointer's stacking context (it is transformed), so the
     glow renders behind the glyph without ever leaking behind the page. The
     filter transition lets the pressed-state brightening ease in instead of
     snapping. */
  .wb-pointer::before {
    content: "";
    position: absolute;
    top: 5px;
    left: 5px;
    width: 96px;
    height: 96px;
    border-radius: 999px;
    transform: translate(-50%, -50%);
    background: radial-gradient(circle,
      rgba(122, 168, 234, .52) 0%,
      rgba(122, 168, 234, .3) 32%,
      rgba(122, 168, 234, .12) 56%,
      rgba(122, 168, 234, 0) 72%);
    filter: blur(3px);
    opacity: .85;
    z-index: -1;
    pointer-events: none;
    transition: filter 140ms ease-out;
    animation: wb-halo-breathe 2.8s ease-in-out infinite alternate;
  }

  /* Held press: the halo tightens and brightens with the dipped arrow. The
     brightening rides on filter because wb-halo-breathe animates opacity —
     a plain opacity declaration here would be overridden by the running
     keyframes and never apply. */
  .wb-pointer[data-pressed="true"]::before {
    animation-duration: 1.4s;
    filter: blur(3px) brightness(1.18);
  }

  /* Pressed / dragging: the arrow dips around its tip and a grip ring pulses
     at the hotspot, so a held press reads differently from a plain hover. */
  .wb-pointer[data-pressed="true"] .wb-pointer-arrow {
    transform: scale(.78);
  }

  .wb-pointer::after {
    content: "";
    position: absolute;
    top: -4px;
    left: -4px;
    width: 18px;
    height: 18px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, .55);
    box-shadow:
      0 0 0 1px rgba(59, 124, 215, .35),
      0 0 12px rgba(59, 124, 215, .5);
    opacity: 0;
    transform: scale(.6);
    transition: opacity 140ms ease-out, transform 140ms ease-out;
    pointer-events: none;
  }

  .wb-pointer[data-pressed="true"]::after {
    opacity: 1;
    transform: scale(1);
    animation: wb-press-hold 1.6s ease-in-out infinite;
  }

  .wb-comet {
    position: fixed;
    height: 24px;
    transform-origin: 0 50%;
    pointer-events: none;
  }

  /* Slim, low-alpha trail — a quiet A→B hint, not a light show. */
  .wb-comet-plume {
    position: absolute;
    top: 11px;
    right: 0;
    left: 0;
    height: 3px;
    overflow: hidden;
    border-radius: 999px;
    opacity: 0;
    transform-origin: 100% 50%;
    background: linear-gradient(90deg, transparent 0%, rgba(124,156,196,.05) 40%, rgba(150,184,194,.14) 100%);
    animation: wb-comet-flight 620ms cubic-bezier(.16, 1, .3, 1) both;
    will-change: opacity, clip-path, transform;
  }

  .wb-click {
    position: fixed;
    width: 1px;
    height: 1px;
    pointer-events: none;
  }

  .wb-click-ring,
  .wb-click-core {
    position: absolute;
    top: 0;
    left: 0;
    display: block;
    border-radius: 999px;
    transform: translate(-50%, -50%);
  }

  .wb-click-core {
    width: 14px;
    height: 14px;
    border: 1px solid rgba(255,255,255,.44);
    background: rgba(255,255,255,.08);
    -webkit-backdrop-filter: blur(12px) saturate(180%);
    backdrop-filter: blur(12px) saturate(180%);
    box-shadow:
      0 5px 14px rgba(3,7,18,.22),
      inset 0 1px 0 rgba(255,255,255,.68),
      inset 0 -1px 0 rgba(2,6,16,.3);
    animation: wb-click-core 520ms ease-out both;
  }

  .wb-click-ring {
    width: 21px;
    height: 21px;
    border: 1px solid rgba(255,255,255,.42);
    box-shadow:
      0 0 0 1px rgba(124,156,196,.18),
      0 6px 16px rgba(3,7,18,.18),
      inset 0 1px 0 rgba(255,255,255,.32);
    animation: wb-click-ring 700ms cubic-bezier(.16, 1, .3, 1) both;
  }

  .wb-click-ring:nth-child(2) {
    animation-delay: 72ms;
    animation-duration: 860ms;
  }

  @keyframes wb-frame-breathe {
    from { opacity: .78; filter: saturate(.94); }
    to { opacity: 1; filter: saturate(1.12); }
  }

  @keyframes wb-grain-drift {
    from { transform: translate3d(-9px, -5px, 0); }
    to { transform: translate3d(11px, 7px, 0); }
  }

  @keyframes wb-mist-x {
    0% { opacity: .48; transform: translate3d(-2.5%, 0, 0) scaleX(.96); }
    55% { opacity: .82; }
    100% { opacity: .62; transform: translate3d(3%, 1px, 0) scaleX(1.04); }
  }

  @keyframes wb-mist-y {
    0% { opacity: .48; transform: translate3d(0, -2%, 0) scaleY(.97); }
    55% { opacity: .8; }
    100% { opacity: .6; transform: translate3d(1px, 3%, 0) scaleY(1.04); }
  }

  @keyframes wb-comet-flight {
    0% { opacity: 0; clip-path: inset(0 100% 0 0 round 999px); }
    25% { opacity: .45; }
    60% { opacity: .3; clip-path: inset(0 0 0 0 round 999px); }
    100% { opacity: 0; clip-path: inset(0 0 0 0 round 999px); }
  }

  @keyframes wb-press-hold {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: .55; transform: scale(.84); }
  }

  @keyframes wb-halo-breathe {
    from { opacity: .55; transform: translate(-50%, -50%) scale(.88); }
    to { opacity: .95; transform: translate(-50%, -50%) scale(1.05); }
  }

  @keyframes wb-click-core {
    0%, 54% { opacity: 1; }
    100% { opacity: 0; }
  }

  @keyframes wb-click-ring {
    0% { opacity: .74; transform: translate(-50%, -50%) scale(.65); }
    100% { opacity: 0; transform: translate(-50%, -50%) scale(2.15); }
  }

  @media (prefers-reduced-motion: reduce) {
    .wb-frame, .wb-edge, .wb-frame::after { animation: none !important; }
    .wb-pointer { transition: opacity 220ms ease-out; }
    .wb-pointer::before { animation: none; opacity: .8; }
    .wb-pointer[data-pressed="true"]::after { animation: none; }
    .wb-comet { display: none; }
    .wb-click-core, .wb-click-ring { animation: none; opacity: .72; transform: translate(-50%, -50%); }
  }
`;
function Kr() {
  return `(() => {
    const existingState = window.__zebbernWebBridgeVisuals;
    if (existingState && existingState.host && existingState.host.isConnected &&
        existingState.host.getAttribute(${JSON.stringify(Hr)}) === ${JSON.stringify(Ur)}) {
      return 'already-mounted';
    }
    // An older build's surface (or a host without page state) fails the
    // version gate above — remove it along with its timers before remounting.
    if (existingState && existingState.hideTimer != null) clearTimeout(existingState.hideTimer);
    if (existingState && existingState.motionFrame != null) cancelAnimationFrame(existingState.motionFrame);
    if (existingState && existingState.timers) {
      existingState.timers.forEach((timer) => clearTimeout(timer));
    }
    if (existingState && existingState.host) existingState.host.remove();

    const stale = document.querySelector('[${Hr}]');
    if (stale) stale.remove();

    const host = document.createElement('div');
    host.id = ${JSON.stringify(Br)};
    host.setAttribute(${JSON.stringify(Hr)}, ${JSON.stringify(Ur)});
    host.setAttribute('aria-hidden', 'true');
    host.style.setProperty('all', 'initial', 'important');
    host.style.setProperty('position', 'fixed', 'important');
    host.style.setProperty('inset', '0', 'important');
    host.style.setProperty('z-index', '2147483647', 'important');
    host.style.setProperty('pointer-events', 'none', 'important');
    host.style.setProperty('display', 'block', 'important');

    const shadow = host.attachShadow({ mode: 'open' });
    // A <style> ELEMENT is subject to the page's own CSP: sites serving
    // style-src without 'unsafe-inline' (e.g. KiwiVM) silently drop the whole
    // stylesheet, which is what blew the pointer SVG up to viewport size.
    // Constructed stylesheets go through the CSSOM instead and are not gated
    // by style-src, so the surface renders fully even on those pages. The
    // <style> element remains only as a fallback for engines without
    // constructable stylesheets.
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(${JSON.stringify(Gr)});
      shadow.adoptedStyleSheets = [sheet];
    } catch (sheetError) {
      const style = document.createElement('style');
      style.textContent = ${JSON.stringify(Gr)};
      shadow.appendChild(style);
    }
    const shell = document.createElement('div');
    shell.innerHTML = ${JSON.stringify(Wr)};
    shadow.appendChild(shell.firstElementChild);
    document.documentElement.appendChild(host);

    window.__zebbernWebBridgeVisuals = {
      host,
      shadow,
      pointer: shadow.querySelector('.wb-pointer'),
      trails: shadow.querySelector('.wb-trails'),
      effects: shadow.querySelector('.wb-effects'),
      lastX: null,
      lastY: null,
      currentX: null,
      currentY: null,
      targetX: null,
      targetY: null,
      motionFrame: null,
      lastFrameAt: null,
      hideTimer: null,
      timers: new Set(),
    };
    return 'mounted';
  })()`;
}
function qr() {
  return `(() => {
    const state = window.__zebbernWebBridgeVisuals;
    if (state && state.hideTimer != null) clearTimeout(state.hideTimer);
    if (state && state.motionFrame != null) cancelAnimationFrame(state.motionFrame);
    if (state && state.timers) {
      state.timers.forEach((timer) => clearTimeout(timer));
      state.timers.clear();
    }
    if (state && state.host) state.host.remove();
    document.querySelectorAll('[${Hr}]').forEach((node) => node.remove());
    delete window.__zebbernWebBridgeVisuals;
    return 'removed';
  })()`;
}
function Jr(e, t, n) {
  let r = Number.isFinite(e) ? e : 0,
    i = Number.isFinite(t) ? t : 0;
  return `(() => {
    ${Kr()};
    const state = window.__zebbernWebBridgeVisuals;
    if (!state || !state.pointer || !state.trails || !state.effects) return 'unavailable';

    const x = Math.max(2, Math.min(window.innerWidth - 2, ${JSON.stringify(r)}));
    const y = Math.max(2, Math.min(window.innerHeight - 2, ${JSON.stringify(i)}));
    const hasPrevious = Number.isFinite(state.lastX) && Number.isFinite(state.lastY);
    const reducedMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (hasPrevious) {
      const dx = x - state.lastX;
      const dy = y - state.lastY;
      const distance = Math.hypot(dx, dy);
      if (distance > 3) {
        const comet = document.createElement('i');
        comet.className = 'wb-comet';
        comet.style.left = state.lastX + 'px';
        comet.style.top = (state.lastY - 12) + 'px';
        comet.style.width = distance + 'px';
        comet.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
        const plume = document.createElement('i');
        plume.className = 'wb-comet-plume';
        comet.appendChild(plume);
        state.trails.appendChild(comet);
        const trailTimer = setTimeout(() => {
          comet.remove();
          if (state.timers) state.timers.delete(trailTimer);
        }, 840);
        if (state.timers) state.timers.add(trailTimer);
      }
    }

    const setPointerPosition = (nextX, nextY) => {
      state.pointer.style.transform =
        'translate3d(' + nextX + 'px,' + nextY + 'px,0)';
    };

    if (!Number.isFinite(state.currentX) || !Number.isFinite(state.currentY) || !hasPrevious) {
      if (state.motionFrame != null) cancelAnimationFrame(state.motionFrame);
      state.motionFrame = null;
      state.lastFrameAt = null;
      state.currentX = x;
      state.currentY = y;
      state.targetX = x;
      state.targetY = y;
      setPointerPosition(x, y);
    } else {
      state.targetX = x;
      state.targetY = y;

      if (reducedMotion) {
        if (state.motionFrame != null) cancelAnimationFrame(state.motionFrame);
        state.motionFrame = null;
        state.lastFrameAt = null;
        state.currentX = x;
        state.currentY = y;
        setPointerPosition(x, y);
      } else if (state.motionFrame == null) {
        const step = (now) => {
          state.motionFrame = null;
          if (!Number.isFinite(state.currentX) || !Number.isFinite(state.currentY) ||
              !Number.isFinite(state.targetX) || !Number.isFinite(state.targetY)) {
            state.lastFrameAt = null;
            return;
          }

          const previous = state.lastFrameAt == null ? now - 1000 / 60 : state.lastFrameAt;
          const elapsed = Math.min(50, Math.max(1, now - previous));
          state.lastFrameAt = now;
          const dx = state.targetX - state.currentX;
          const dy = state.targetY - state.currentY;
          const distance = Math.hypot(dx, dy);
          if (distance <= 0.45) {
            state.currentX = state.targetX;
            state.currentY = state.targetY;
            setPointerPosition(state.currentX, state.currentY);
            state.lastFrameAt = null;
            return;
          }

          const alpha = 1 - Math.exp(-elapsed / 82);
          state.currentX += dx * alpha;
          state.currentY += dy * alpha;
          setPointerPosition(state.currentX, state.currentY);
          state.motionFrame = requestAnimationFrame(step);
        };
        state.motionFrame = requestAnimationFrame(step);
      }
    }

    state.pointer.dataset.visible = 'true';
    state.pointer.dataset.pressed =
      (${JSON.stringify(n)} === 'down' || ${JSON.stringify(n)} === 'drag') ? 'true' : 'false';

    if (${JSON.stringify(n)} === 'click' || ${JSON.stringify(n)} === 'up') {
      const burst = document.createElement('i');
      burst.className = 'wb-click';
      burst.style.left = x + 'px';
      burst.style.top = y + 'px';
      burst.innerHTML = '<i class="wb-click-ring"></i><i class="wb-click-ring"></i><i class="wb-click-core"></i>';
      state.effects.appendChild(burst);
      const burstTimer = setTimeout(() => {
        burst.remove();
        if (state.timers) state.timers.delete(burstTimer);
      }, 940);
      if (state.timers) state.timers.add(burstTimer);
    }

    state.lastX = x;
    state.lastY = y;
    if (state.hideTimer != null) clearTimeout(state.hideTimer);
    state.hideTimer = setTimeout(() => {
      state.pointer.dataset.visible = 'false';
      state.pointer.dataset.pressed = 'false';
      if (state.motionFrame != null) cancelAnimationFrame(state.motionFrame);
      state.motionFrame = null;
      state.lastFrameAt = null;
      state.lastX = null;
      state.lastY = null;
      state.currentX = null;
      state.currentY = null;
      state.targetX = null;
      state.targetY = null;
      state.hideTimer = null;
    }, ${Vr});
    return { x, y, effect: ${JSON.stringify(n)} };
  })()`;
}
async function Yr(e, t, n, r) {
  try {
    await E(e, `Runtime.evaluate`, {
      expression: Jr(t, n, r),
      returnByValue: !0,
    });
  } catch {}
}
var Xr = 300;
async function Zr(e, t, n) {
  if (t.snapshot !== !0) return n;
  await new Promise((e) => setTimeout(e, Xr));
  try {
    return await sn(e, (t) => {
      let { tree: r, truncated: i } = Tn(t, {
        tabId: e,
      });
      return {
        ...n,
        page_snapshot: r,
        ...(i
          ? {
              page_snapshot_truncated: !0,
            }
          : {}),
      };
    });
  } catch (e) {
    return {
      ...n,
      page_snapshot_error: e.message,
    };
  }
}
var Qr = class {
  name = `click`;
  async execute(e) {
    let t = e.target ?? e.selector;
    if (!t) throw Error(`click: selector is required (CSS selector or @e ref)`);
    let n = await D(e._tabId),
      r = n.id;
    await T(n.id);
    let i = await mr(r, t, `click`),
      a = await gr(
        r,
        i,
        `function() {
        // 'instant' overrides page CSS \`scroll-behavior: smooth\` — otherwise
        // the rect read below reflects a mid-animation position and the
        // pointer visual renders at stale coordinates.
        this.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        const rect = this.getBoundingClientRect();
        return {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          visible: rect.width > 0 && rect.height > 0,
          tag: this.tagName,
          text: (this.textContent || '').slice(0, 100),
        };
      }`,
        `click`
      );
    return (
      a?.visible && Number.isFinite(a.x) && Number.isFinite(a.y) && (await Yr(r, a.x, a.y, `click`)),
      await gr(
        r,
        i,
        `function() {
        this.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        this.click();
      }`,
        `click`
      ),
      Zr(r, e, {
        success: !0,
        tag: a?.tag ?? ``,
        text: a?.text ?? ``,
        ...(await gr(
          r,
          i,
          `function(){let h=this.href||this.getAttribute('href')||'';return h?{href:h,download:this.hasAttribute('download')}:null}`,
          `click`
        ).catch(() => null)),
      })
    );
  }
};
function $r(e, t) {
  let n = JSON.stringify(t);
  return `
    const __target = ${e};
    __target.focus();
    if (__target.isContentEditable) {
      const __sel = window.getSelection();
      if (__sel) {
        const __range = document.createRange();
        __range.selectNodeContents(__target);
        __sel.removeAllRanges();
        __sel.addRange(__range);
      }
      let __inserted = false;
      try {
        __inserted = document.execCommand('insertText', false, ${n});
      } catch (_e) {
        __inserted = false;
      }
      if (!__inserted) {
        __target.textContent = ${n};
        __target.dispatchEvent(new InputEvent('input', {
          inputType: 'insertText',
          data: ${n},
          bubbles: true,
        }));
      }
      await new Promise(__r => setTimeout(__r, 0)); let __live=__target; if(!__live.isConnected){ const __id=__live.id; __live=(__id&&document.getElementById(__id))||null; } if(!__live||!__live.isConnected) return { success: false, tag: __target.tagName, mode: 'contenteditable', error: 'The editor replaced the field and discarded the inserted text. Click the field and use key_type.' }; const __got=(__live.innerText||__live.textContent||''); if(${n}&&!__got.includes(${n})) return { success: false, tag: __live.tagName, mode: 'contenteditable', error: 'The editor discarded the inserted text. Click the field and use key_type.' }; return { success: true, tag: __live.tagName, mode: 'contenteditable' };
    }
    const __isNative =
      (typeof HTMLInputElement !== 'undefined' && __target instanceof HTMLInputElement) ||
      (typeof HTMLTextAreaElement !== 'undefined' && __target instanceof HTMLTextAreaElement);
    if (!__isNative) {
      // Calling the native value setter on a non-input (custom element / rich
      // editor) throws "Illegal invocation". Return a clear, catchable error so
      // callers can fall back to real keystroke insertion instead.
      return { error: 'fill: target is not a native input/textarea (custom or rich editor)' };
    }
    // Pick the value setter of the element's OWN type. The native value setters
    // are brand-checked: HTMLInputElement.prototype's setter throws "Illegal
    // invocation" when called on a <textarea>, and vice versa. (A naive
    // inputSetter-OR-textareaSetter would always pick input's — since it
    // exists — and blow up on every textarea.)
    const __nativeSetter = Object.getOwnPropertyDescriptor(
      __target instanceof HTMLInputElement
        ? window.HTMLInputElement.prototype
        : window.HTMLTextAreaElement.prototype,
      'value',
    )?.set;
    if (__nativeSetter) {
      __nativeSetter.call(__target, ${n});
    } else {
      __target.value = ${n};
    }
    __target.dispatchEvent(new Event('input', { bubbles: true }));
    __target.dispatchEvent(new Event('change', { bubbles: true }));
    return { success: true, tag: __target.tagName, mode: 'value' };
  `;
}
var ei = class {
    name = `fill`;
    async execute(e) {
      let t = e.target ?? e.selector,
        n = e.value;
      if (!t) throw Error(`fill: selector is required (CSS selector or @e ref)`);
      if (n == null) throw Error(`fill: value is required`);
      let r = await D(e._tabId),
        i = r.id;
      return (
        await T(r.id),
        Zr(i, e, ir(t) || me(t) ? await this.fillByRef(i, t, n) : await this.fillBySelector(i, t, n))
      );
    }
    async fillByRef(e, t, n) {
      return await gr(e, await mr(e, t, `fill`), `async function() { ${$r(`this`, n)} }`, `fill`);
    }
    async fillBySelector(e, t, n) {
      let r = await E(e, `Runtime.evaluate`, {
        expression: `(async () => {
        const el = document.querySelector(${JSON.stringify(t)});
        if (!el) return { error: 'element not found: ${t}' };
        ${$r(`el`, n)}
      })()`,
        returnByValue: !0,
        awaitPromise: !0,
      });
      if (r.exceptionDetails) throw selectorError("fill", r.exceptionDetails);
      let i = r.result.value;
      if (i?.error) throw Error(i.error);
      return (
        i || {
          success: !0,
        }
      );
    }
  },
  ti = class {
    name = `mouse_click`;
    async execute(e) {
      let t = e.target ?? e.selector;
      if (!t) throw Error(`mouse_click: selector is required (CSS selector or @e ref)`);
      let n = await D(e._tabId),
        r = n.id;
      await T(n.id);
      let i = await mr(r, t, `mouse_click`),
        { x: a, y: o } = await hr(r, i, `mouse_click`, ` Use 'click' for DOM-level fallback.`),
        s = (
          await E(r, `Runtime.callFunctionOn`, {
            objectId: i,
            functionDeclaration: `function(x, y) {
        const hit = document.elementFromPoint(x, y);
        if (!hit || hit === this || this.contains(hit)) return null;
        let n = this;
        while (n) {
          if (n === hit) return null;
          const root = n.getRootNode ? n.getRootNode() : null;
          n = n.parentElement || (root instanceof ShadowRoot ? root.host : null);
        }
        let desc = hit.tagName.toLowerCase();
        if (hit.id) desc += '#' + hit.id;
        else if (typeof hit.className === 'string' && hit.className.trim()) {
          desc += '.' + hit.className.trim().split(/\\s+/).slice(0, 2).join('.');
        }
        return { desc, text: (hit.textContent || '').trim().slice(0, 80) };
      }`,
            arguments: [
              {
                value: a,
              },
              {
                value: o,
              },
            ],
            returnByValue: !0,
          })
        ).result?.value;
      if (s)
        throw Error(
          `mouse_click: the element's center is covered by <${s.desc}>` +
            (s.text ? ` ("${s.text}")` : ``) +
            ` — a real mouse click would hit that instead. Dismiss/close the covering element first (banner, modal, dropdown), or use 'click' (DOM-level) if clicking through is intended.`
        );
      let c = async () => {
        let t = await E(r, `Runtime.callFunctionOn`, {
          objectId: i,
          functionDeclaration: `function() { return { tag: this.tagName, text: (this.textContent || '').slice(0, 100) }; }`,
          returnByValue: !0,
        });
        (await Yr(r, a, o, `down`),
          await E(r, `Runtime.evaluate`, {
            expression: `(() => {
        window.__wbClickDelivered = false;
        window.__wbClickProbe = () => { window.__wbClickDelivered = true; };
        document.addEventListener('pointerdown', window.__wbClickProbe, { capture: true });
        document.addEventListener('mousedown', window.__wbClickProbe, { capture: true });
      })()`,
          }),
          await E(r, `Input.dispatchMouseEvent`, {
            type: `mouseMoved`,
            x: a,
            y: o,
            button: `none`,
            buttons: 0,
          }),
          await E(r, `Input.dispatchMouseEvent`, {
            type: `mousePressed`,
            x: a,
            y: o,
            button: `left`,
            buttons: 1,
            clickCount: 1,
          }),
          await E(r, `Input.dispatchMouseEvent`, {
            type: `mouseReleased`,
            x: a,
            y: o,
            button: `left`,
            buttons: 0,
            clickCount: 1,
          }),
          await Yr(r, a, o, `click`));
        let n = await E(r, `Runtime.evaluate`, {
          expression: `(() => {
          const installed = !!window.__wbClickProbe;
          const fired = window.__wbClickDelivered === true;
          if (installed) {
            document.removeEventListener('pointerdown', window.__wbClickProbe, { capture: true });
            document.removeEventListener('mousedown', window.__wbClickProbe, { capture: true });
            delete window.__wbClickProbe;
            delete window.__wbClickDelivered;
          }
          return { installed, fired };
        })()`,
          returnByValue: !0,
        });
        if (n.result?.value?.installed === !0 && n.result.value.fired === !1)
          throw Error(
            `mouse_click: the click did not reach the page — no pointerdown/mousedown fired. The tab is likely backgrounded and occluded (another tab in its window is shown, so its render widget is hidden and real input isn't delivered). ` +
              (e.focus_emulation === !0
                ? `Activate the target tab and retry, or use a DOM-level click if that action is appropriate.`
                : `Enable focus emulation for the target tab and retry, or use a DOM-level click if that action is appropriate.`)
          );
        return Zr(r, e, {
          success: !0,
          x: Math.round(a),
          y: Math.round(o),
          tag: t.result.value?.tag ?? ``,
          text: t.result.value?.text ?? ``,
        });
      };
      return e.focus_emulation === !0 ? Oe(r, c) : c();
    }
  },
  ni = new Map(),
  ri = class {
    name = `cdp`;
    async execute(e) {
      let t = e.method;
      if (!t) throw Error(`cdp: method is required (e.g., "Input.dispatchMouseEvent")`);
      if (t === `Target.activateTarget`)
        throw Error(
          `cdp: Target.activateTarget is refused — activating a tab steals the user's focus (Chrome jumps to the foreground and their keystrokes land in that tab). If input does not reach your background tab, call Page.bringToFront on it instead: that turns on focus emulation first and activates the tab only as a last resort.`
        );
      let n = e.params ?? {},
        r = await D(e._tabId),
        i = r.id;
      if ((await T(r.id), t === `Page.bringToFront`)) return ii(i);
      let a;
      try {
        a = await E(i, t, n);
      } catch (error) {
        // Chrome refuses a requestId it has not seen on this tab with a bare code. The ids
        // belong to the tab and the capture that saw them, which the network tool keeps.
        if (/^Network\.get(ResponseBody|RequestPostData)$/.test(t) && /No resource with given (identifier|id)\b/.test(String(error?.message ?? error)))
          throw Object.assign(Error(`cdp: ${t} knows no request "${n.requestId}" on this tab. A requestId belongs to the tab and the capture that saw it.`), {
            recovery: `network with cmd "start" on this tab before the request is made, cmd "list" for its requestId, cmd "detail" for its body.`,
          });
        throw error;
      }
      return (
        t === `Emulation.setFocusEmulationEnabled` && (n.enabled === !0 ? ni.set(i, `on`) : ni.delete(i)),
        a == null
          ? {}
          : typeof a == `object` && !Array.isArray(a)
            ? a
            : {
                value: a,
              }
      );
    }
  };
async function ii(e) {
  let t = ni.get(e);
  return t === `unsupported` || (t === `on` && (await ai(e)))
    ? (await si())
      ? (await E(e, `Page.bringToFront`, {}),
        {
          activation: `window`,
          note: `The tab is in front and has the user's keyboard focus; they were in Chrome and see the switch.`,
        })
      : (await chrome.tabs.update(e, {
          active: !0,
        }),
        {
          activation: `tab`,
          note: `The user is working in another app, so Chrome was left behind it: this tab is now the one its window shows, and the user's focus is untouched. If they need to see or act on the tab, ask them to switch to Chrome.`,
        })
    : (await oi(e))
      ? (ni.set(e, `on`),
        {
          activation: `focus-emulation`,
          note: `Not activated — that would take the user's focus. Focus emulation is on instead: the tab now renders and takes real input as if it were in front, without being switched to. Retry what you were doing, and call Page.bringToFront again only if it still does not work. Send Emulation.setFocusEmulationEnabled {"enabled":false} when you are done with this tab.`,
        })
      : (ni.set(e, `unsupported`),
        {
          activation: `none`,
          note: `Not activated — that would take the user's focus. Focus emulation, which lets a background tab take real input without being switched to, is not available here. Call Page.bringToFront again to activate the tab as a last resort.`,
        });
}
async function ai(e) {
  return (
    (
      await E(e, `Runtime.evaluate`, {
        expression: `document.hasFocus()`,
        returnByValue: !0,
      })
    )?.result?.value === !0
  );
}
async function oi(e) {
  try {
    return (
      await E(e, `Emulation.setFocusEmulationEnabled`, {
        enabled: !0,
      }),
      !0
    );
  } catch (e) {
    if (/wasn't found/.test(String(e))) return !1;
    throw e;
  }
}
async function si() {
  try {
    return (await chrome.windows.getLastFocused()).focused;
  } catch (e) {
    if (Wt(e)) return !1;
    throw e;
  }
}
var ci = class {
    name = `key_type`;
    async execute(e) {
      let t = e.text;
      if (typeof t != `string`) throw Error(`key_type: text is required (string)`);
      let n = await D(e._tabId),
        r = n.id;
      await T(n.id);
      let i = () =>
        E(r, `Input.insertText`, {
          text: t,
        });
      return (
        e.focus_emulation === !0 ? await Oe(r, i) : await i(),
        Zr(r, e, {
          success: !0,
          length: t.length,
        })
      );
    }
  },
  li = {
    alt: {
      bit: 1,
      key: `Alt`,
      code: `AltLeft`,
      vkc: 18,
    },
    ctrl: {
      bit: 2,
      key: `Control`,
      code: `ControlLeft`,
      vkc: 17,
    },
    control: {
      bit: 2,
      key: `Control`,
      code: `ControlLeft`,
      vkc: 17,
    },
    cmd: {
      bit: 4,
      key: `Meta`,
      code: `MetaLeft`,
      vkc: 91,
    },
    meta: {
      bit: 4,
      key: `Meta`,
      code: `MetaLeft`,
      vkc: 91,
    },
    shift: {
      bit: 8,
      key: `Shift`,
      code: `ShiftLeft`,
      vkc: 16,
    },
  },
  ui = li.shift.bit,
  di = null;
async function fi() {
  return (di === null && (di = (await chrome.runtime.getPlatformInfo()).os), di);
}
function pi(e) {
  return e === `mac` ? li.cmd : li.ctrl;
}
var mi = {
  enter: {
    key: `Enter`,
    code: `Enter`,
    vkc: 13,
    text: `\r`,
  },
  return: {
    key: `Enter`,
    code: `Enter`,
    vkc: 13,
    text: `\r`,
  },
  escape: {
    key: `Escape`,
    code: `Escape`,
    vkc: 27,
  },
  esc: {
    key: `Escape`,
    code: `Escape`,
    vkc: 27,
  },
  tab: {
    key: `Tab`,
    code: `Tab`,
    vkc: 9,
  },
  backspace: {
    key: `Backspace`,
    code: `Backspace`,
    vkc: 8,
  },
  delete: {
    key: `Delete`,
    code: `Delete`,
    vkc: 46,
  },
  space: {
    key: ` `,
    code: `Space`,
    vkc: 32,
    text: ` `,
  },
  arrowup: {
    key: `ArrowUp`,
    code: `ArrowUp`,
    vkc: 38,
  },
  arrowdown: {
    key: `ArrowDown`,
    code: `ArrowDown`,
    vkc: 40,
  },
  arrowleft: {
    key: `ArrowLeft`,
    code: `ArrowLeft`,
    vkc: 37,
  },
  arrowright: {
    key: `ArrowRight`,
    code: `ArrowRight`,
    vkc: 39,
  },
  home: {
    key: `Home`,
    code: `Home`,
    vkc: 36,
  },
  end: {
    key: `End`,
    code: `End`,
    vkc: 35,
  },
  pageup: {
    key: `PageUp`,
    code: `PageUp`,
    vkc: 33,
  },
  pagedown: {
    key: `PageDown`,
    code: `PageDown`,
    vkc: 34,
  },
};
function hi(e) {
  let t = e.toLowerCase();
  if (mi[t]) return mi[t];
  let n = t.match(/^f(\d{1,2})$/);
  if (n) {
    let e = parseInt(n[1], 10);
    if (e >= 1 && e <= 12)
      return {
        key: `F${e}`,
        code: `F${e}`,
        vkc: 111 + e,
      };
  }
  if (e.length === 1) {
    if (/^[a-zA-Z]$/.test(e)) {
      let t = e.toLowerCase(),
        n = e.toUpperCase();
      return {
        key: t,
        code: `Key${n}`,
        vkc: n.charCodeAt(0),
        text: t,
      };
    }
    if (/^[0-9]$/.test(e))
      return {
        key: e,
        code: `Digit${e}`,
        vkc: e.charCodeAt(0),
        text: e,
      };
  }
  throw Error(
    `send_keys: unknown key "${e}". Supported: ${Object.keys(mi).join(`, `)}, F1-F12, single letters/digits.`
  );
}
function gi(e, t) {
  let n = e
    .split(`+`)
    .map((e) => e.trim())
    .filter(Boolean);
  if (n.length === 0) throw Error(`send_keys: empty segment`);
  let r = 0,
    i = [];
  for (let e = 0; e < n.length - 1; e++) {
    let a = n[e].toLowerCase(),
      o = a === `mod` ? t : li[a];
    if (o === void 0)
      throw Error(
        `send_keys: "${n[e]}" is not a modifier. Use Alt/Ctrl/Cmd/Meta/Shift, or Mod (auto-resolves to Cmd on Mac, Ctrl on Win/Linux).`
      );
    ((r |= o.bit), i.push(o));
  }
  let a = hi(n[n.length - 1]);
  return {
    modifierBits: r,
    modifierKeys: i,
    spec: a,
  };
}
function _i(e, t) {
  if (!t || e.key.length !== 1 || !/^[a-z]$/.test(e.key)) return e;
  let n = e.key.toUpperCase();
  return {
    ...e,
    key: n,
    text: n,
  };
}
var vi = class {
    name = `send_keys`;
    async execute(e) {
      let t = e.keys;
      if (typeof t != `string` || !t.trim())
        throw Error(
          `send_keys: keys is required (string), e.g. "Enter" or "Mod+A" or "Shift+Tab" or "Enter Escape"`
        );
      let n = e.repeat,
        r = n === void 0 ? 1 : Number(n);
      if (!Number.isInteger(r) || r < 1 || r > 100)
        throw Error(`send_keys: repeat must be an integer in [1, 100]`);
      let i = await fi(),
        a = pi(i),
        o = t
          .trim()
          .split(/\s+/)
          .map((e) => gi(e, a)),
        s = await D(e._tabId),
        c = s.id;
      await T(s.id);
      let l = 0,
        u = async () => {
          for (let e = 0; e < r; e++)
            for (let { modifierBits: e, modifierKeys: t, spec: n } of o) {
              let r = _i(n, (e & ui) !== 0),
                i = 0;
              for (let e of t)
                ((i |= e.bit),
                  await E(c, `Input.dispatchKeyEvent`, {
                    type: `keyDown`,
                    modifiers: i,
                    key: e.key,
                    code: e.code,
                    windowsVirtualKeyCode: e.vkc,
                  }));
              let a =
                (e & ~ui) === 0 && r.text !== void 0
                  ? {
                      text: r.text,
                    }
                  : {};
              (await E(c, `Input.dispatchKeyEvent`, {
                type: `keyDown`,
                modifiers: e,
                key: r.key,
                code: r.code,
                windowsVirtualKeyCode: r.vkc,
                ...a,
              }),
                await E(c, `Input.dispatchKeyEvent`, {
                  type: `keyUp`,
                  modifiers: e,
                  key: r.key,
                  code: r.code,
                  windowsVirtualKeyCode: r.vkc,
                }));
              for (let e = t.length - 1; e >= 0; e--) {
                let n = t[e];
                ((i &= ~n.bit),
                  await E(c, `Input.dispatchKeyEvent`, {
                    type: `keyUp`,
                    modifiers: i,
                    key: n.key,
                    code: n.code,
                    windowsVirtualKeyCode: n.vkc,
                  }));
              }
              l++;
            }
        };
      return (
        e.focus_emulation === !0 ? await Oe(c, u) : await u(),
        Zr(c, e, {
          success: !0,
          dispatched: l,
          os: i,
        })
      );
    }
  },
  yi = class {
    name = `screenshot`;
    async execute(e) {
      let t = await D(e._tabId),
        n = t.id;
      await T(t.id);
      let r = e.format || `png`,
        i = r === `jpeg` ? e.quality || 80 : void 0,
        a = e.target ?? (typeof e.selector == `string` ? e.selector : ``),
        o = {
          format: r,
        };
      if ((i !== void 0 && (o.quality = i), a)) {
        let e = await mr(n, a, `screenshot`);
        await E(n, `Runtime.callFunctionOn`, {
          objectId: e,
          functionDeclaration: `function() { this.scrollIntoView({ block: 'center', inline: 'center' }); }`,
        });
        let t;
        try {
          t = await E(n, `DOM.getBoxModel`, {
            objectId: e,
          });
        } catch (e) {
          throw Error(
            `screenshot: element has no layout box (display:none / detached / zero-size). (CDP: ${e.message})`
          );
        }
        let r = t.model?.border;
        if (!r || r.length < 8)
          throw Error(`screenshot: element has no layout box (display:none / detached / zero-size).`);
        let i = [r[0], r[2], r[4], r[6]],
          s = [r[1], r[3], r[5], r[7]],
          c = Math.min(...i),
          l = Math.min(...s),
          u = Math.max(...i) - c,
          d = Math.max(...s) - l;
        if (u <= 0 || d <= 0) throw Error(`screenshot: element has zero-size box (width=${u}, height=${d}).`);
        o.clip = {
          x: c,
          y: l,
          width: u,
          height: d,
          scale: 1,
        };
      }
      let s = await E(n, `Page.captureScreenshot`, o),
        c = r === `jpeg` ? `image/jpeg` : `image/png`;
      return {
        format: r,
        ...(e.target === void 0
          ? {}
          : {
              target_resolved: !0,
            }),
        dataLength: s.data.length,
        data: s.data,
        mimeType: c,
      };
    }
  },
  bi = class {
    name = `scroll`;
    async execute(e) {
      let t = await D(e._tabId);
      await T(t.id);
      let n = t.id,
        r = e.target ?? (typeof e.selector == `string` && e.selector ? e.selector : void 0);
      if (r)
        return Zr(n, e, {
          scrolled: !0,
          target: r,
          ...(await gr(
            n,
            await mr(n, r, `scroll`),
            `function() {
          this.scrollIntoView({ block: 'center', inline: 'center' });
          const r = this.getBoundingClientRect();
          return { x: Math.round(r.x), y: Math.round(r.y) };
        }`,
            `scroll`
          )),
          ...(e.target === void 0
            ? {}
            : {
                target_resolved: !0,
              }),
        });
      let i = typeof e.text == `string` && e.text ? e.text : void 0;
      if (i) {
        let t = await E(n, `Runtime.evaluate`, {
          expression: Mr(i),
          returnByValue: !0,
          awaitPromise: !0,
        });
        if (t.exceptionDetails)
          throw Error(`scroll failed: ${t.exceptionDetails.text ?? `evaluation error`}`);
        let r = t.result?.value ?? {};
        return r.found === !0
          ? Zr(n, e, {
              scrolled: !0,
              ...r,
            })
          : {
              scrolled: !1,
              ...r,
            };
      }
      let a = e.to === `top` || e.to === `bottom` ? e.to : void 0,
        o = e.direction === `up` ? `up` : `down`,
        s = await E(n, `Runtime.evaluate`, {
          expression: Nr(o, a),
          returnByValue: !0,
        });
      if (s.exceptionDetails) throw Error(`scroll failed: ${s.exceptionDetails.text ?? `evaluation error`}`);
      let c = s.result?.value ?? {};
      return Zr(n, e, {
        scrolled: !0,
        direction: a ?? o,
        ...c,
      });
    }
  },
  xi = {
    letter: [8.5, 11],
    legal: [8.5, 14],
    a4: [8.27, 11.69],
    a3: [11.69, 16.54],
    tabloid: [11, 17],
  },
  Si = class {
    name = `save_as_pdf`;
    async execute(e) {
      let t = await D(e._tabId);
      await T(t.id);
      let n = t.id,
        [r, i] = xi[(e.paper_format || `letter`).toLowerCase()] ?? xi.letter,
        a = typeof e.scale == `number` ? e.scale : 1;
      if (a < 0.1 || a > 2) throw Error(`save_as_pdf: scale must be in [0.1, 2.0], got ${a}`);
      let o = await E(n, `Page.printToPDF`, {
        printBackground: e.print_background !== !1,
        landscape: !!e.landscape,
        scale: a,
        paperWidth: r,
        paperHeight: i,
        preferCSSPageSize: !0,
      });
      if (!o?.data) throw Error(`save_as_pdf: CDP Page.printToPDF returned no data`);
      let s = ``;
      try {
        s =
          (
            await E(n, `Runtime.evaluate`, {
              expression: `document.title`,
              returnByValue: !0,
            })
          ).result?.value ?? ``;
      } catch {}
      return {
        ...(await kiWorkspaceSavePdf(o.data, e.file_name)),
        mimeType: `application/pdf`,
        dataLength: o.data.length,
        pageTitle: s,
        requestedFileName: e.file_name || ``,
        note: `PDF download started; see its returned state. Added to task outputs.`,
      };
    }
  },
  Ci = `upload needs Chrome's per-extension file access, which is off by default. Ask the user to open chrome://extensions, find cert-x, open Details, and turn on "Allow access to file URLs", then retry. The extension cannot turn this on for them.`;
async function wi() {
  try {
    if (await chrome.extension.isAllowedFileSchemeAccess()) return null;
  } catch {
    return null;
  }
  return Error(Ci);
}
var Ti = `function(payloads) {
  const anchor = this;
  const isFileInput = (el) => el instanceof HTMLInputElement && el.type === 'file';
  const cssPath = (el) => {
    if (el.id) return '#' + CSS.escape(el.id);
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.documentElement) {
      const parent = cur.parentElement;
      const tag = cur.tagName.toLowerCase();
      if (!parent) { parts.unshift(tag); break; }
      const same = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
      parts.unshift(same.length === 1 ? tag : tag + ':nth-of-type(' + (same.indexOf(cur) + 1) + ')');
      if (parent.id) { parts.unshift('#' + CSS.escape(parent.id)); break; }
      cur = parent;
    }
    return parts.join(' > ');
  };
  const describe = (input) => ({
    selector: cssPath(input),
    ...(input.name ? { name: input.name } : {}),
    ...(input.accept ? { accept: input.accept } : {}),
    ...(input.multiple ? { multiple: true } : {}),
    ...((input.labels && input.labels[0] && input.labels[0].textContent.trim())
      ? { label: input.labels[0].textContent.trim().slice(0, 80) }
      : input.getAttribute('aria-label') ? { label: input.getAttribute('aria-label') } : {}),
  });
  const all = () => Array.from(document.querySelectorAll('input[type="file"]'));

  let input = null;
  if (anchor === document) {
    const inputs = all();
    if (inputs.length === 1) input = inputs[0];
    else if (inputs.length === 0) return { error: 'no file input on this page' };
    else return { success: false, fileInputs: inputs.map(describe), hint: 'several file inputs on this page — call again with one of them as selector' };
  } else if (isFileInput(anchor)) {
    input = anchor;
  } else if (anchor instanceof HTMLLabelElement && isFileInput(anchor.control)) {
    input = anchor.control;
  } else {
    input = anchor.querySelector('input[type="file"]');
    if (!input) {
      return {
        error: 'selector matched <' + anchor.tagName.toLowerCase() + '>, which holds no file input',
        candidates: all().map(describe),
      };
    }
  }
  if (payloads.length > 1 && !input.multiple) {
    return { error: 'this file input accepts a single file; ' + payloads.length + ' were given' };
  }
  const dt = new DataTransfer();
  for (const p of payloads) {
    const bin = atob(p.data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    dt.items.add(new File([bytes], p.name, { type: p.type }));
  }
  input.files = dt.files;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return {
    success: true,
    selector: cssPath(input),
    files: Array.from(input.files).map((f) => ({ name: f.name, size: f.size, type: f.type })),
  };
}`,
  Ei = class {
    name = `upload`;
    async execute(e) {
      if (e.target !== void 0 && !ir(e.target)) throw Error(`upload: target must be a semantic locator`);
      let t = ir(e.target) ? e.target : typeof e.selector == `string` && e.selector ? e.selector : void 0,
        n = Array.isArray(e.files) ? e.files : [],
        r = Array.isArray(e._payloads) ? e._payloads : [];
      if (r.length === 0 && n.length === 0)
        throw Error(
          "upload: give `attachments` (attachment_ids from the <context> block) or `files` (absolute local paths)"
        );
      let i = await D(e._tabId),
        a = i.id;
      if ((await T(i.id), r.length > 0)) return this.injectPayloads(a, t, r);
      if (!t) throw Error('upload: `files` needs a selector for the <input type="file">');
      return this.setInputPaths(a, t, n);
    }
    async setInputPaths(e, t, n) {
      let r;
      if (ir(t) || me(t))
        r = {
          objectId: await mr(e, t, `upload`),
        };
      else {
        let { nodeId: n } = await E(e, `DOM.querySelector`, {
          nodeId: (await E(e, `DOM.getDocument`)).root.nodeId,
          selector: t,
        });
        if (!n) throw Error(`upload: element not found: ${t}`);
        r = {
          nodeId: n,
        };
      }
      try {
        await E(e, `DOM.setFileInputFiles`, {
          files: n,
          ...r,
        });
      } catch (e) {
        throw (await wi()) ?? e;
      }
      return {
        success: !0,
        selector: t,
        fileCount: n.length,
        files: n,
      };
    }
    async injectPayloads(e, t, n) {
      let r = await E(e, `Runtime.callFunctionOn`, {
        objectId: await this.resolveAnchor(e, t),
        functionDeclaration: Ti,
        arguments: [
          {
            value: n,
          },
        ],
        returnByValue: !0,
      });
      if (r.exceptionDetails)
        throw Error(`upload: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
      let i = r.result.value;
      if (i?.error) {
        let e = i.candidates ? ` ${JSON.stringify(i.candidates)}` : ``;
        throw Error(`upload: ${i.error}${e}`);
      }
      return (
        i ?? {
          success: !0,
        }
      );
    }
    async resolveAnchor(e, t) {
      if (t !== void 0 && (ir(t) || me(t))) return mr(e, t, `upload`);
      let { result: n, exceptionDetails: r } = await E(e, `Runtime.evaluate`, {
        expression: t === void 0 ? `document` : `document.querySelector(${JSON.stringify(t)})`,
      });
      if (r)
        throw Error(`upload: invalid selector ${JSON.stringify(t)}: ${r.exception?.description ?? r.text}`);
      if (!n.objectId || n.subtype === `null`) throw Error(`upload: element not found: ${t}`);
      return n.objectId;
    }
  },
  Di = class {
    name = `close_tab`;
    async execute(e) {
      let t = e._tabId;
      if (t == null)
        return {
          success: !0,
          closed: !1,
          reason: `session has no tab`,
        };
      if (Array.isArray(e._ownedTabIds) && !e._ownedTabIds.includes(t))
        return {
          success: !1,
          closed: !1,
          reason: `refusing to close a tab this caller does not own`,
        };
      try {
        return (
          await chrome.tabs.remove(t),
          {
            success: !0,
            closed: !0,
          }
        );
      } catch {
        return {
          success: !0,
          closed: !1,
          reason: `tab already closed`,
        };
      }
    }
  },
  Oi = class {
    name = `list_tabs`;
    async execute(e) {
      let t = Ai(e);
      if (t.length === 0)
        return {
          success: !0,
          tabs: [],
        };
      let n = ki(e),
        r = [];
      for (let e of t)
        try {
          let t = await chrome.tabs.get(e),
            i;
          if (t.groupId != null && t.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE)
            try {
              i = (await chrome.tabGroups.get(t.groupId)).title;
            } catch {}
          r.push({
            tabId: t.id,
            url: t.url ?? ``,
            title: t.title ?? ``,
            active: t.active,
            groupTitle: i,
            borrowed: n.has(e),
          });
        } catch {}
      return {
        success: !0,
        tabs: r,
      };
    }
  };
function ki(e) {
  let t = e._ownedTabIds;
  if (!Array.isArray(t)) return new Set();
  let n = new Set(t),
    r = e._tabIds ?? [];
  return new Set(r.filter((e) => !n.has(e)));
}
function Ai(e) {
  let t = e._tabIds;
  if (Array.isArray(t) && t.length > 0) return t;
  let n = e._tabId;
  return n == null ? [] : [n];
}
var ji = class {
    name = `list_browser_tabs`;
    async execute() {
      return {
        success: !0,
        tabs: (await chrome.tabs.query({}))
          .filter((e) => e.id != null)
          .map((e) => ({
            tabId: e.id,
            windowId: e.windowId,
            url: e.url ?? ``,
            title: e.title ?? ``,
            active: e.active,
            ...(e.openerTabId == null
              ? {}
              : {
                  openerTabId: e.openerTabId,
                }),
          })),
      };
    }
  },
  Mi = class {
    name = `attach_tab`;
    async execute(e) {
      let t = e.tabId;
      if (typeof t != `number` || !Number.isInteger(t) || t <= 0)
        throw Error(`attach_tab: tabId must be a positive integer`);
      let n = await chrome.tabs.get(t);
      return (
        await T(t),
        je(t),
        {
          success: !0,
          tabId: t,
          url: n.url ?? ``,
          title: n.title ?? ``,
          borrowed: !e._ownedTabIds?.includes(t),
        }
      );
    }
  },
  Ni = class {
    name = `activate_tab`;
    async execute(e) {
      let t = await D(e._tabId),
        n = t.id;
      return (
        await chrome.tabs.update(n, {
          active: !0,
        }),
        e.focus_window === !0 &&
          (await chrome.windows.update(t.windowId, {
            focused: !0,
          })),
        {
          success: !0,
          tabId: n,
          windowId: t.windowId,
          active: !0,
        }
      );
    }
  },
  Pi = class {
    name = `close_session`;
    async execute(e) {
      let t = Fi(e);
      if (e.dry_run === !0 || e.dryRun === !0)
        return {
          success: !0,
          dryRun: !0,
          closed: 0,
          tabs: t,
        };
      if (t.length === 0)
        return {
          success: !0,
          closed: 0,
        };
      let n = 0;
      for (let e of t)
        try {
          (await chrome.tabs.remove(e), n++);
        } catch {}
      return {
        success: !0,
        closed: n,
      };
    }
  };
function Fi(e) {
  let t = e._ownedTabIds;
  if (Array.isArray(t)) return t;
  let r = e._tabId;
  return r == null ? [] : [r];
}
function Ii() {
  if (!this.isConnected)
    return {
      connected: !1,
      visible: !1,
      enabled: !1,
    };
  let e = this.getBoundingClientRect(),
    t = getComputedStyle(this),
    n = e.width > 0 && e.height > 0 && t.display !== `none` && ![`hidden`, `collapse`].includes(t.visibility),
    r = !this.matches(`:disabled`);
  for (let e = this; e;) {
    e.getAttribute(`aria-disabled`)?.toLowerCase() === `true` && (r = !1);
    let t = e.getRootNode();
    e = e.parentElement || (t instanceof ShadowRoot ? t.host : null);
  }
  return {
    connected: !0,
    visible: n,
    enabled: r,
  };
}
function Li(e, t) {
  return t === `hidden`
    ? !e.connected || !e.visible
    : e.connected
      ? t === `visible`
        ? e.visible
        : t === `enabled`
          ? e.enabled
          : !e.enabled
      : !1;
}
var Ri = {
  timeoutMs: 1e4,
  minTimeoutMs: 500,
  maxTimeoutMs: 6e4,
  pollMs: 300,
};
function zi(e, t, n = Ri.pollMs) {
  let r = [];
  if (
    (e.text &&
      r.push(
        `if (document.body && document.body.innerText.toLowerCase().includes(${JSON.stringify(e.text.toLowerCase())})) return { matched: 'text' };`
      ),
    e.textGone &&
      r.push(
        `if (!document.body || !document.body.innerText.toLowerCase().includes(${JSON.stringify(e.textGone.toLowerCase())})) return { matched: 'text_gone' };`
      ),
    e.selector &&
      r.push(`{
      const el = document.querySelector(${JSON.stringify(e.selector)});
      if (el) {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        if (r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none') {
          return { matched: 'selector' };
        }
      }
    }`),
    r.length === 0)
  )
    throw Error(`buildWaitExpression: at least one condition is required`);
  return `(async () => {
  const startedAt = Date.now();
  const deadline = startedAt + ${t};
  const check = () => {
    ${r.join(`
    `)}
    return null;
  };
  await ${kiExpandClosedJs};
  while (true) {
    const hit = check();
    if (hit) return { ok: true, waitedMs: Date.now() - startedAt, ...hit };
    if (Date.now() >= deadline) {
      return { ok: false, timedOut: true, waitedMs: Date.now() - startedAt };
    }
    await new Promise((r) => setTimeout(r, ${n}));
  }
})()`;
}
var Bi = class {
    name = `wait`;
    async execute(e) {
      let t = (e) => (typeof e == `string` && e.length > 0 ? e : void 0),
        n = {
          text: t(e.text),
          textGone: t(e.text_gone),
          selector: t(e.selector),
        },
        r = t(e.frame),
        i = e.target;
      if (i !== void 0 && !ir(i)) throw Error(`wait: target must be a semantic locator`);
      if (i && (n.text || n.textGone || n.selector || r))
        throw Error(`wait: target cannot be combined with other conditions`);
      let a = e.state ?? `visible`;
      if (e.state !== void 0 && (!i || ![`visible`, `hidden`, `enabled`, `disabled`].includes(e.state)))
        throw Error(`wait: state requires a target and must be visible, hidden, enabled, or disabled`);
      if ((ir(i) && ar(i, `wait`), !n.text && !n.textGone && !n.selector && !r && !i))
        throw Error(
          `wait: provide at least one condition — text (appears), text_gone (disappears), selector (becomes visible), or frame (an embedded document shows up). For plain delays use the condition you are actually waiting for instead.`
        );
      let o = Number(e.timeout_ms ?? Ri.timeoutMs),
        s = Number.isFinite(o) ? Math.min(Math.max(o, Ri.minTimeoutMs), Ri.maxTimeoutMs) : Ri.timeoutMs,
        c = (await D(e._tabId)).id;
      if ((await T(c), i && ir(i))) {
        let t = Date.now();
        for (;;) {
          try {
            let n = await E(c, `Runtime.callFunctionOn`, {
              objectId: await mr(c, i, `wait`),
              functionDeclaration: Ii.toString(),
              returnByValue: !0,
            });
            if (n.exceptionDetails || !n.result?.value)
              throw Error(
                `wait: could not read target state: ${n.exceptionDetails?.text ?? `missing result`}`
              );
            if (Li(n.result.value, a))
              return Zr(c, e, {
                ok: !0,
                matched: `target`,
                state: a,
                waitedMs: Date.now() - t,
              });
          } catch (n) {
            if (!(n instanceof nr && n.count === 0)) throw n;
            if (a === `hidden`)
              return Zr(c, e, {
                ok: !0,
                matched: `target`,
                state: a,
                waitedMs: Date.now() - t,
              });
          }
          if (Date.now() - t >= s)
            return {
              ok: !1,
              timedOut: !0,
              state: a,
              waitedMs: Date.now() - t,
              note: `Target did not become ${a}. Read the page before retrying.`,
            };
          await new Promise((e) => setTimeout(e, Math.min(Ri.pollMs, s - (Date.now() - t))));
        }
      }
      if (r) return await this.waitForFrame(c, r, s, e);
      let l = await E(c, `Runtime.evaluate`, {
        expression: zi(n, s),
        returnByValue: !0,
        awaitPromise: !0,
      });
      if (l.exceptionDetails) throw Error(`wait failed: ${l.exceptionDetails.text ?? `evaluation error`}`);
      let u = l.result?.value ?? {};
      return u.ok === !0
        ? Zr(c, e, u)
        : {
            ok: !1,
            timedOut: !0,
            waitedMs: u.waitedMs ?? s,
            note: `Condition not met within ${s}ms. Re-check the page state (find/snapshot), or retry with a longer timeout_ms.`,
          };
    }
    async waitForFrame(e, t, n, r) {
      let i = t.trim().toLowerCase(),
        a = i === `any` || i === `*` || i === `true`,
        o = i.replace(/^#/, ``),
        s = Date.now(),
        c = async () => {
          let t = await Zn(e),
            n = t.viewport ? t.viewport.w * t.viewport.h : 0,
            r = a
              ? t.frames.filter((e) => n > 0 && e.visibleArea >= n * 0.25)
              : t.all.filter((e) => e.handle.toLowerCase() === i || e.url.toLowerCase().includes(o));
          for (let t of r) if (await Qn(e, t)) return t;
          return null;
        };
      for (;;) {
        let i = await c();
        if (i)
          return Zr(e, r, {
            ok: !0,
            matched: `frame`,
            frame: i.handle || i.url.slice(0, 120),
            url: i.url.slice(0, 200),
            ...(i.viewer
              ? {
                  viewer: i.viewer,
                }
              : {}),
            waitedMs: Date.now() - s,
          });
        if (Date.now() - s >= n)
          return {
            ok: !1,
            timedOut: !0,
            waitedMs: Date.now() - s,
            note: a
              ? `No embedded document filling a large part of the screen appeared within ${String(n)}ms. The page may not have one — read it with read_page, or retry with a longer timeout_ms. Smaller frames are listed by snapshot.`
              : `No embedded document matching "${t}" appeared within ${String(n)}ms. Call snapshot to see which frames the page has.`,
          };
        await new Promise((e) => setTimeout(e, Ri.pollMs));
      }
    }
  },
  Vi = class {
    name = "dialog";
    async execute(args, view) {
      if (!["status","accept","dismiss"].includes(args.action))
        throw Error('dialog: action is required — one of "status", "accept", "dismiss"');
      const {id} = await D(args._tabId);
      await T(id);
      const result = await respondToDialog({
        current:g,
        clear:v,
        respond:(tabId,answer)=>E(tabId,"Page.handleJavaScriptDialog",answer)
      },id,view,args);
      if (result.success) await ke(id);
      return result;
    }
  },
  Hi = `function(valuesJson) {
  if (this.tagName !== 'SELECT') {
    return { error: 'select_option: element is not a native <select> (tag: ' + (this.tagName || '?').toLowerCase() + '). For custom dropdown widgets, use click to open the menu, then click the option.' };
  }
  const values = JSON.parse(valuesJson);
  const options = Array.from(this.options).map((o, i) => ({
    index: i,
    value: o.value,
    label: (o.label || o.text || '').trim(),
    selected: o.selected,
  }));
  if (values.length === 0) {
    return { options: options.map(({ value, label, selected }) => ({ value, label, selected })), multiple: this.multiple };
  }
  if (!this.multiple && values.length > 1) {
    return { error: 'select_option: this <select> is single-choice but ' + values.length + ' values were given.' };
  }
  const picked = [];
  for (const want of values) {
    const wantStr = String(want);
    const lower = wantStr.toLowerCase();
    const match = options.find((o) => o.value === wantStr)
      || options.find((o) => o.label.toLowerCase() === lower);
    if (!match) {
      const available = options.map((o) => o.label + ' (value=' + o.value + ')').join(', ');
      return { error: 'select_option: no option matches "' + wantStr + '". Available: ' + available.slice(0, 600) };
    }
    picked.push(match.index);
  }
  if (this.multiple) {
    Array.from(this.options).forEach((o, i) => { o.selected = picked.indexOf(i) !== -1; });
  } else {
    this.selectedIndex = picked[0];
  }
  this.dispatchEvent(new Event('input', { bubbles: true }));
  this.dispatchEvent(new Event('change', { bubbles: true }));
  return { success: true, selected: picked.map((i) => options[i].label || options[i].value) };
}`,
  Ui = class {
    name = `select_option`;
    async execute(e) {
      let t = e.target ?? e.selector;
      if (!t) throw Error(`select_option: selector is required (CSS selector or @e ref)`);
      let n = Array.isArray(e.values) ? e.values.map(String) : typeof e.value == `string` ? [e.value] : [],
        r = (await D(e._tabId)).id;
      return (
        await T(r),
        Zr(
          r,
          e,
          (await gr(r, await mr(r, t, `select_option`), Hi, `select_option`, [
            {
              value: JSON.stringify(n),
            },
          ])) ?? {
            success: !0,
          }
        )
      );
    }
  },
  Wi = class {
    name = `hover`;
    async execute(e) {
      let t = e.target ?? e.selector;
      if (!t) throw Error(`hover: selector is required (CSS selector or @e ref)`);
      let n = (await D(e._tabId)).id;
      await T(n);
      let r = await mr(n, t, `hover`),
        { x: i, y: a } = await hr(n, r, `hover`);
      await Yr(n, i, a, `move`);
      let o = () =>
        E(n, `Input.dispatchMouseEvent`, {
          type: `mouseMoved`,
          x: i,
          y: a,
          button: `none`,
          buttons: 0,
        });
      e.focus_emulation === !0 ? await Oe(n, o) : await o();
      let s = await gr(
        n,
        r,
        `function() { return { tag: this.tagName, text: (this.textContent || '').trim().slice(0, 100) }; }`,
        `hover`
      );
      return Zr(n, e, {
        success: !0,
        x: Math.round(i),
        y: Math.round(a),
        tag: s?.tag ?? ``,
        text: s?.text ?? ``,
      });
    }
  },
  Gi = `function() {
  const role = this.getAttribute('role');
  const radio = this instanceof HTMLInputElement && this.type === 'radio' || role === 'radio';
  if (this instanceof HTMLInputElement && ['checkbox', 'radio'].includes(this.type)) {
    return { supported: true, checked: this.indeterminate ? 'mixed' : this.checked, radio };
  }
  if (['checkbox', 'switch', 'menuitemcheckbox', 'radio', 'menuitemradio'].includes(role)) {
    const checked = this.getAttribute('aria-checked');
    return { supported: true, checked: checked === 'mixed' ? 'mixed' : checked === 'true', radio };
  }
  return { supported: false, checked: false, radio: false };
}`,
  Ki = class {
    name = `set_checked`;
    async execute(e) {
      let t = e.target ?? e.selector;
      if (!t) throw Error(`set_checked: target is required`);
      if (typeof e.checked != `boolean`) throw Error(`set_checked: checked must be a boolean`);
      let n = e.checked,
        r = (await D(e._tabId)).id;
      await T(r);
      let i = async (g) =>
          gr(r, await mr(r, t, g ? `set_checked` : `set_checked (verify)`), Gi, `set_checked`),
        a = await i(!0);
      if (!a.supported) throw Error(`set_checked: target is not a checkbox, switch, or radio control`);
      if (a.radio && !n) throw Error(`set_checked: radio controls cannot be unchecked directly`);
      if (a.checked === n)
        return Zr(r, e, {
          success: !0,
          checked: n,
          changed: !1,
          verified: !0,
        });
      for (let a = 0; a < 2; a++) {
        await new ti().execute({
          ...e,
          target: t,
          _tabId: r,
          focus_emulation: e.focus_emulation === !0,
          snapshot: !1,
        });
        for (let t = 0; t < 4; t++) {
          t > 0 && (await new Promise((e) => setTimeout(e, 100)));
          try {
            let t = await i();
            if (t.supported && t.checked === n)
              return Zr(r, e, {
                success: !0,
                checked: n,
                changed: !0,
                verified: !0,
              });
          } catch (e) {
            if (!(e instanceof nr && e.count === 0)) throw e;
          }
        }
      }
      throw Error(
        `set_checked: click was delivered but the requested state could not be verified; read the page before retrying`
      );
    }
  },
  qi = `function(target) {
  const rs = this.getBoundingClientRect();
  const rt = target.getBoundingClientRect();
  const sx = rs.x + rs.width / 2, sy = rs.y + rs.height / 2;
  const tx = rt.x + rt.width / 2, ty = rt.y + rt.height / 2;
  const fire = (el, type, x, y, buttons, PointerCtor) => {
    const init = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0,
      buttons,
    };
    if (PointerCtor) {
      el.dispatchEvent(new PointerCtor(type.replace('mouse', 'pointer'), { ...init, pointerId: 1, isPrimary: true, pointerType: 'mouse' }));
    }
    el.dispatchEvent(new MouseEvent(type, init));
  };
  const P = typeof PointerEvent === 'function' ? PointerEvent : null;
  fire(this, 'mousemove', sx, sy, 0, null);
  fire(this, 'mousedown', sx, sy, 1, P);
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = sx + (tx - sx) * t, y = sy + (ty - sy) * t;
    const under = document.elementFromPoint(x, y) || target;
    fire(under, 'mousemove', x, y, 1, P);
  }
  fire(target, 'mousemove', tx, ty, 1, P);
  fire(target, 'mouseup', tx, ty, 0, P);
  return { mode: 'pointer', from: { x: Math.round(sx), y: Math.round(sy) }, to: { x: Math.round(tx), y: Math.round(ty) } };
}`,
  Ji = `function(target) {
  const dt = new DataTransfer();
  const rs = this.getBoundingClientRect();
  const rt = target.getBoundingClientRect();
  const fire = (type, el, x, y) => {
    const ev = new DragEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: x,
      clientY: y,
      dataTransfer: dt,
    });
    el.dispatchEvent(ev);
    return ev;
  };
  const sx = rs.x + rs.width / 2, sy = rs.y + rs.height / 2;
  const tx = rt.x + rt.width / 2, ty = rt.y + rt.height / 2;
  fire('dragstart', this, sx, sy);
  fire('dragenter', target, tx, ty);
  const over = fire('dragover', target, tx, ty);
  fire('drop', target, tx, ty);
  fire('dragend', this, tx, ty);
  // A drop target signals acceptance by preventDefault() on dragover.
  // from/to ride along so the caller can replay the gesture on the pointer
  // visual layer (press → drag → release).
  return { mode: 'html5', dropAccepted: over.defaultPrevented, from: { x: Math.round(sx), y: Math.round(sy) }, to: { x: Math.round(tx), y: Math.round(ty) } };
}`,
  Yi = class {
    name = `drag`;
    async execute(e) {
      let t = e.from,
        n = e.to;
      if (!t || !n) throw Error(`drag: both "from" and "to" are required (CSS selector or @e ref)`);
      let r = (await D(e._tabId)).id;
      await T(r);
      let i = await mr(r, t, `drag`),
        a = await mr(r, n, `drag`),
        o = await gr(
          r,
          i,
          (
            await gr(
              r,
              i,
              `function() {
        this.scrollIntoView({ block: 'center', inline: 'center' });
        return { draggable: this.draggable === true };
      }`,
              `drag`
            )
          )?.draggable
            ? Ji
            : qi,
          `drag`,
          [
            {
              objectId: a,
            },
          ]
        ),
        s = o?.from,
        c = o?.to;
      if (
        (s &&
          c &&
          Number.isFinite(s.x) &&
          Number.isFinite(s.y) &&
          Number.isFinite(c.x) &&
          Number.isFinite(c.y) &&
          (await Yr(r, s.x, s.y, `down`), await Yr(r, c.x, c.y, `drag`), await Yr(r, c.x, c.y, `up`)),
        o?.mode === `html5`)
      ) {
        if (o.dropAccepted === !1)
          throw Error(
            `drag: the drop target did not accept the drag (dragover was not prevented), so the drag had no effect. Confirm the target is a valid drop zone and the source actually uses HTML5 drag-and-drop.`
          );
        return Zr(r, e, {
          success: !0,
          ...o,
        });
      }
      return Zr(r, e, {
        dispatched: !0,
        verified: !1,
        ...o,
        note: `Drag sequence dispatched, but a pointer-driven target gives no signal that it actually reordered — this is NOT a confirmed success. Verify with snapshot. If nothing changed, the component likely requires trusted input events or a user hand-off.`,
      });
    }
  };
async function Xi(e, t) {
  try {
    await chrome.tabs.get(e);
  } catch {
    throw Error(`No tab with given id: ${e}`);
  }
  throw t;
}
function Zi(e) {
  let t = !1,
    n = !1,
    r = (r, i) => {
      r === e && (i.status === `loading` && (t = !0), t && i.status === `complete` && (n = !0));
    };
  return (
    chrome.tabs.onUpdated.addListener(r),
    {
      completed: () => n,
      cancel: () => chrome.tabs.onUpdated.removeListener(r),
    }
  );
}
async function Qi(e, t, n, r) {
  let i = Date.now() + 3e4;
  for (; Date.now() < i;) {
    let i, a;
    try {
      [i, a] = await Promise.all([E(e, `Page.getNavigationHistory`), chrome.tabs.get(e)]);
    } catch (t) {
      await Xi(e, t);
    }
    if ((i.currentIndex !== t || a.url !== n || r.completed()) && a.status === `complete`)
      try {
        let t = await E(e, `Runtime.evaluate`, {
          expression: `document.readyState`,
          returnByValue: !0,
        });
        if (t.result?.value === `interactive` || t.result?.value === `complete`) return;
      } catch {}
    await new Promise((e) => setTimeout(e, 100));
  }
  throw Error(`history navigation: page load timeout (30s)`);
}
function $i(e) {
  let t = !1,
    n,
    r,
    i = new Promise((e, t) => {
      ((n = e), (r = t));
    }),
    a = (r, i) => {
      r === e && (i.status === `loading` && (t = !0), t && i.status === `complete` && (c(), n()));
    },
    o = (t) => {
      t === e && (c(), r(Error(`No tab with given id: ${e}`)));
    },
    s = setTimeout(() => {
      (c(), r(Error(`reload: page load timeout (30s)`)));
    }, 3e4),
    c = () => {
      (clearTimeout(s), chrome.tabs.onUpdated.removeListener(a), chrome.tabs.onRemoved.removeListener(o));
    };
  return (
    chrome.tabs.onUpdated.addListener(a),
    chrome.tabs.onRemoved.addListener(o),
    {
      finished: i,
      cancel: c,
    }
  );
}
var ea = class {
    constructor(e) {
      this.name = e;
    }
    async execute(e) {
      let t = await D(e._tabId),
        n = t.id;
      if ((await T(n), this.name === `reload`)) {
        let e = $i(n);
        try {
          (await E(n, `Page.reload`), await e.finished);
        } catch (t) {
          (e.cancel(), await Xi(n, t));
        }
        return {
          success: !0,
          tabId: n,
        };
      }
      let r = await E(n, `Page.getNavigationHistory`),
        i = r.currentIndex + (this.name === `go_back` ? -1 : 1),
        a = r.entries[i];
      if (!a)
        return {
          success: !1,
          tabId: n,
          reason: `no_history_entry`,
        };
      let o = Zi(n);
      try {
        (await E(n, `Page.navigateToHistoryEntry`, {
          entryId: a.id,
        }),
          await Qi(n, r.currentIndex, t.url, o));
      } catch (e) {
        await Xi(n, e);
      } finally {
        o.cancel();
      }
      return {
        success: !0,
        tabId: n,
      };
    }
  },
  ta = class extends ea {
    constructor() {
      super(`go_back`);
    }
  },
  na = class extends ea {
    constructor() {
      super(`go_forward`);
    }
  },
  ra = class extends ea {
    constructor() {
      super(`reload`);
    }
  },
  ia = new Map(),
  aa = new Map(),
  oa = !1,
  sa = new Map();
function ca(e, t) {
  let n = (aa.get(e) ?? Promise.resolve()).catch(() => {}).then(t);
  return (
    aa.set(e, n),
    n
      .finally(() => {
        aa.get(e) === n && aa.delete(e);
      })
      .catch(() => {}),
    n
  );
}
function la(e) {
  (sa.delete(e), clearTimeout(ia.get(e)?.timer), ia.delete(e));
}
