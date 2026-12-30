// Enforces the AGENTS.md map of the tree and its vocabulary so neither drifts
// from the repo: every tracked top-level folder is labeled, every path and
// term named there still exists, tools/picker/src holds only ki-* modules,
// and a globalThis hook cert-x defines is certX<Thing>.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.join(__dirname, "..", "..", "..");
// AGENTS.md has no eol rule, so Windows checks it out with CRLF.
const agents = fs.readFileSync(path.join(root, "AGENTS.md"), "utf8").replace(/\r\n/g, "\n");
const tracked = new Set(execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" })
  .split("\n").filter(Boolean).map(file => file.split("/")[0]));

function section(title) {
  const start = agents.indexOf("## " + title + "\n");
  assert.ok(start >= 0, "AGENTS.md has no section: " + title);
  const end = agents.indexOf("\n## ", start + 1);
  return agents.slice(start, end < 0 ? undefined : end);
}

// The section's markdown table as rows of trimmed cells.
const table = title => section(title).split("\n").filter(line => line.startsWith("|")).slice(2)
  .map(line => line.split("|").slice(1, -1).map(cell => cell.trim()));
const code = text => [...text.matchAll(/`([^`]+)`/g)].map(match => match[1]);

// A repo path (optionally `node `-prefixed, optionally ending in a `*` glob).
function exists(token) {
  const target = token.replace(/^node /, "").replace(/\/$/, "");
  if (!tracked.has(target.split("/")[0])) return true;
  if (!target.includes("*")) return fs.existsSync(path.join(root, target));
  const dir = path.dirname(target), base = path.basename(target).split("*")[0];
  return fs.readdirSync(path.join(root, dir)).some(name => name.startsWith(base));
}

// First-party source only — no tests, docs, data files, generated bundles or
// security/ptk — so a term passes only while real code still uses it.
const source = [
  "src", "tools/picker/src", "providers", "tools/host", "security/compat", "security/engine",
  "background/chat", "background/models", "background/documents", "background/browser", "background/local", "background/mcp",
  "pages/documents", "pages/i18n", "pages/panel"
].flatMap(function walk(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const name = dir + "/" + entry.name;
    if (entry.isDirectory()) return /\/(?:tests?|libraries)$/.test(name) ? [] : walk(name);
    return /\.(js|mjs|cjs|css|html|ps1|cmd)$/.test(name) ? [name] : [];
  });
}).concat("tools/picker/apply-picker.js", "tools/picker/build-application.cjs", "background/entry.js", "background/security-bootstrap.mjs", "pages/startup.js",
  fs.readdirSync(path.join(root, "security")).filter(name => /\.mjs$/.test(name)).map(name => "security/" + name));
const corpus = source.map(file => fs.readFileSync(path.join(root, file), "utf8")).join("\n");
const fileNames = source.map(file => path.basename(file)).join("\n");

const escaped = token => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function used(token) {
  if (token.endsWith("*")) return corpus.includes(token.slice(0, -1)) || fileNames.includes(token.slice(0, -1));
  if (/^[\w.-]+\.[cm]?js$/.test(token)) return fileNames.includes(token);
  if (tracked.has(token.split("/")[0]) || token.startsWith("node ")) return exists(token);
  return new RegExp("(?<![A-Za-z0-9_$])" + escaped(token) + "(?![A-Za-z0-9_$])").test(corpus);
}

test("every tracked top-level folder is in the map of the tree", () => {
  const labeled = new Set(code(section("Map of the tree")).flatMap(token => [token, token.split("/")[0]]));
  const folders = [...tracked].filter(name => fs.statSync(path.join(root, name)).isDirectory());
  assert.deepEqual(folders.filter(folder => !labeled.has(folder)), [], "label these folders in the map of the tree in AGENTS.md");
});

test("every path in the map of the tree exists", () => {
  assert.deepEqual(code(section("Map of the tree")).filter(token => !exists(token)), [], "fix these paths in the map of the tree in AGENTS.md");
});

test("every term in the vocabulary is still in the code", () => {
  const gone = table("Vocabulary").flatMap(row => code(row.join(" "))).filter(token => !used(token));
  assert.deepEqual(gone, [], "these vocabulary terms in AGENTS.md no longer appear in first-party code; rename the term there or restore the code");
});

test("tools/picker/src holds only ki-* modules", () => {
  const odd = fs.readdirSync(path.join(root, "tools/picker/src")).filter(name => !/^ki-[a-z0-9-]+\.(js|mjs|css)$/.test(name));
  assert.deepEqual(odd, [], "Use ki-<topic>.<ext> for an entry point adapter");
});

test("globalThis hooks cert-x defines are named certX<Thing>", () => {
  // fetch is wrapped; isFirefox and ptk_app are set for the vendored PTK code;
  // the __certX names are old aliases; kiTest exists only in a KI_TEST_HOOKS=1 build.
  const legacy = ["fetch", "isFirefox", "ptk_app", "__certXSecurityDastContext", "__certXSecurityResources", "kiTest"];
  const assigned = [...corpus.matchAll(/\bglobalThis\.([A-Za-z_$][\w$]*)\s*(?:\?\?=|\|\|=|=(?!=))/g)].map(match => match[1]);
  assert.deepEqual([...new Set(assigned)].filter(name => !/^certX[A-Z]/.test(name) && !legacy.includes(name)), [], "name a new hook certX<Thing>");
});
