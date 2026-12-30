// Inventory installed resources separately from the source tree. Never read
// the local connection file, browser data or machine-specific configuration.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const cryptoHash = bytes => createHash("sha256").update(bytes).digest("hex");
const root = path.resolve(__dirname, "../..");
const resourceDirs = ["_locales", "assets", "background", "chunks", "content-scripts", "icon", "media", "pages", "providers", "security"];
// Retired entry points may remain in an older working directory. They are
// never imported by the new pages and must not leak into a distribution.
const retired = /^(?:chunks\/(?:options|install-welcome|i18n)-[\w-]+\.js|assets\/(?:sidepanel|install-welcome)-[\w-]+\.css)$/;

function inventory(base = root) {
  const names = ["manifest.json"];
  function visit(dir) {
    for (const entry of fs.readdirSync(path.join(base, dir), { withFileTypes: true })) {
      const name = dir + "/" + entry.name;
      if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "tests" ||
          /\.test\.[cm]?js$/.test(name) || name.startsWith("providers/ptk-connection.json") ||
          (dir === "security" && entry.name.endsWith(".md")) ||
          name === "pages/build.json" || name === "chunks/i18n.js" || retired.test(name) || /\.log$/i.test(name) ||
          /^(desktop\.ini|Thumbs\.db)$/i.test(entry.name)) continue;
      if (entry.isDirectory()) visit(name);
      else if (entry.isFile()) names.push(name);
    }
  }
  for (const dir of resourceDirs) visit(dir);
  const files = names.sort().map(name => {
    const bytes = fs.readFileSync(path.join(base, name));
    return { name, bytes: bytes.length, sha256: cryptoHash(bytes) };
  });
  const byContent = new Map();
  for (const file of files) {
    if (!byContent.has(file.sha256)) byContent.set(file.sha256, []);
    byContent.get(file.sha256).push(file);
  }
  const duplicates = [...byContent.values()].filter(group => group.length > 1 && group[0].bytes)
    .map(group => ({ extraBytes: (group.length - 1) * group[0].bytes, paths: group.map(file => file.name) }))
    .sort((a, b) => b.extraBytes - a.extraBytes);
  const version = JSON.parse(fs.readFileSync(path.join(base, "manifest.json"), "utf8")).version;
  const build = { version, id: cryptoHash(JSON.stringify(files)) };
  return { build, bytes: files.reduce((n, file) => n + file.bytes, 0), files, duplicates };
}

if (require.main === module) console.log(JSON.stringify(inventory(), null, 2));
module.exports = inventory;
