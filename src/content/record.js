import {record as recordPage} from "@rrweb/record";

function selectorFor(element) {
  const t = element.getAttribute("id");
  if (t) return `#${CSS.escape(t)}`;
  const n = element.getAttribute("data-testid") || element.getAttribute("data-test-id");
  if (n) return `[data-testid="${CSS.escape(n)}"]`;
  const r = element.tagName.toLowerCase();
  if ((r === "input" || r === "textarea" || r === "select") && element.getAttribute("name"))
    return `${r}[name="${CSS.escape(element.getAttribute("name"))}"]`;
  const i = element.getAttribute("aria-label");
  if (i) return `${element.tagName.toLowerCase()}[aria-label="${CSS.escape(i)}"]`;
  const a = [];
  let o = element;
  for (; o && o !== document.body && a.length < 4;) {
    let e = `${o.tagName.toLowerCase()}${Array.from(o.classList)
      .filter((e) => e && !e.includes(":"))
      .slice(0, 2)
      .map((e) => `.${CSS.escape(e)}`)
      .join("")}`;
    const t = o.parentElement;
    if (t) {
      const n = Array.from(t.children).filter((e) => e.tagName === o.tagName);
      if (n.length > 1) {
        e += `:nth-of-type(${n.indexOf(o) + 1})`;
      }
    }
    a.unshift(e);
    o = t;
  }
  return a.join(" > ") || element.tagName.toLowerCase();
}
var controlSelector = [
  "button",
  "a[href]",
  "input",
  "textarea",
  "select",
  "summary",
  "label",
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="menuitemradio"]',
  '[role="menuitemcheckbox"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="treeitem"]',
  '[role="radio"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="combobox"]',
  '[contenteditable="true"]',
].join(", ");
function controlFor(element) {
  if (!(element instanceof Element)) return null;
  const t = element.closest(controlSelector);
  return t && !isContainer(t) ? t : element;
}
var containerTags = new Set([
  "HTML",
  "BODY",
  "MAIN",
  "NAV",
  "HEADER",
  "FOOTER",
  "ASIDE",
  "SECTION",
  "FORM",
  "UL",
  "OL",
]);
function isContainer(element) {
  return containerTags.has(element.tagName) || (element.textContent || "").trim().length > 60
    ? true
    : element.querySelectorAll("*").length > 12;
}
function isEditable(element) {
  if (!element) return false;
  const t = element.tagName.toLowerCase();
  if (t === "textarea") return true;
  if (t === "input") {
    const t = (element.type || "text").toLowerCase();
    return !["submit", "button", "checkbox", "radio", "file", "range", "color"].includes(t);
  }
  return element.getAttribute("contenteditable") === "true";
}
function inputText(element) {
  const t = element.tagName.toLowerCase();
  if (t === "input") {
    const t = element;
    return t.type === "password" ? "" : t.value || "";
  }
  return t === "textarea"
    ? element.value || ""
    : (element.getAttribute("contenteditable") === "true" && element.textContent) || "";
}
function labelledBy(element) {
  const t = element.getAttribute("aria-labelledby");
  if (!t) return "";
  const n = element.ownerDocument;
  return t
    .split(/\s+/)
    .map((e) => (e && n?.getElementById(e)?.textContent?.trim()) || "")
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}
function inputLabel(element) {
  if (element.tagName.toLowerCase() !== "input") return "";
  const t = (element.type || "text").toLowerCase();
  return t === "button" || t === "submit" || t === "reset"
    ? (element.getAttribute("value") || "").trim()
    : "";
}
function hasLabel(element) {
  return !!(
    element.getAttribute("aria-label")?.trim() ||
    labelledBy(element) ||
    inputLabel(element) ||
    (element.textContent || "").trim() ||
    element.getAttribute("title")?.trim() ||
    element.getAttribute("alt")?.trim()
  );
}
function parentLabel(element) {
  if (hasLabel(element)) return "";
  let t = element.parentElement;
  const n = element.ownerDocument?.body;
  for (let e = 0; t && t !== n && e < 6; e++) {
    const e = (t.textContent || "").replace(/\s+/g, " ").trim();
    if (e && e.length <= 60) return e.slice(0, 80);
    t = t.parentElement;
  }
  return "";
}
function stepLabel(element) {
  const t = element.getAttribute("aria-label");
  if (t && t.trim()) return t.trim();
  const n = labelledBy(element);
  if (n) return n;
  const r = inputLabel(element);
  if (r) return r;
  const i = element.getAttribute("placeholder");
  if (i) return i;
  const a = element.textContent?.trim();
  return a
    ? a.slice(0, 80)
    : element.getAttribute("title") ||
        parentLabel(element) ||
        element.getAttribute("name") ||
        element.tagName.toLowerCase();
}
function roleFor(element) {
  const t = element.getAttribute("role");
  if (t) return t;
  const n = element.tagName.toLowerCase();
  if (n === "input") {
    const t = (element.type || "text").toLowerCase();
    return t === "submit" || t === "button" || t === "file"
      ? "button"
      : t === "checkbox"
        ? "checkbox"
        : t === "radio"
          ? "radio"
          : "textbox";
  }
  return n === "a"
    ? "link"
    : n === "button"
      ? "button"
      : n === "select"
        ? "combobox"
        : n === "textarea"
          ? "textbox"
          : "";
}
function accessibleName(element) {
  const t = element.getAttribute("aria-label");
  if (t && t.trim()) return t.trim();
  const n = labelledBy(element);
  if (n) return n;
  const r = inputLabel(element);
  if (r) return r;
  const i = element.getAttribute("placeholder");
  if (i && i.trim()) return i.trim();
  const a = element.getAttribute("title");
  if (a && a.trim()) return a.trim();
  const o = element.getAttribute("alt");
  return o && o.trim() ? o.trim() : (element.textContent || "").trim().slice(0, 120);
}
function shortText(element) {
  return (element.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120);
}
var attributeNames = [
  "id",
  "name",
  "type",
  "role",
  "href",
  "aria-label",
  "aria-labelledby",
  "aria-checked",
  "checked",
  "title",
  "placeholder",
  "alt",
  "value",
  "data-testid",
];
function elementAttributes(element) {
  const t = {};
  for (let n of attributeNames) {
    const r = element.getAttribute(n);
    if (r) {
      t[n] = r;
    }
  }
  return t;
}
// Flush short batches by time and busy recordings by size. Debounce page
// changes so bursts of related DOM updates produce a single notification.
const batchSize = 50;
const flushDelay = 2000;
const settleDelay = 350;
const notificationInterval = 1200;
function initializeRecorder() {
  let armed = false;
  let sessionName = "";
  let n = null;
  let r = null;
  let events = [];
  let flushTimer = null;
  let o = null;
  let s = null;
  let lastCapture = 0;
  let l = location.href;
  const u = (e) => {
    try {
      chrome.runtime
        .sendMessage({
          type: "RECORD_STEP",
          payload: e,
        })
        ?.catch(() => {});
    } catch {}
  };
  const d = () => {
    if (flushTimer != null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (events.length === 0) return;
    const e = events;
    events = [];
    try {
      chrome.runtime
        .sendMessage({
          type: "RECORD_RRWEB",
          ts: Date.now(),
          events: e,
        })
        ?.catch(() => {});
    } catch {}
  };
  const f = () => {
    flushTimer ??= setTimeout(d, flushDelay);
  };
  const p = () => d();
  const m = (e) => {
    const t = Date.now();
    if (!(t - lastCapture < notificationInterval)) {
      lastCapture = t;
      try {
        chrome.runtime
          .sendMessage({
            type: "SIGNIFICANT_CHANGE",
            reason: e,
            url: location.href,
          })
          ?.catch(() => {});
      } catch {}
    }
  };
  const h = (e) => {
    s ??= setTimeout(() => {
      s = null;
      m(e);
    }, settleDelay);
  };
  const g = (e) => {
    if (!(e instanceof Element)) return false;
    const t = e.getAttribute("role");
    return t === "dialog" || t === "alertdialog" || e.getAttribute("aria-modal") === "true"
      ? true
      : e.tagName === "DIALOG" || !!e.querySelector('[role="dialog"],[aria-modal="true"],dialog');
  };
  const _ = (e) => {
    if (location.href !== l) {
      l = location.href;
      h("url");
      return;
    }
    for (let t of e)
      for (let e of [t.addedNodes, t.removedNodes])
        for (let t of Array.from(e))
          if (g(t)) {
            h("dialog");
            return;
          }
  };
  const v = (e) => {
    const n = inputText(e);
    const r = selectorFor(e);
    const i = `${r} ${n}`;
    if (i !== sessionName) {
      sessionName = i;
      u({
        type: "input",
        selector: r,
        value: n,
        label: stepLabel(e),
        elementText: shortText(e),
        role: roleFor(e),
        accessibleName: accessibleName(e),
        attributes: elementAttributes(e),
        url: location.href,
      });
    }
  };
  const y = () => {
    const e = n;
    n = null;
    if (e) {
      v(e);
    }
  };
  const b = (e, t, n) => {
    const r = isContainer(e);
    const i = selectorFor(e);
    const a = n && typeof t.clientX == "number";
    const o = (r && a && document.elementFromPoint(t.clientX, t.clientY)) || e;
    const s = a ? Math.round(t.clientX) : undefined;
    const c = a ? Math.round(t.clientY) : undefined;
    u({
      type: "click",
      selector: i,
      label: stepLabel(o),
      elementText: shortText(o),
      role: roleFor(o),
      accessibleName: accessibleName(o),
      attributes: elementAttributes(o),
      url: location.href,
      x: s,
      y: c,
      scrollX: Math.round(window.scrollX),
      scrollY: Math.round(window.scrollY),
    });
  };
  const x = (t) => {
    if (!armed) return;
    const n = controlFor(t.target);
    if (!(!n || isEditable(n))) {
      y();
      b(n, t, true);
    }
  };
  const S = (t) => {
    if (!armed || t.detail !== 0) return;
    const n = controlFor(t.target);
    if (!(!n || isEditable(n))) {
      y();
      b(n, t, false);
    }
  };
  const C = (t) => {
    if (!armed) return;
    const r = t.target;
    if (r && isEditable(r)) {
      n = r;
    }
  };
  const w = (t) => {
    if (!armed) return;
    const r = t.target;
    if (r && r === n) {
      y();
    }
  };
  const ee = (t) => {
    if (!armed) return;
    const r = t.target;
    if (!(!r || !isEditable(r))) {
      if (r === n) {
        n = null;
      }
      v(r);
    }
  };
  const T = (t) => {
    if (!armed || (t.key !== "Enter" && t.key !== "Tab")) return;
    const r = document.activeElement;
    if (r && isEditable(r)) {
      if (r === n) {
        n = null;
      }
      v(r);
    }
    u({
      type: "key",
      key: t.key,
      url: location.href,
    });
  };
  let E = null;
  const D = () => {
    try {
      if (document.querySelector("link[data-wb-recording]")) return;
      if (E === null) {
        const e = [];
        document.querySelectorAll('link[rel*="icon"]').forEach((t) => {
          e.push({
            rel: t.getAttribute("rel"),
            href: t.getAttribute("href"),
            type: t.getAttribute("type"),
            sizes: t.getAttribute("sizes"),
          });
          t.remove();
        });
        E = e;
      }
      const e = document.createElement("link");
      e.rel = "icon";
      e.href = `data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M4.8739%204.99573C4.68111%202.59553%207.36173%201.04788%209.34396%202.41493L21.1558%2010.561C23.3276%2012.0589%2022.4824%2015.4485%2019.8616%2015.7513L15.9008%2016.2089C14.9599%2016.3176%2014.106%2016.8107%2013.5414%2017.5711L11.1647%2020.7725C9.59208%2022.8908%206.23393%2021.9279%206.0227%2019.2981L4.8739%204.99573Z%22%20fill%3D%22%233B7CD7%22%20stroke%3D%22%23ffffff%22%20stroke-width%3D%221.71429%22%20stroke-linejoin%3D%22round%22%2F%3E%3Ccircle%20cx%3D%2218.4%22%20cy%3D%2218.4%22%20r%3D%224.5%22%20fill%3D%22%23e5484d%22%20stroke%3D%22%23ffffff%22%20stroke-width%3D%221.5%22%2F%3E%3C%2Fsvg%3E`;
      e.setAttribute("data-wb-recording", "1");
      (document.head || document.documentElement).appendChild(e);
    } catch {}
  };
  const O = () => {
    try {
      document.querySelectorAll("link[data-wb-recording]").forEach((e) => e.remove());
      const e = E;
      E = null;
      if (!e) return;
      for (let t of e) {
        const e = document.createElement("link");
        if (t.rel) {
          e.setAttribute("rel", t.rel);
        }
        if (t.href) {
          e.setAttribute("href", t.href);
        }
        if (t.type) {
          e.setAttribute("type", t.type);
        }
        if (t.sizes) {
          e.setAttribute("sizes", t.sizes);
        }
        (document.head || document.documentElement).appendChild(e);
      }
    } catch {}
  };
  const k = () => {
    if (!armed) {
      armed = true;
      D();
      sessionName = "";
      n = null;
      l = location.href;
      document.addEventListener("pointerdown", x, true);
      document.addEventListener("click", S, true);
      document.addEventListener("input", C, true);
      document.addEventListener("focusout", w, true);
      document.addEventListener("change", ee, true);
      document.addEventListener("keydown", T, true);
      window.addEventListener("beforeunload", p, true);
      window.addEventListener("pagehide", p, true);
      try {
        r =
          recordPage({
            emit(e) {
              events.push(e);
              if (events.length >= batchSize) {
                d();
              } else {
                f();
              }
            },
            maskAllInputs: false,
            recordCanvas: false,
            collectFonts: false,
          }) ?? null;
      } catch {
        r = null;
      }
      try {
        o = new MutationObserver(_);
        o.observe(document.documentElement, {
          childList: true,
          subtree: true,
        });
      } catch {
        o = null;
      }
    }
  };
  const te = () => {
    if (armed) {
      armed = false;
      O();
      n = null;
      document.removeEventListener("pointerdown", x, true);
      document.removeEventListener("click", S, true);
      document.removeEventListener("input", C, true);
      document.removeEventListener("focusout", w, true);
      document.removeEventListener("change", ee, true);
      document.removeEventListener("keydown", T, true);
      window.removeEventListener("beforeunload", p, true);
      window.removeEventListener("pagehide", p, true);
      if (r) {
        try {
          r();
        } catch {}
        r = null;
      }
      d();
      o &&= (o.disconnect(), null);
      if (s != null) {
        clearTimeout(s);
        s = null;
      }
    }
  };
  chrome.runtime.onMessage.addListener((e) => {
    if (e?.type === "RECORD_ARM") {
      k();
    } else {
      if (e?.type === "RECORD_DISARM") {
        te();
      }
    }
  });
  try {
    chrome.runtime
      .sendMessage({
        type: "RECORD_QUERY",
      })
      ?.then((e) => {
        if (e?.armed) {
          k();
        }
      })
      .catch(() => {});
  } catch {}
}
