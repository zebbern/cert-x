var oC = /[\u2014\u2018-\u201d\u2026\u3000-\u303f\uff00-\uffef]/;
function sC(e, t) {
  for (let n of ["", "http://", "mailto:"]) if (e.url === n + t) return n;
  return null;
}
function cC() {
  return (e, t) => {
    const n = typeof t?.value == "string" ? t.value : "";
    visit(e, "link", (e, t) => {
      const r = e;
      const i = r.children.length === 1 ? r.children[0] : undefined;
      if (i?.type !== "text" || typeof i.value != "string") return;
      const a = i.value;
      const o = sC(r, a);
      if (o === null) return;
      const s = r.position?.start?.offset;
      if (n && typeof s == "number" && !n.startsWith(a, s)) return;
      const c = a.search(oC);
      if (c <= 0) return;
      const l = t[t.length - 1];
      const u = l.children.indexOf(e);
      i.value = a.slice(0, c);
      r.url = o + i.value;
      const d = {
        type: "text",
        value: a.slice(c),
      };
      l.children.splice(u + 1, 0, d);
    });
  };
}
function lC(e, t, n) {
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
function uC(e) {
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
      if (r) l = lC(e, t + r[0].length, r[1] === `$$` ? `$$` : `\\]`);
      else {
        const e = n.replace(/`[^`\n]*`/g, ``).match(/(?<!\\)\$\$/g);
        e && e.length % 2 == 1 && (c = !c);
      }
    }
    r.push(n);
  }
  d();
  return n;
}
var dC = [githubMarkdown, hardBreaks, cC, mathPlugin];
var fC = [
  [
    renderMath,
    {
      errorColor: "#cc0000",
    },
  ],
];
var mC = {
  p: ({ children: e }) =>
    jsx("p", {
      className: "wb-rt-p",
      children: e,
    }),
  a: ({ href: e, children: t }) =>
    jsx("a", {
      href: e,
      target: "_blank",
      rel: "noreferrer",
      className: "wb-rt-a",
      children: t,
    }),
  code: ({ className: e, children: t }) =>
    e
      ? typeof t == "string"
        ? jsx(HighlightedCode, {
            className: e,
            text: t,
          })
        : jsx("code", {
            className: e,
            children: t,
          })
      : jsx("code", {
          className: "wb-rt-code",
          children: t,
        }),
  pre: KiCodeBlock,
  ul: ({ children: e }) =>
    jsx("ul", {
      className: "wb-rt-ul",
      children: e,
    }),
  ol: ({ children: e, start: t }) =>
    jsx("ol", {
      className: "wb-rt-ol",
      start: t,
      children: e,
    }),
  h1: ({ children: e }) =>
    jsx("h1", {
      className: "wb-rt-h1",
      children: e,
    }),
  h2: ({ children: e }) =>
    jsx("h2", {
      className: "wb-rt-h2",
      children: e,
    }),
  h3: ({ children: e }) =>
    jsx("h3", {
      className: "wb-rt-h3",
      children: e,
    }),
  blockquote: ({ children: e }) =>
    jsx("blockquote", {
      className: "wb-rt-quote",
      children: e,
    }),
  hr: () =>
    jsx("hr", {
      className: "wb-rt-hr",
    }),
  table: ({ children: e }) =>
    jsx(KiOverflow, {
      lang: currentLanguage(),
      children: jsx("table", {
        className: "wb-rt-table",
        children: e,
      }),
    }),
  th: ({ children: e }) =>
    jsx("th", {
      className: "wb-rt-th",
      children: e,
    }),
  td: ({ children: e }) =>
    jsx("td", {
      className: "wb-rt-td",
      children: e,
    }),
};
var hC = React.memo(function ({ text: e }) {
  return jsx(Markdown, {
    remarkPlugins: dC,
    rehypePlugins: fC,
    components: mC,
    children: e,
  });
});
function gC({ text: e, growing: t }) {
  return jsx(Fragment, {
    children: uC(
      yh(e, {
        growing: t,
      })
    ).map((e, t) =>
      jsx(
        hC,
        {
          text: e,
        },
        t
      )
    ),
  });
}
