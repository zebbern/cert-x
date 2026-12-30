const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const inventory = require("../build-inventory.cjs");

test("the inventory identifies built resources and excludes local state, project evidence and its own ID", () => {
  const { files, duplicates, build, bytes } = inventory();
  const names = files.map(item => item.name);
  assert.ok(names.includes("manifest.json"));
  assert.ok(names.includes("pages/startup.js"));
  assert.ok(names.includes("providers/settings-directory.js"));
  assert.ok(names.includes("security/skills/security-testing.md"));
  assert.deepEqual(names.filter(name=>/^security\/[^/]+\.md$/.test(name)), [],
    "top-level project documentation stays out of the extension");
  assert.deepEqual(names.filter(name => /^(?:src|vendor|checkbox|docs)\//.test(name)), [],
    "source declarations and the playbook reference documents stay in the checkout");
  assert.ok(names.includes(require("../outputs.cjs").panel));
  assert.ok(!names.some(name => /^(tools\/|providers\/ptk-connection|pages\/build\.json)|\.test\.[cm]?js$/.test(name)));
  assert.deepEqual(build, JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../pages/build.json"), "utf8")));
  assert.equal(bytes, files.reduce((n, file) => n + file.bytes, 0));
  const unique = new Map(files.map(file => [file.sha256, file.bytes]));
  const saved = duplicates.reduce((n, group) => n + group.extraBytes, 0);
  assert.equal(bytes - saved, [...unique.values()].reduce((n, size) => n + size, 0));
});

test("first-party and vendored inputs keep their installed paths and bytes", () => {
  const root = path.resolve(__dirname,"../../..");
  const installed = new Set(inventory().files.map(file=>file.name));
  for (const [source, output] of [
    ["src/manifest.json", "manifest.json"],
    ["src/pages/sidepanel.html", "pages/sidepanel.html"],
    ["src/background/entry.js", "background/entry.js"],
    ["src/providers/providers.js", "providers/providers.js"],
    ["src/assets/pdf-ocr/worker.js", "assets/pdf-ocr/worker.js"],
    ["vendor/assets/pdf-ocr/tesseract-core-lstm.wasm", "assets/pdf-ocr/tesseract-core-lstm.wasm"],
    ["vendor/models/openai.mjs", "background/libraries/openai.mjs"],
    ["vendor/pages/markup.mjs", "pages/libraries/markup.mjs"],
    ["vendor/chunks/preload-helper-BQFdpyiu.js", "chunks/preload-helper-BQFdpyiu.js"],
  ]) {
    assert.ok(installed.has(output), output);
    assert.ok(fs.readFileSync(path.join(root,source)).equals(fs.readFileSync(path.join(root,output))),source);
  }
});

test("changing a panel output changes its build ID without changing the manifest version", t => {
  const read = fs.readFileSync;
  const original = inventory().build;
  t.mock.method(fs, "readFileSync", (file, ...args) => {
    const bytes = read(file, ...args);
    return path.basename(file) === "sidepanel.js" ? Buffer.concat([bytes, Buffer.from(" ")]) : bytes;
  });
  const changed = inventory().build;
  assert.notEqual(changed.id, original.id);
  assert.equal(changed.version, original.version);
  assert.deepEqual(inventory().build, changed);
});
