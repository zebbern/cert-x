const grammars = {
  tsx: () => import("../../chunks/languages/tsx.mjs"),
  javascript: () => import("../../chunks/languages/javascript.mjs"),
  json: () => import("../../chunks/languages/json.mjs"),
  shellscript: () => import("../../chunks/languages/shellscript.mjs"),
  python: () => import("../../chunks/languages/python.mjs"),
  go: () => import("../../chunks/languages/go.mjs"),
  rust: () => import("../../chunks/languages/rust.mjs"),
  java: () => import("../../chunks/languages/java.mjs"),
  kotlin: () => import("../../chunks/languages/kotlin.mjs"),
  c: () => import("../../chunks/languages/c.mjs"),
  html: () => import("../../chunks/languages/html.mjs"),
  css: () => import("../../chunks/languages/css.mjs"),
  xml: () => import("../../chunks/languages/xml.mjs"),
  sql: () => import("../../chunks/languages/sql.mjs"),
  yaml: () => import("../../chunks/languages/yaml.mjs"),
  toml: () => import("../../chunks/languages/toml.mjs"),
  markdown: () => import("../../chunks/languages/markdown.mjs"),
  diff: () => import("../../chunks/languages/diff.mjs"),
  dockerfile: () => import("../../chunks/languages/dockerfile.mjs"),
};
export const syntaxLanguages = Object.freeze(Object.keys(grammars));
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
  const highlighting = await import("../../chunks/highlighting.mjs");
  return highlighting.createEngine();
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
