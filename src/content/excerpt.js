var answerPort = "selection-explain";
function currentSelection(e = window.getSelection()) {
  if (!e?.rangeCount) return null;
  let t = e.getRangeAt(0).cloneRange();
  const n = e;
  const r = new Set();
  let i = true;
  try {
    let a = n.getComposedRanges?.()[0] ?? t;
    for (;;) {
      i = a.startContainer.getRootNode() === a.endContainer.getRootNode();
      if (i) {
        const e = document.createRange();
        e.setStart(a.startContainer, a.startOffset);
        e.setEnd(a.endContainer, a.endOffset);
        t = e;
      }
      const o = [];
      const s = (e) => {
        if (e && !r.has(e)) {
          r.add(e);
          o.push(e);
        }
      };
      for (let e of [a.startContainer, a.endContainer]) {
        const t = e.getRootNode();
        if (t instanceof ShadowRoot && t.mode === "open") {
          s(t);
        }
      }
      for (let e of [
        a.startContainer.childNodes[a.startOffset],
        a.endContainer.childNodes[a.endOffset - 1],
      ])
        if (e instanceof Element) {
          s(e.shadowRoot);
        }
      if (!o.length) break;
      let c;
      if (n.getComposedRanges)
        c = n.getComposedRanges({
          shadowRoots: [...r],
        })[0];
      else
        for (let t of o) {
          const n = t.getSelection?.();
          if (n?.rangeCount && n.toString() === e.toString()) {
            c = n.getRangeAt(0);
            break;
          }
        }
      if (!c) break;
      a = c;
    }
  } catch {
    i = false;
  }
  return {
    range: t,
    exact: i,
  };
}
function focusedElement() {
  let e = document.activeElement;
  for (; e?.shadowRoot?.activeElement;) e = e.shadowRoot.activeElement;
  return e;
}
var textRatio = 2 / 3;
var maxWords = 2;
var minWords = 1;
function isLatinLetter(e) {
  return e < 128
    ? (e >= 97 && e <= 122) || (e >= 65 && e <= 90)
      ? 0.18
      : e === 32 || e === 10 || e === 9 || e === 13
        ? 0.35
        : e >= 48 && e <= 57
          ? 0.7
          : 0.75
    : e === 160
      ? 0.35
      : (e >= 44032 && e <= 55215) ||
          (e >= 4352 && e <= 4607) ||
          (e >= 12592 && e <= 12687) ||
          (e >= 12352 && e <= 12543)
        ? 1
        : (e >= 11904 && e <= 40959) ||
            (e >= 63744 && e <= 64255) ||
            (e >= 65072 && e <= 65103) ||
            (e >= 65280 && e <= 65519)
          ? 0.65
          : e >= 3584 && e <= 3839
            ? 0.8
            : e >= 1024 && e <= 1327
              ? 0.4
              : (e >= 1536 && e <= 1791) ||
                  (e >= 1872 && e <= 1919) ||
                  (e >= 64336 && e <= 65023) ||
                  (e >= 65136 && e <= 65279)
                ? 0.5
                : (e >= 880 && e <= 1023) ||
                    (e >= 7936 && e <= 8191) ||
                    (e >= 1424 && e <= 1535) ||
                    (e >= 2304 && e <= 3583)
                  ? 0.62
                  : (e >= 192 && e <= 591) || (e >= 7680 && e <= 7935)
                    ? 1.7
                    : 1;
}
function countWords(e) {
  let t = 0;
  for (let n = 0; n < e.length; n++) t += isLatinLetter(e.charCodeAt(n));
  return t;
}
var sentenceBreak = /(?:[。！？!?．.…]["'”’」』）)\]]*|\n)\s*$/;
var segmenter;
function sentenceSegmenter(e) {
  if (segmenter === undefined) {
    segmenter =
      typeof Intl < "u" && "Segmenter" in Intl
        ? new Intl.Segmenter(undefined, {
            granularity: "sentence",
          })
        : null;
  }
  const t = segmenter ? Array.from(segmenter.segment(e), (e) => e.segment) : e.split(/(?<=[。！？!?\n])/);
  const n = [];
  for (let e of t)
    if (n.length > 0 && e.trim() === "") {
      n[n.length - 1] += e;
    } else {
      n.push(e);
    }
  return n;
}
function excerptBounds(e, t, n) {
  let r = 0;
  let i = 0;
  for (; i < e.length;) {
    const a = countWords(n === "end" ? e[e.length - 1 - i] : e[i]);
    if (r + a > t) break;
    r += a;
    i++;
  }
  return n === "end" ? e.slice(e.length - i) : e.slice(0, i);
}
function textAround(e, t, n, r, i, a, o) {
  const s = sentenceSegmenter(e);
  const c = i === "before" ? s.map((e, t) => s.length - 1 - t) : s.map((e, t) => t);
  let l = "";
  let u = 0;
  let d = 0;
  let f = false;
  for (let [e, o] of c.entries()) {
    const c = s[o];
    const p = e === 0 && a;
    const m = countWords(c);
    if (u + m > t && !p && d >= r) break;
    if (u + m > n) {
      const e = excerptBounds(c, n - u, i === "before" ? "end" : "start");
      l = i === "before" ? e + l : l + e;
      f = true;
      break;
    }
    l = i === "before" ? c + l : l + c;
    u += m;
    if (!p) {
      d++;
    }
  }
  const p = i === "before" ? e.slice(0, e.length - l.length) : e.slice(l.length);
  return {
    text: i === "before" ? l.replace(/^\s+/, "") : l.replace(/\s+$/, ""),
    cut: f || o || p.trim().length > 0,
  };
}
function surroundingText(e, t, n, r = 800) {
  const i = e.slice(t, n);
  const a = e.slice(0, t);
  const o = e.slice(n);
  let s = r * textRatio;
  let c = r - s;
  const l = countWords(a);
  const u = countWords(o);
  if (l < s) {
    c += s - l;
    s = l;
  }
  if (u < c) {
    s += c - u;
    c = u;
  }
  const d = Math.ceil(r * 8);
  const f = a.length > d ? a.slice(a.length - d) : a;
  const p = o.length > d ? o.slice(0, d) : o;
  const m = sentenceSegmenter(f).at(-1) ?? "";
  const h = textAround(f, s, r, maxWords, "before", !sentenceBreak.test(m), f.length < a.length);
  const g = textAround(p, c, r, minWords, "after", !sentenceBreak.test(i), p.length < o.length);
  return `${h.cut ? "…" : ""}${h.text}⟦${i}⟧${g.text}${g.cut ? "…" : ""}`;
}
var inlineStyles = new Set(["inline", "inline-block", "inline-flex", "inline-grid", "contents"]);
var defaultLayout = {
  isInline: (e) => inlineStyles.has(getComputedStyle(e).display),
  isVisible: (e) => e.getClientRects().length > 0 || getComputedStyle(e).display === "contents",
};
var articleSelectors = [
  "#mw-content-text",
  ".markdown-body",
  "main article",
  "article",
  '[role="main"]',
  "main",
  "#content",
];
var ignoredContainers = [
  "nav",
  "aside",
  "header",
  "footer",
  '[role="navigation"]',
  '[role="banner"]',
  '[role="contentinfo"]',
  '[role="complementary"]',
  '[aria-hidden="true"]',
  ".infobox",
  ".hatnote",
  ".ambox",
  ".metadata",
  ".noprint",
  ".navbox",
  ".mw-editsection",
].join(", ");
var excludedElements = new Set([
  "script",
  "style",
  "noscript",
  "template",
  "svg",
  "math",
  "button",
  "select",
  "textarea",
]);
var headingSelector = "h1, h2, h3, h4, h5, h6";
function cleanText(e, t) {
  const n = e.replace(/\s+/g, " ").trim();
  return n.length > t ? `${n.slice(0, t)}…` : n;
}
function trimQuote(e, t) {
  const n = t.replace(/\s+/g, " ");
  return e === "" || /\s$/.test(e) ? n.replace(/^ /, "") : n;
}
function nodeText(e) {
  return cleanText((e.textContent ?? "").replace(/\[\s*(?:编辑|編輯|edit)\s*\]/gi, ""), 40);
}
function precedingHeadings(e, t) {
  if (!t) return [];
  const n = [];
  let r = 7;
  for (let i = e.indexOf(t); i >= 0; i--) {
    const t = Number(e[i].localName[1]);
    if (t >= r) continue;
    const a = nodeText(e[i]);
    if (a) {
      n.unshift(a);
    }
    r = t;
    if (t === 1) break;
  }
  return n.slice(-4);
}
function isArticle(e) {
  if (!e.querySelector("img, picture, svg, video, canvas")) return null;
  const t = e.querySelector("figcaption")?.textContent ?? "";
  const n = e.querySelector("img")?.getAttribute("alt") ?? "";
  const r = cleanText(t || n, 80);
  return r ? `[Image: ${r}]` : "[Image]";
}
function pageContext(e, t = defaultLayout) {
  const n = e.startContainer.ownerDocument;
  const r = e.commonAncestorContainer;
  const i = r.nodeType === Node.ELEMENT_NODE ? r : r.parentElement;
  if (!n || !i) return null;
  let a = n.body ?? n.documentElement;
  for (let e of articleSelectors) {
    const t = i.closest(e);
    if (t) {
      a = t;
      break;
    }
  }
  const o = Array.from(a.querySelectorAll(headingSelector)).filter(
    (n) => e.intersectsNode(n) || (!n.closest(ignoredContainers) && t.isVisible(n))
  );
  let s = null;
  let c = null;
  let l = null;
  for (let t of o) {
    if (t.contains(e.startContainer)) {
      s = t;
      continue;
    }
    const n = e.comparePoint(t, 0);
    if (n < 0) c = t;
    else if (n > 0) {
      l = t;
      break;
    }
  }
  const u = n.createRange();
  if (s) {
    u.setStartBefore(s);
  } else {
    if (c) {
      u.setStartAfter(c);
    } else {
      u.setStart(a, 0);
    }
  }
  if (l) {
    u.setEndBefore(l);
  } else {
    u.setEnd(a, a.childNodes.length);
  }
  const d = [];
  const f = new Map();
  const p = (e) => {
    const n = f.get(e);
    if (n) return n;
    let r = e;
    for (; r !== a && r.parentElement && t.isInline(r);) r = r.parentElement;
    f.set(e, r);
    return r;
  };
  const m = (e) => {
    const t = p(e);
    if (!(d.length > 0 && d[d.length - 1].el === t)) {
      d.push({
        el: t,
        text: "",
      });
    }
    return d.length - 1;
  };
  const h = {
    start: null,
    end: null,
  };
  let g = false;
  const _ = (t) => {
    if (!t.parentElement || !t.data) return;
    const n = m(t.parentElement);
    const r = d[n].text;
    const i = trimQuote(r, t.data);
    d[n].text = r + i;
    if (!g) {
      if (!h.start)
        if (t === e.startContainer) {
          if (!t.data.slice(e.startOffset).trim()) return;
          h.start = [n, r.length + trimQuote(r, t.data.slice(0, e.startOffset)).length];
        } else if (e.comparePoint(t, 0) === 0) {
          if (!i.trim()) return;
          h.start = [n, r.length];
        } else return;
      if (t === e.endContainer) {
        if (t.data.slice(0, e.endOffset).trim()) {
          h.end = [n, r.length + trimQuote(r, t.data.slice(0, e.endOffset)).length];
        }
        g = true;
      } else {
        if (e.comparePoint(t, t.length) === 0) {
          if (i.trim()) {
            h.end = [n, r.length + i.length];
          }
        } else {
          g = true;
        }
      }
    }
  };
  const v = !s && !c && !l;
  const y = (e) => u.comparePoint(e, 0) === 0 && u.comparePoint(e, e.childNodes.length) === 0;
  const b = (n, r) => {
    if (!r && !u.intersectsNode(n)) return;
    if (n.nodeType === Node.TEXT_NODE) {
      _(n);
      return;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const i = n;
    const a = i.localName;
    if (excludedElements.has(a)) return;
    if (a === "br") {
      const e = m(i);
      d[e].text = `${d[e].text.replace(/ $/, "")}\n`;
      return;
    }
    if (a === "img") {
      const e = cleanText(i.getAttribute("alt") ?? "", 80);
      if (e) {
        const t = m(i);
        d[t].text += trimQuote(d[t].text, ` [Image: ${e}] `);
      }
      return;
    }
    if (
      (a === "table" || a === "figure" || i.matches(ignoredContainers) || !t.isVisible(i)) &&
      !e.intersectsNode(i)
    ) {
      if (i.matches(ignoredContainers) || !t.isVisible(i)) return;
      if (a === "table") {
        const e = i.querySelector("caption")?.textContent ?? "";
        if (e.trim()) {
          d.push({
            el: i,
            text: `[Table: ${cleanText(e, 80)}]`,
          });
        }
        return;
      }
      const e = isArticle(i);
      if (e) {
        d.push({
          el: i,
          text: e,
        });
        return;
      }
    }
    const o = r || y(i);
    for (let e = i.firstChild; e; e = e.nextSibling) b(e, o);
  };
  b(a, v);
  if (!h.start || !h.end) return null;
  const [x, S] = h.start;
  const [C, w] = h.end;
  let T = "";
  let E = -1;
  let D = -1;
  d.forEach((e, t) => {
    const n = e.text.replace(/\s+$/, "");
    if (n) {
      if (T) {
        T += `

`;
      }
      if (t === x) {
        E = T.length + Math.min(S, n.length);
      }
      if (t === C) {
        D = T.length + Math.min(w, n.length);
      }
      T += n;
    }
  });
  return E < 0 || D <= E
    ? null
    : {
        text: T,
        start: E,
        end: D,
        path: precedingHeadings(o, s ?? c),
      };
}
function excerptForRange(e, t, n = 800) {
  const r = pageContext(e, t);
  if (!r) return;
  const i = surroundingText(r.text, r.start, r.end, n);
  return (r.path.length > 0 ? `[Section: ${r.path.join(" › ")}]\n` : "") + i;
}
function captureQuote(e, t = window.getSelection(), n) {
  if (!t || t.rangeCount === 0 || selectedText(t.toString()) !== e) return;
  const r = currentSelection(t);
  if (!r?.exact) return;
  const { range: a } = r;
  try {
    const e = excerptForRange(a, n);
    if (e) return e;
  } catch {}
  return selectionSource(a);
}
function selectionSource(e) {
  let t = e.commonAncestorContainer;
  for (; t && t.nodeType !== Node.ELEMENT_NODE;) t = t.parentNode;
  let n = t;
  for (; n && n !== document.body;) {
    const e = getComputedStyle(n).display;
    if (e !== "inline" && e !== "inline-block") break;
    n = n.parentElement;
  }
  const r = n?.innerText?.trim();
  return r && r.length > 0 ? r : undefined;
}
