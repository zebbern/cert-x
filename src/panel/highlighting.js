var bh = {
  tsx: () => preloadModules(() => import("./tsx-DRgoVYEr.js"), []),
  javascript: () => preloadModules(() => import("./javascript-CUg7gO7X.js"), __vite__mapDeps([0, 1])),
  json: () => preloadModules(() => import("./json-DbMgWfhA.js"), []),
  shellscript: () => preloadModules(() => import("./shellscript-iPdBN8fO.js"), []),
  python: () => preloadModules(() => import("./python-BU4stCFe.js"), []),
  go: () => preloadModules(() => import("./go-DhweDubO.js"), []),
  rust: () => preloadModules(() => import("./rust-CyIcFyaj.js"), []),
  java: () => preloadModules(() => import("./java-BfKR8Fjr.js"), __vite__mapDeps([2, 3])),
  kotlin: () => preloadModules(() => import("./kotlin-BS7yGPAe.js"), []),
  c: () => preloadModules(() => import("./c-CZwg5h7S.js"), []),
  html: () => preloadModules(() => import("./html-COWog9dg.js"), __vite__mapDeps([4, 5, 1])),
  css: () => preloadModules(() => import("./css-9JmoqiY7.js"), __vite__mapDeps([6, 5])),
  xml: () => preloadModules(() => import("./xml-CP468xIx.js"), __vite__mapDeps([7, 3])),
  sql: () => preloadModules(() => import("./sql-BomcGqxW.js"), []),
  yaml: () => preloadModules(() => import("./yaml-Dj2uvhY5.js"), []),
  toml: () => preloadModules(() => import("./toml-D4MUHoKO.js"), []),
  markdown: () => preloadModules(() => import("./markdown-B7qse5gj.js"), []),
  diff: () => preloadModules(() => import("./diff-DfqCHP-E.js"), []),
  dockerfile: () => preloadModules(() => import("./dockerfile-FWg-oUEu.js"), []),
};
var xh = {
  ts: "tsx",
  typescript: "tsx",
  jsx: "tsx",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  sh: "shellscript",
  bash: "shellscript",
  shell: "shellscript",
  zsh: "shellscript",
  console: "shellscript",
  py: "python",
  golang: "go",
  rs: "rust",
  kt: "kotlin",
  cpp: "c",
  "c++": "c",
  cc: "c",
  h: "c",
  hpp: "c",
  svg: "xml",
  yml: "yaml",
  md: "markdown",
  patch: "diff",
  docker: "dockerfile",
  jsonc: "json",
  json5: "json",
  htm: "html",
  vue: "html",
};
var Sh = {
  light: "vitesse-light",
  dark: "vitesse-dark",
};
function Ch(e) {
  if (!e) return null;
  const t = e.trim().toLowerCase();
  const n = xh[t] ?? t;
  return n in bh ? n : null;
}
var wh = null;
var Th = new Map();
function Eh() {
  wh ??= (async () => {
    const [{ createHighlighterCore: e }, { createJavaScriptRegexEngine: t }, n, r] = await Promise.all([
      preloadModules(() => import("./core-By4hnOTU.js"), []),
      preloadModules(() => import("./engine-javascript-IWMBLZng.js"), []),
      preloadModules(() => import("./vitesse-light-CEhswLLl.js"), []),
      preloadModules(() => import("./vitesse-dark-CCCx5_o-.js"), []),
    ]);
    return e({
      themes: [n.default, r.default],
      langs: [],
      engine: t(),
    });
  })();
  return wh;
}
function Dh(e, t) {
  let n = Th.get(t);
  if (!n) {
    n = bh[t]().then((t) => e.loadLanguage(t.default));
    Th.set(t, n);
  }
  return n;
}
async function Oh(e, t) {
  const n = Ch(t);
  if (!n) return null;
  const r = Mh(n, e);
  const i = jh.get(r);
  if (i) return i;
  try {
    const t = await Eh();
    await Dh(t, n);
    const { tokens: i } = t.codeToTokens(e, {
      lang: n,
      themes: Sh,
      defaultColor: false,
    });
    Nh(r, i);
    return i;
  } catch {
    return null;
  }
}
function kh(e, t) {
  const n = Ch(t);
  return n ? (jh.get(Mh(n, e)) ?? null) : null;
}
var Ah = 200;
var jh = new Map();
function Mh(e, t) {
  return `${e}\u0000${t}`;
}
function Nh(e, t) {
  jh.delete(e);
  jh.set(e, t);
  if (jh.size > Ah) {
    jh.delete(jh.keys().next().value);
  }
}
var Ph = 150;
function Fh({ className: e, text: t }) {
  const n = /language-(\S+)/.exec(e ?? "")?.[1];
  const r = t.endsWith(`
`)
    ? t.slice(0, -1)
    : t;
  const [i, a] = React.useState(() => {
    const e = kh(r, n);
    return e
      ? {
          code: r,
          lines: e,
        }
      : null;
  });
  React.useEffect(() => {
    if (!Ch(n) || i?.code === r) return;
    let e = true;
    const t = window.setTimeout(
      () => {
        Oh(r, n).then((t) => {
          if (e && t) {
            a({
              code: r,
              lines: t,
            });
          }
        });
      },
      i ? Ph : 0
    );
    return () => {
      e = false;
      window.clearTimeout(t);
    };
  }, [n, r]);
  return !i || !r.startsWith(i.code)
    ? jsx("code", {
        className: e,
        children: r,
      })
    : jsxs("code", {
        className: e ? `${e} wb-rt-hl` : "wb-rt-hl",
        children: [
          i.lines.map((e, t) =>
            jsxs(
              "span",
              {
                children: [
                  t > 0 &&
                    `
`,
                  e.map((e, t) =>
                    jsx(
                      "span",
                      {
                        style: e.htmlStyle,
                        children: e.content,
                      },
                      t
                    )
                  ),
                ],
              },
              t
            )
          ),
          r.slice(i.code.length),
        ],
      });
}
