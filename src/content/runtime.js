// Selection cards live in a closed shadow root. A reinjection replaces the
// previous instance on this page, including its selection and DOM listeners.
function startToolbar() {
  const controller = new AbortController();
  const { signal } = controller;
  const replaced = chrome.runtime.id + ":selection:wxt:content-script-started";
  document.dispatchEvent(
    new CustomEvent(replaced, {
      detail: {
        contentScriptName: "selection",
        messageId: Math.random().toString(36).slice(2),
      },
    })
  );
  document.addEventListener(replaced, () => controller.abort(), {
    signal,
  });
  startSelection({
    get isInvalid() {
      if (!chrome.runtime?.id) controller.abort();
      return signal.aborted;
    },
    addEventListener(target, event, listener, options) {
      target.addEventListener(event, listener, {
        ...options,
        signal,
      });
    },
    onMessage(listener) {
      chrome.runtime.onMessage.addListener(listener);
      signal.addEventListener("abort", () => chrome.runtime?.onMessage?.removeListener(listener), {
        once: true,
      });
    },
    async observe(read, subscribe, apply) {
      let changed = false;
      const unsubscribe = subscribe(value => {
        changed = true;
        apply(value);
      });
      signal.addEventListener("abort", unsubscribe, {once: true});
      const initial = await read();
      if (!changed && !signal.aborted) apply(initial);
    },
    onInvalidated(callback) {
      signal.addEventListener("abort", callback, {
        once: true,
      });
    },
  });
}

// Reuse recently typeset fragments while an answer streams. Limit this cache
// to the last 128 formulas so detached DOM nodes cannot grow for the life of a tab.
const mathCache = new Map();
function rememberFormula(key, fragment) {
  if (mathCache.size >= 128) mathCache.delete(mathCache.keys().next().value);
  mathCache.set(key, fragment);
}
const documentsWithFonts = new WeakSet();
function registerMathFonts(doc) {
  if (!doc.fonts || typeof FontFace === "undefined" || documentsWithFonts.has(doc)) return;
  documentsWithFonts.add(doc);
  for (const { family, style, weight, data } of mathFonts) {
    const bytes = Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0));
    const face = new FontFace("certXSelection_" + family, bytes, {
      style,
      weight,
      display: "block",
    });
    doc.fonts.add(face);
    face.loaded.catch(() => {});
  }
}
