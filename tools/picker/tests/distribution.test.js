const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname,"../../..");
const outputs = Object.values(require("../outputs.cjs"));
const inventory = require("../build-inventory.cjs");
const check = require("../check-extension.cjs");
const { buildDist } = require("../distribution.cjs");
const modules = [
  "pages/panel/appearance.mjs","pages/panel/mentions.mjs","pages/panel/highlighting.mjs",
  "pages/i18n/en.mjs","pages/i18n/zh-CN.mjs","pages/i18n/language.mjs",
  "providers/providers-catalog.mjs","providers/storage.mjs",
  "providers/cancellation.mjs","providers/model-directory.mjs","providers/model-capabilities.mjs","providers/model-reasoning.mjs","providers/model-settings.mjs",
  "background/chat/store.mjs","background/chat/history.mjs","background/chat/title.mjs","background/chat/tabs.mjs","background/chat/journal.mjs","background/chat/errors.mjs",
  "background/chat/context.mjs","background/chat/transcript.mjs","background/chat/compaction.mjs","background/chat/replies.mjs",
  "background/libraries/openai.mjs","background/libraries/anthropic.mjs",
  "background/models/client.mjs","background/models/chat-completions.mjs","background/models/messages.mjs",
  "background/models/stream.mjs","background/models/retry.mjs","background/models/budget.mjs",
  "background/models/usage.mjs","background/models/schema.mjs","background/models/errors.mjs",
  "pages/documents/pdf.mjs","pages/documents/attachments.mjs","pages/documents/references.mjs",
  "background/documents/store.mjs","background/documents/backup.mjs","background/documents/archive.mjs",
  "background/documents/revisions.mjs","background/documents/card-contract.mjs","background/documents/presentation-tools.mjs",
  "background/browser/dialogs.mjs","background/browser/reading.mjs","background/browser/results.mjs",
  "background/mcp/protocol.mjs","background/local/catalog.mjs","background/local/records.mjs","background/local/jobs.mjs"
];

test("installed modules initialize with no application bundle, browser or build step", async t => {
  const {pathToFileURL}=require("node:url");
  const scratch=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"cert-x-modules-"));
  t.after(()=>fs.rmSync(scratch,{recursive:true,force:true}));
  for(const name of modules){
    const file=path.join(scratch,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.copyFileSync(path.join(root,name),file);
  }
  for(const name of modules){
    const installed=await import(pathToFileURL(path.join(scratch,name)).href);
    assert.ok(Object.keys(installed).length,name+" exports no module API");
  }
});

test("a clean package includes only installed resources and the generated build ID", t => {
  const scratch = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"cert-x-dist-"));
  t.after(() => fs.rmSync(scratch,{recursive:true,force:true}));
  const dest = path.join(scratch,"dist");
  buildDist(root,dest);
  const names = fs.readdirSync(dest,{recursive:true}).map(n => n.replaceAll("\\","/"));
  for (const name of [...outputs,...modules,"chunks/ui.mjs","chunks/docx.mjs","chunks/pdf.mjs","chunks/highlighting.mjs","pages/options.js","pages/install-welcome.js","providers/settings-page.js"])
    assert.ok(names.includes(name),name);
  assert.deepEqual(names.filter(n => /^(\.|tools|docs|checkbox|src\b|vendor\b)|\/ptk-connection|\.test\.|^chunks\/options-|^assets\/install-welcome-/.test(n)),[]);
  assert.deepEqual(names.filter(name=>/^security\/[^/]+\.md$/.test(name)),[]);
  assert.ok(names.includes("security/skills/security-testing.md"));
  const id = () => JSON.parse(fs.readFileSync(path.join(dest,"pages/build.json"),"utf8"));
  const first = id();
  assert.deepEqual(first,inventory(dest).build);
  // Cold document readers and syntax grammars only load when needed.
  // The build check must catch missing resources before the first use.
  for (const name of ["chunks/docx.mjs", "chunks/pdf.mjs", "chunks/languages/python.mjs"]) {
    const location = path.join(dest,name);
    const bytes = fs.readFileSync(location);
    fs.unlinkSync(location);
    assert.throws(()=>check(dest),error=>error.message.includes(name));
    fs.writeFileSync(location,bytes);
  }
  fs.writeFileSync(path.join(dest,"pages/stale.js"),"// obsolete");
  fs.unlinkSync(path.join(dest,"pages/options.js"));
  assert.throws(() => check(dest),/options\.js/);
  buildDist(root,dest);
  assert(!fs.existsSync(path.join(dest,"pages/stale.js")));
  assert.deepEqual(id(),first);
  assert.deepEqual(inventory(dest).build,first);
});

test("packaging leaves an unrelated folder intact", t => {
  const dest = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"cert-x-unrelated-"));
  t.after(() => fs.rmSync(dest,{recursive:true,force:true}));
  fs.writeFileSync(path.join(dest,"unrelated.txt"),"keep");
  assert.throws(() => buildDist(root,dest),/not a cert-x build/i);
  assert.equal(fs.readFileSync(path.join(dest,"unrelated.txt"),"utf8"),"keep");
});
