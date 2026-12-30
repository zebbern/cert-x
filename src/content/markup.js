import selectionMath from "katex";

function escapedAt(e, t) {
  let n = 0;
  for (; t > 0 && e[--t] === "\\";) n++;
  return n % 2 == 1;
}
function isBoundary(e) {
  return !e || /[\n，。；！？]/.test(e) || /^\d+(?:\.\d+)?(?:\s|[,;])/u.test(e)
    ? false
    : /^(?:\\[A-Za-z]|[A-Za-zΑ-Ωα-ω]$|[A-Za-z0-9Α-Ωα-ω]+\s*[_^=+*/])/u.test(e);
}
function readInlineMath(e, t, n) {
  if (escapedAt(e, t)) return;
  const r = e[t];
  let i;
  let a;
  let o;
  if (r === "$") {
    if (e[t - 1] === "$" || /\d/.test(e[t - 1] ?? "")) return;
    i = e.startsWith("$$", t) ? "$$" : "$";
    a = i;
    o = i === "$$";
  } else if (e.startsWith("\\(", t) || e.startsWith("\\[", t)) {
    i = e.slice(t, t + 2);
    a = i === "\\(" ? "\\)" : "\\]";
    o = i === "\\[";
  } else return;
  const s = findMathEnd(e, t + i.length, a);
  const c = e.slice(t, s.end);
  if (!s.closed)
    return i === "$" && !isBoundary(c.slice(1))
      ? undefined
      : {
          raw: c,
          tex: "",
          display: o,
          length: c.length,
          pending: !n && s.end === e.length,
        };
  if (i === "$" && /\d/.test(e[s.end] ?? "")) return;
  const l = parseMath(c);
  const u = /^(?:\$\$([\s\S]*)\$\$|\$([\s\S]*)\$)$/.exec(l);
  if (u)
    return {
      raw: c,
      tex: (u[1] ?? u[2] ?? "").trim(),
      display: o,
      length: c.length,
      pending: false,
    };
}
function renderFormula(e) {
  const t = document.createElement("span");
  t.className = e.display ? "math-display" : "math-inline";
  if (e.pending) {
    t.classList.add("math-pending");
    t.setAttribute("aria-hidden", "true");
    return t;
  }
  const n = () => (t.classList.add("math-source"), (t.textContent = e.raw), t);
  if (!e.tex) return n();
  const r = `${e.display ? "display" : "inline"}:${e.tex}`;
  const i = mathCache.get(r);
  if (i) {
    registerMathFonts(t.ownerDocument);
    return i.cloneNode(true);
  }
  try {
    let i = false;
    const a = selectionMath.renderToString(e.tex, {
      output: "htmlAndMathml",
      displayMode: e.display,
      throwOnError: true,
      strict: "ignore",
      maxExpand: 1e3,
      maxSize: 10,
      trust: () => ((i = true), false),
    });
    if (i) return n();
    const o = new DOMParser().parseFromString(a, "text/html");
    const s = o.body.firstElementChild;
    return o.body.children.length !== 1 ||
      s?.localName !== "span" ||
      !s.matches(".katex, .katex-display") ||
      !s.querySelector(".katex-html") ||
      !s.querySelector(".katex-mathml math")
      ? n()
      : (t.append(document.importNode(s, true)),
        registerMathFonts(t.ownerDocument),
        rememberFormula(r, t.cloneNode(true)),
        t);
  } catch {
    return n();
  }
}
function readInlineCode(e, t) {
  const n = /^`+/.exec(e.slice(t))?.[0];
  if (!n) return null;
  const r = t + n.length;
  for (let i = r; i < e.length;) {
    const a = e.indexOf("`", i);
    if (a < 0) break;
    const o = /^`+/.exec(e.slice(a))[0];
    if (o === n)
      return {
        text: e.slice(r, a),
        length: a + o.length - t,
        closed: true,
      };
    i = a + o.length;
  }
  return {
    text: e.slice(r),
    length: e.length - t,
    closed: false,
  };
}
var listItemPattern = /^(\s*)(?:([-+*]) |(\d+)[.)] )(.*)$/;
var headingPattern = /^ {0,3}#{1,6}(?:[ \t]+|$)(.*)$/;
var fencePattern = /^ {0,3}(`{3,}|~{3,})([^`]*)$/;
var horizontalRule = /^ {0,3}(?:([-*_])(?:[ \t]*\1){2,})[ \t]*$/;
function splitTableRow(e) {
  for (let t of e.split(`
`)) {
    const e = listItemPattern.exec(t);
    if (e) return e[3] ? "ol" : "ul";
  }
}
function tableAlignment(e, t) {
  const n = e
    .split(
      `
`
    )
    .map((e) => listItemPattern.exec(e))
    .filter((e) => !!e?.[3]);
  const r = t ? n[0] : n.at(-1);
  return r ? Number(r[3]) : undefined;
}
function tableRow(e, t) {
  const n = splitTableRow(e.text);
  if (!n || n !== splitTableRow(t.text)) return false;
  if (n === "ul") return true;
  const r = tableAlignment(e.text, false);
  const i = tableAlignment(t.text, true);
  return r !== undefined && i !== undefined && i === r + 1;
}
function parseTable(e) {
  const t = [];
  for (let n of e) {
    const e = t.at(-1);
    if (e?.kind === "list" && n.kind === "list" && tableRow(e, n)) {
      e.text += `\n\n${n.text}`;
      continue;
    }
    t.push({
      ...n,
    });
  }
  return t;
}
function parseBlocks(e, t = true) {
  const n = e.replace(
    /\r\n?/g,
    `
`
  ).split(`
`);
  const r = [];
  for (let e = 0; e < n.length;) {
    const i = n[e];
    if (!i.trim()) {
      e++;
      continue;
    }
    const a = /^ {0,3}(?=\$\$|\\\[)/.exec(i)?.[0].length;
    if (a !== undefined) {
      const i = n
        .slice(e)
        .join(
          `
`
        )
        .slice(a);
      const o = readInlineMath(i, 0, t);
      if (
        o &&
        !(
          i.slice(o.length).split(`
`)[0] ?? ""
        ).trim()
      ) {
        r.push({
          kind: "math",
          text: o.raw,
        });
        e += o.raw.split(`
`).length;
        continue;
      }
    }
    if (horizontalRule.test(i)) {
      e++;
      continue;
    }
    const o = fencePattern.exec(i);
    if (o) {
      const t = o[1];
      const i = [];
      for (e++; e < n.length;) {
        const r = n[e].trim();
        if (r.length >= t.length && [...r].every((e) => e === t[0])) {
          e++;
          break;
        }
        i.push(n[e++]);
      }
      r.push({
        kind: "pre",
        text: i.join(`
`),
      });
      continue;
    }
    const s = headingPattern.exec(i);
    if (s) {
      const t = s[1].trim();
      if (t) {
        r.push({
          kind: "p",
          text: t,
        });
      }
      e++;
      continue;
    }
    if (/^> ?/.test(i)) {
      const i = [];
      for (; e < n.length && /^> ?/.test(n[e]);) i.push(n[e++].replace(/^> ?/, ""));
      r.push(
        ...parseBlocks(
          i.join(`
`),
          t
        )
      );
      continue;
    }
    if (listItemPattern.test(i)) {
      const t = [i];
      for (e++; e < n.length;) {
        const r = n[e];
        if (listItemPattern.test(r) || /^\s{2,}\S/.test(r)) t.push(n[e++]);
        else if (!r.trim() && listItemPattern.test(n[e + 1] ?? "")) e++;
        else break;
      }
      r.push({
        kind: "list",
        text: t.join(`
`),
      });
      continue;
    }
    const c = [i];
    for (
      e++;
      e < n.length &&
      n[e].trim() &&
      !headingPattern.test(n[e]) &&
      !fencePattern.test(n[e]) &&
      !/^> ?/.test(n[e]) &&
      !listItemPattern.test(n[e]) &&
      !horizontalRule.test(n[e]);
    )
      c.push(n[e++]);
    r.push({
      kind: "p",
      text: c.join(`
`),
    });
  }
  return r;
}
function groupBlocks(e) {
  const t = [];
  let n;
  let r = 0;
  for (let i of e.split(`
`)) {
    if (n) {
      t.push(i);
      const e = i.trim();
      if (e.length >= r && [...e].every((e) => e === n)) {
        n = undefined;
        r = 0;
      }
      continue;
    }
    const e = fencePattern.exec(i);
    if (e) {
      n = e[1][0];
      r = e[1].length;
      t.push(i);
      continue;
    }
    if (!horizontalRule.test(i)) {
      t.push(i.replace(/^ {0,3}#{1,6}(?:[ \t]+|$)/, "").replace(/^> ?/, ""));
    }
  }
  return t.join(`
`);
}
var wordCharacter = /[\p{L}\p{N}_]/u;
var eastAsian = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
function isDelimiter(e, t, n, r) {
  if (n.length > 3) return;
  const i = n[0];
  const a = e[t - 1];
  const o = e[t + n.length];
  if (!(!o || /\s/.test(o)) && !(a && wordCharacter.test(a) && !(i === "*" && eastAsian.test(a))))
    for (let a = t + n.length; a < e.length;) {
      const t = readInlineMath(e, a, r);
      if (t) {
        a += t.length;
        continue;
      }
      if (e[a] === "\\") {
        a += 2;
        continue;
      }
      const o = readInlineCode(e, a);
      if (o) {
        if (!o.closed) return;
        a += o.length;
        continue;
      }
      if (e[a] !== i) {
        a++;
        continue;
      }
      const s = /^(?:\*+|_+)/.exec(e.slice(a))[0];
      const c = e[a - 1];
      const l = e[a + s.length];
      if (!l && !r) return;
      if (
        s === n &&
        c &&
        !/\s/.test(c) &&
        (!l || !wordCharacter.test(l) || (i === "*" && (eastAsian.test(c) || eastAsian.test(l))))
      )
        return a;
      a += s.length;
    }
}
function appendInline(e, t, n) {
  let r = "";
  const i = () => {
    if (r) {
      e.append(r);
    }
    r = "";
  };
  for (let a = 0; a < t.length;) {
    if (t[a] === "\\" && /[\\*_`$]/.test(t[a + 1] ?? "")) {
      r += t[a + 1];
      a += 2;
      continue;
    }
    const o = readInlineMath(t, a, n);
    if (o) {
      i();
      e.append(renderFormula(o));
      a += o.length;
      continue;
    }
    const s = readInlineCode(t, a);
    if (s) {
      i();
      if (s.closed) {
        const t = document.createElement("code");
        t.textContent = s.text;
        e.append(t);
      } else e.append(s.text);
      a += s.length;
      continue;
    }
    const c = /^(?:\*+|_+)/.exec(t.slice(a))?.[0];
    if (!c) {
      r += t[a++];
      continue;
    }
    const l = isDelimiter(t, a, c, n);
    if (l === undefined) {
      r += c;
      a += c.length;
      continue;
    }
    i();
    appendInline(e, t.slice(a + c.length, l), true);
    a = l + c.length;
  }
  i();
}
function renderBlock(e, t) {
  const n = document.createElement("div");
  const r = [];
  for (let i of e.split(`
`)) {
    const e = listItemPattern.exec(i);
    if (!e) {
      const e = r.at(-1)?.list.lastElementChild;
      if (e) {
        e.append(`
`);
        appendInline(e, i.trim(), t);
      }
      continue;
    }
    const a = e[1].replace(/\t/g, "    ").length;
    const o = e[3] ? "ol" : "ul";
    for (; r.length && r.at(-1).indent > a;) r.pop();
    if (r.at(-1)?.indent === a && r.at(-1).list.localName !== o) {
      r.pop();
    }
    if (!r.length || r.at(-1).indent < a) {
      const t = document.createElement(o);
      if (o === "ol") {
        t.start = Number(e[3]);
      }
      (r.at(-1)?.list.lastElementChild ?? n).append(t);
      r.push({
        indent: a,
        list: t,
      });
    }
    const s = document.createElement("li");
    if (o === "ol") {
      s.value = Number(e[3]);
    }
    appendInline(s, e[4], t);
    r.at(-1).list.append(s);
  }
  return n;
}
function blockSignature(e, t) {
  if (e.kind === "list") return renderBlock(e.text, t);
  if (e.kind === "math") return renderFormula(readInlineMath(e.text, 0, t));
  const n = document.createElement(e.kind);
  if (e.kind === "pre") {
    const t = document.createElement("code");
    t.textContent = e.text;
    n.append(t);
  } else appendInline(n, e.text, t);
  return n;
}
function renderBlocks(e) {
  let t = [];
  return (n, r = false) => {
    const i = splitParagraphs(
      n.replace(
        /\r\n?/g,
        `
`
      )
    );
    const a = r ? i : i.slice(0, -1);
    const o = r ? [] : i.slice(-1);
    const s = parseTable(a.flatMap((e) => parseBlocks(e)));
    const c = o.flatMap((e) => {
      if (
        fencePattern.test(
          e.split(`
`)[0]
        ) ||
        /^ {0,3}(?:\$\$|\\\[)/.test(e)
      )
        return parseBlocks(e, false);
      const t = groupBlocks(e);
      return t.trim()
        ? [
            {
              kind: "p",
              text: t,
            },
          ]
        : [];
    });
    const l = [...s, ...c];
    const u = s.length;
    const d = l.map((e, t) => `${e.kind}:${e.text}:${r || t < u}`);
    for (let n = 0; n < l.length; n++) {
      if (t[n] === d[n]) continue;
      const i = blockSignature(l[n], r || n < u);
      const a = e.children[n];
      if (a) {
        a.replaceWith(i);
      } else {
        e.append(i);
      }
    }
    for (; e.children.length > l.length;) e.lastElementChild.remove();
    t = d;
  };
}
function advanceText(e, t, n) {
  if (e >= t) return t;
  const r = 420 + (t - e) * 1;
  return Math.min(t, e + Math.max(1, (r * n) / 1e3));
}
function splitAt(e, t) {
  if (t <= 0 || t >= e.length) return t;
  const n = e.charCodeAt(t - 1);
  return n >= 55296 && n <= 56319 ? t - 1 : t;
}
function animateText(e) {
  let t = 0;
  let n = null;
  if (typeof requestAnimationFrame == "function") {
    t = requestAnimationFrame((r) => {
      t = 0;
      if (n !== null) {
        clearTimeout(n);
        n = null;
      }
      e(r);
    });
  }
  n = setTimeout(() => {
    n = null;
    t &&= (cancelAnimationFrame(t), 0);
    e(performance.now());
  }, 250);
  return () => {
    if (t) {
      cancelAnimationFrame(t);
    }
    if (n !== null) {
      clearTimeout(n);
    }
  };
}
