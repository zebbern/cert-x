var toolbarGap = 8;
var toolbarPadding = 8;
var toolbarDelay = 110;
function toolbarPosition(e, t, n) {
  const r = (e, t) => Math.max(toolbarPadding, Math.min(e, Math.max(toolbarPadding, t - toolbarPadding)));
  const i = e.y - toolbarGap - t.height >= toolbarPadding;
  return {
    x: r(e.x - t.width / 2, n.width - t.width),
    y: r(i ? e.y - toolbarGap - t.height : e.y + toolbarGap, n.height - t.height),
    side: i ? "above" : "below",
  };
}
function selectionBounds(e, t = currentSelection(e)?.range ?? null) {
  if (!t) return null;
  const n =
    e.direction === "backward" || (e.focusNode === t.startContainer && e.focusOffset === t.startOffset);
  const r = t.cloneRange();
  r.collapse(n);
  const i = r.getClientRects()[0];
  if (i)
    return {
      x: i.left,
      y: (i.top + i.bottom) / 2,
    };
  const a = t.getClientRects();
  const o = n ? a[0] : a[a.length - 1];
  return o
    ? {
        x: n ? o.left : o.right,
        y: (o.top + o.bottom) / 2,
      }
    : null;
}
function createSelectionToolbar(options) {
  const t = document.createElement("cert-x-selection-toolbar");
  const n = t.attachShadow({
    mode: "closed",
  });
  const r = isolateEvents(t, n);
  const i = document.createElement("style");
  i.textContent = `
    :host { all: initial; }
    /* Hairline border and layered shadows share the card's palette. */
    .bar {
      position: fixed;
      z-index: 2147483647;
      display: flex;
      align-items: center;
      box-sizing: border-box;
      border: 0.5px solid rgba(0, 0, 0, 0.08);
      border-radius: 8px;
      background: #ffffff;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05),
        0 4px 12px rgba(0, 0, 0, 0.08),
        0 12px 28px rgba(0, 0, 0, 0.1);
      color: rgba(0, 0, 0, 0.9);
      font-family: "PingFang SC", -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans GB", "Microsoft YaHei", Helvetica, Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
      user-select: none;
      opacity: 0;
      transform: translateY(var(--enter-y)) scale(0.96);
      transition: opacity 180ms cubic-bezier(0.23, 1, 0.32, 1),
        transform 180ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .bar.dark {
      border-color: rgba(255, 255, 255, 0.1);
      background: #292929;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3),
        0 4px 12px rgba(0, 0, 0, 0.35),
        0 12px 28px rgba(0, 0, 0, 0.4);
      color: rgba(255, 255, 255, 0.84);
    }
    .bar.shown { opacity: 1; transform: translateY(0) scale(1); }
    .bar.hiding {
      opacity: 0;
      transform: translateY(var(--enter-y)) scale(0.96);
      transition-duration: ${toolbarDelay}ms;
    }
    .bar { cursor: grab; }
    .bar > button { cursor: grab; }
    /* Keep the visual width unchanged; give 4px at either side and 4px at
       top/bottom to dragging rather than action activation. */
    .action-hitbox { position: absolute; inset: 4px; cursor: pointer; border-radius: 4px; }
    .bar > button:hover, .bar > button:active { background: transparent; }
    .action-hitbox:hover { background: rgba(0,0,0,0.04); }
    .action-hitbox:active { background: rgba(0,0,0,0.08); }
    .dark .bar > button:hover, .bar.dark > button:hover, .bar.dark > button:active { background: transparent; }
    .dark .action-hitbox:hover { background: rgba(255,255,255,0.08); }
    .dark .action-hitbox:active { background: rgba(255,255,255,0.14); }
    .bar.dragging .action-hitbox { cursor: grabbing; background: transparent; }
    .bar.dragging, .bar.dragging > button { cursor: grabbing; }
    .close-wrap { position: absolute; right: 0; top: 0; width: 0; height: 100%; }
    .close-wrap > button.close { position: absolute; right: -5px; top: -5px; width: 14px; height: 14px; padding: 0; justify-content: center; opacity: 0; visibility: hidden; pointer-events: none; border-radius: 5px; background: #fff; border: none; box-shadow: 0 1px 3px rgba(0,0,0,0.12); color: #666; transition: opacity 120ms ease-out; }
    .dark button.close { color: #d0d0d0; background: #292929; }
    .bar:has(> .action-pin:hover) button.close,
    .bar:has(> .action-pin:focus-visible) button.close,
    .close-wrap:hover button.close, .close-wrap:focus-within button.close,
    .close-wrap.open button.close { opacity: 1; visibility: visible; pointer-events: auto; }
    .close-wrap > button.close:hover, .close-wrap > button.close:focus-visible { background: #fff; color: #222; }
    .dark .close-wrap > button.close:hover, .dark .close-wrap > button.close:focus-visible { background: #292929; color: #fff; }
    button:focus-visible { outline: 2px solid currentColor; outline-offset: -3px; }
    .close-menu { --menu-x: -3px; --menu-y: 0px; visibility: hidden; pointer-events: none; position: absolute; left: 0; top: 0; width: max-content; max-width: calc(100vw - 16px); transition: visibility 0s 80ms; }
    .close-menu[data-side="bottom"] { --menu-x: 0px; --menu-y: -3px; }
    .close-menu[data-side="top"] { --menu-x: 0px; --menu-y: 3px; }
    /* A transparent bridge keeps the hover path continuous across the gap. */
    .close-menu::before { content: ''; position: absolute; left: -6px; top: 0; bottom: 0; width: 6px; }
    .close-menu[data-side="bottom"]::before { left: 0; right: 0; top: -6px; bottom: auto; width: auto; height: 6px; }
    .close-menu[data-side="top"]::before { left: 0; right: 0; top: auto; bottom: -6px; width: auto; height: 6px; }
    .close-wrap.open .close-menu { visibility: visible; pointer-events: auto; transition-delay: 0s; }
    /* Animate the painted panel only; the hover bridge stays stationary. */
    .close-menu .menu-panel { opacity: 0; transform: translate(var(--menu-x), var(--menu-y)); transition: opacity 80ms ease-out, transform 80ms ease-out; }
    .close-wrap.open .menu-panel { opacity: 1; transform: translate(0, 0); transition-duration: 120ms; transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1); }
    .menu-panel { padding: 4px; background: #fff; border: 0.5px solid rgba(0,0,0,0.08); border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.12); }
    .dark .menu-panel { background: #292929; border-color: rgba(255,255,255,0.14); }
    .menu-panel button { display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 0; width: 100%; height: 32px; min-height: 0; padding: 7px 9px; font-size: 13px; line-height: 18px; border-radius: 6px; font-weight: 400; }
    .menu-panel button::before { display: none; }
    .menu-panel > button + button { margin-top: 1px; }
    .menu-note { margin: 4px 9px 0; padding: 8px 0 5px; border-top: 0.5px solid rgba(0,0,0,0.1); white-space: nowrap; font-size: 11px; line-height: 16px; color: #737373; }
    .dark .menu-note { color: #aaa; border-top-color: rgba(255,255,255,0.1); }
    .menu-note a { color: #3976c5; text-decoration: none; cursor: pointer; }
    .menu-note a:hover { text-decoration: underline; }
    .dark .menu-note a { color: #94bcf1; }
    .menu-panel small { font-size: 11px; line-height: 16px; color: #737373; }
    .dark .menu-panel small { color: #aaa; }
    .menu-panel button:hover, .menu-panel button:focus-visible { background: #f5f5f5; }
    .dark .menu-panel button:hover, .dark .menu-panel button:focus-visible { background: #363636; }
    button {
      flex: none;
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      box-sizing: border-box;
      height: 30px;
      padding: 0 11px;
      border: none;
      background: transparent;
      color: inherit;
      font-family: inherit;
      font-size: 13px;
      font-weight: 500;
      line-height: 18px;
      white-space: nowrap;
      cursor: pointer;
      transition: background-color 120ms ease-out;
    }
    button:hover, button:focus-visible { background: rgba(0, 0, 0, 0.04); }
    .dark button:hover, .dark button:focus-visible { background: rgba(255, 255, 255, 0.08); }
    button:active { background: rgba(0, 0, 0, 0.08); }
    .dark button:active { background: rgba(255, 255, 255, 0.14); }
    /* The end buttons carry the bar's rounding on their side. */
    button:first-child { border-radius: 8px 0 0 8px; }
    .bar > button:last-of-type { border-radius: 0 8px 8px 0; }
    /* Inset hairlines between the items — a short centred rule, not a seam
       across the bar's full height. */
    button + button::before {
      content: '';
      position: absolute;
      left: -0.25px;
      top: 50%;
      transform: translateY(-50%);
      width: 0.5px;
      height: 14px;
      background: rgba(0, 0, 0, 0.1);
    }
    .dark button + button::before { background: rgba(255, 255, 255, 0.1); }
    /* The mark on the Ask cert-x entry. */
    .mark { display: inline-flex; width: 14px; height: 14px; flex: none; }
    .mark svg { width: 100%; height: 100%; display: block; }
    @media (prefers-reduced-motion: reduce) { .bar, .close-menu, .close-menu .menu-panel { transition: none; } .close-menu .menu-panel { transform: none; } }
    @media print { :host { display: none; } }
  `;
  const a = document.createElement("div");
  a.className = options.theme === "dark" ? "bar dark" : "bar";
  a.setAttribute("role", "toolbar");
  a.addEventListener("mousedown", (e) => e.preventDefault());
  for (let t of options.items) {
    const n = document.createElement("button");
    n.type = "button";
    if (t.action === "pin") {
      n.classList.add("action-pin");
      const e = document.createElement("span");
      e.className = "mark";
      e.setAttribute("aria-hidden", "true");
      e.innerHTML = actionSvg;
      n.append(e);
    }
    n.append(document.createTextNode(t.label));
    const r = document.createElement("span");
    r.className = "action-hitbox";
    r.setAttribute("aria-hidden", "true");
    n.append(r);
    n.addEventListener("click", (n) => {
      n.stopPropagation();
      if (!(n.detail !== 0 && !n.composedPath().includes(r))) {
        v();
        options.onSelect(t.action);
      }
    });
    a.append(n);
  }
  const o = options.language === "en";
  const s = document.createElement("div");
  s.className = "close-wrap";
  const c = document.createElement("button");
  c.type = "button";
  c.className = "close";
  c.setAttribute("aria-label", o ? "Toolbar options" : "划词工具栏选项");
  c.setAttribute("aria-haspopup", "menu");
  c.setAttribute("aria-expanded", "false");
  c.innerHTML = `<svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m3 3 6 6m0-6-6 6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`;
  const l = document.createElement("div");
  l.className = "close-menu";
  l.setAttribute("aria-hidden", "true");
  const u = document.createElement("div");
  u.className = "menu-panel";
  u.setAttribute("role", "menu");
  const d = [
    {
      label: o ? "Temporarily hide on this site" : "此网站暂时隐藏",
      action: () => {
        v();
        options.onHideSite?.();
      },
    },
    {
      label: o ? "Turn off selection toolbar" : "关闭划词工具栏",
      action: () => {
        v();
        options.onDisable?.();
      },
    },
  ];
  for (let e of d) {
    const t = document.createElement("button");
    t.type = "button";
    t.setAttribute("role", "menuitem");
    const n = document.createElement("span");
    n.textContent = e.label;
    t.append(n);
    t.addEventListener("click", e.action);
    u.append(t);
  }
  const f = document.createElement("div");
  f.className = "menu-note";
  const p = document.createElement("a");
  p.href = "#extension-settings";
  p.textContent = o ? "extension settings" : "扩展设置页";
  p.addEventListener("click", (t) => {
    t.preventDefault();
    t.stopPropagation();
    m(false);
    options.onOpenSettings?.();
  });
  f.append(
    document.createTextNode(o ? "Re-enable in " : "可在"),
    p,
    document.createTextNode(o ? "" : "重新启用")
  );
  u.append(f);
  l.append(u);
  s.append(c, l);
  a.append(s);
  const m = (e) => {
    s.classList.toggle("open", e);
    c.setAttribute("aria-expanded", String(e));
    l.setAttribute("aria-hidden", String(!e));
    if (e) {
      const e = c.getBoundingClientRect();
      const t = s.getBoundingClientRect();
      const n = l.offsetWidth;
      const r = l.offsetHeight;
      const i = window.innerWidth - toolbarPadding - e.right - 6 >= n;
      const o = a.getBoundingClientRect();
      const u = (e, t) => Math.max(toolbarPadding, Math.min(e, t));
      const d = u(i ? e.right + 6 : o.right - n, window.innerWidth - toolbarPadding - n);
      const f = o.bottom + 6;
      const p = o.top - 6 - r;
      const m = !i && f + r > window.innerHeight - toolbarPadding && p >= toolbarPadding;
      const h = u(i ? e.top : m ? p : f, window.innerHeight - toolbarPadding - r);
      l.dataset.side = i ? "right" : m ? "top" : "bottom";
      l.style.left = `${d - t.left}px`;
      l.style.top = `${h - t.top}px`;
    }
  };
  s.addEventListener("focusout", (e) => {
    if (!s.contains(e.relatedTarget)) {
      m(false);
    }
  });
  s.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      c.focus();
      m(false);
      e.stopPropagation();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      m(true);
      const t = Array.from(u.querySelectorAll("button"));
      t[
        (t.indexOf(n.activeElement) + (e.key === "ArrowDown" ? 1 : t.length - 1) + t.length) % t.length
      ]?.focus();
      e.stopPropagation();
    }
  });
  c.addEventListener("click", (e) => {
    e.stopPropagation();
    m(!s.classList.contains("open"));
  });
  n.append(i, a);
  let h = false;
  let g = null;
  let _ = null;
  const v = () => {
    if (!h) {
      h = true;
      m(false);
      re();
      document.removeEventListener("mousedown", y, true);
      document.removeEventListener("scroll", O, true);
      window.removeEventListener("resize", O);
      if (g !== null) {
        cancelAnimationFrame(g);
      }
      if (_ !== null) {
        cancelAnimationFrame(_);
      }
      a.classList.add("hiding");
      setTimeout(() => {
        r();
        t.remove();
      }, toolbarDelay);
    }
  };
  const y = (e) => {
    if (!e.composedPath().includes(t)) {
      v();
    }
  };
  (document.body ?? document.documentElement).appendChild(t);
  const b = {
    width: a.offsetWidth,
    height: a.offsetHeight,
  };
  const C = options.anchor.getBoundingClientRect();
  const {
    x: T,
    y: E,
    side: D,
  } = toolbarPosition(options.end, b, {
    width: window.innerWidth,
    height: window.innerHeight,
  });
  a.style.setProperty("--enter-y", D === "above" ? "4px" : "-4px");
  a.style.transformOrigin = D === "above" ? "50% 100%" : "50% 0%";
  a.style.left = `${T}px`;
  a.style.top = `${E}px`;
  let ee = T - C.left;
  let te = E - (D === "above" ? C.top : C.bottom);
  let ne = false;
  const re = trackSelection(
    a,
    a,
    (e, t) => {
      ee += e - parseFloat(a.style.left);
      te += t - parseFloat(a.style.top);
      a.style.left = `${e}px`;
      a.style.top = `${t}px`;
    },
    {
      threshold: 4,
      shouldStart: (e) => !e.composedPath().includes(s),
      onStart: () => {
        ne = true;
        m(false);
        if (g !== null) {
          cancelAnimationFrame(g);
        }
        g = null;
      },
      onEnd: () => {
        ne = false;
      },
    }
  );
  const O = () => {
    if (!(ne || g !== null)) {
      g = requestAnimationFrame(() => {
        g = null;
        const t = options.anchor.getBoundingClientRect();
        const n = options.anchor.commonAncestorContainer.isConnected && (t.width > 0 || t.height > 0);
        a.style.visibility = n ? "" : "hidden";
        if (n) {
          a.style.left = `${t.left + ee}px`;
          a.style.top = `${(D === "above" ? t.top : t.bottom) + te}px`;
        }
      });
    }
  };
  document.addEventListener("mousedown", y, true);
  document.addEventListener("scroll", O, {
    capture: true,
    passive: true,
  });
  window.addEventListener("resize", O);
  _ = requestAnimationFrame(() => {
    _ = null;
    a.classList.add("shown");
  });
  return v;
}
function pauseSite(e, t) {
  const n = `selection_site_pause:${e}`;
  const r = (e, r) => {
    if (r === "local" && e[n]) {
      t(e[n].newValue === true);
    }
  };
  chrome.storage.onChanged.addListener(r);
  let i = chrome.storage.local.remove(n).catch(() => {});
  return {
    reset() {
      i = chrome.storage.local.remove(n).catch(() => {});
      return i;
    },
    async hide() {
      await i;
      await chrome.storage.local.set({
        [n]: true,
      });
    },
    release() {
      chrome.storage.onChanged.removeListener(r);
    },
  };
}
var toolbarKey = "selection_trigger_enabled";
async function readToolbar() {
  return (await chrome.storage.local.get(toolbarKey))[toolbarKey] !== false;
}
async function toolbarEnabled() {
  try {
    return await readToolbar();
  } catch {
    return true;
  }
}
async function setToolbarEnabled(e) {
  try {
    await chrome.storage.local.set({
      [toolbarKey]: e,
    });
  } catch (e) {
    console.warn("[storage] selection-trigger setting save failed", e);
  }
}
function onToolbarChange(e) {
  const t = (t, n) => {
    if (n !== "local") return;
    const r = t[toolbarKey];
    if (!(!r || (r.oldValue !== false) == (r.newValue !== false))) {
      e(r.newValue !== false);
    }
  };
  chrome.storage.onChanged.addListener(t);
  return () => chrome.storage.onChanged.removeListener(t);
}
