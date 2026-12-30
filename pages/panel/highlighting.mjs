const grammars = {
  tsx: () => import("../../chunks/tsx-DRgoVYEr.js"),
  javascript: () => import("../../chunks/javascript-CUg7gO7X.js"),
  json: () => import("../../chunks/json-DbMgWfhA.js"),
  shellscript: () => import("../../chunks/shellscript-iPdBN8fO.js"),
  python: () => import("../../chunks/python-BU4stCFe.js"),
  go: () => import("../../chunks/go-DhweDubO.js"),
  rust: () => import("../../chunks/rust-CyIcFyaj.js"),
  java: () => import("../../chunks/java-BfKR8Fjr.js"),
  kotlin: () => import("../../chunks/kotlin-BS7yGPAe.js"),
  c: () => import("../../chunks/c-CZwg5h7S.js"),
  html: () => import("../../chunks/html-COWog9dg.js"),
  css: () => import("../../chunks/css-9JmoqiY7.js"),
  xml: () => import("../../chunks/xml-CP468xIx.js"),
  sql: () => import("../../chunks/sql-BomcGqxW.js"),
  yaml: () => import("../../chunks/yaml-Dj2uvhY5.js"),
  toml: () => import("../../chunks/toml-D4MUHoKO.js"),
  markdown: () => import("../../chunks/markdown-B7qse5gj.js"),
  diff: () => import("../../chunks/diff-DfqCHP-E.js"),
  dockerfile: () => import("../../chunks/dockerfile-FWg-oUEu.js"),
};
const aliases = {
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

export function syntaxLanguage(tag) {
  const name = tag?.trim().toLowerCase();
  if (!name) return null;
  const language = aliases[name] ?? name;
  return Object.hasOwn(grammars,language) ? language : null;
}

const themes = {light:"vitesse-light", dark:"vitesse-dark"};
const languages = new Map();
let engine;

async function createEngine() {
  const [{createHighlighterCore}, {createJavaScriptRegexEngine}, light, dark] = await Promise.all([
    import("../../chunks/core-By4hnOTU.js"),
    import("../../chunks/engine-javascript-IWMBLZng.js"),
    import("../../chunks/vitesse-light-CEhswLLl.js"),
    import("../../chunks/vitesse-dark-CCCx5_o-.js"),
  ]);
  return createHighlighterCore({
    themes:[light.default,dark.default], langs:[], engine:createJavaScriptRegexEngine(),
  });
}

async function loadLanguage(language) {
  const highlighter = await (engine ??= createEngine());
  const grammar = await grammars[language]();
  await highlighter.loadLanguage(grammar.default);
  return highlighter;
}

// Reuse rendered blocks when chats reopen. Keep the last 200 entries so
// streaming edits cannot retain an unbounded history of token arrays.
const blockLimit = 200;
const blocks = new Map();
const keyFor = (language, code) => language + "\0" + code;

export function cachedTokens(language, code) {
  return blocks.get(keyFor(language, code));
}

export async function highlightTokens(language, code) {
  const key = keyFor(language, code);
  if (blocks.has(key)) return blocks.get(key);
  try {
    if (!languages.has(language)) languages.set(language, loadLanguage(language));
    const highlighter = await languages.get(language);
    const {tokens} = highlighter.codeToTokens(code,{lang:language, themes, defaultColor:false});
    blocks.set(key,tokens);
    if (blocks.size > blockLimit) blocks.delete(blocks.keys().next().value);
    return tokens;
  } catch {
    // A missing or unsupported grammar leaves the original text visible.
    return null;
  }
}
