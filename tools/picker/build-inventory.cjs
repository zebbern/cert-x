// Inventory installed resources separately from the source tree. Never read
// the local connection file, browser data or machine-specific configuration.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const cryptoHash = bytes => createHash("sha256").update(bytes).digest("hex");
const root = path.resolve(__dirname, "../..");
const {extensionFiles,filesUnder} = require("./extension-files.cjs");
const outputs = require("./outputs.cjs");

function inventory(base = root) {
  // An existing installation may contain old files. Only the mapped files
  // and compiler outputs belong to the checkout build. Check all files in dist.
  const names = (path.resolve(base) === root
    ? [...extensionFiles(root).keys(), ...Object.values(outputs)]
    : [...filesUnder(base)]
  ).filter(name => name !== outputs.build && !name.startsWith("providers/ptk-connection.json"));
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
