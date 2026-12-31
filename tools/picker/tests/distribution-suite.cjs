// Exercise the installed files with a fresh profile for each Chrome fixture.
const assert = require("node:assert/strict");
const {execFileSync} = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {windowsTar} = require("../package-files.cjs");
const project = path.resolve(__dirname, "../../..");
const dist = path.join(project, "dist");

function verifyFiles(directory, extracted) {
  const entries = fs.readdirSync(directory).sort();
  assert.deepEqual(fs.readdirSync(extracted).sort(), entries, "Unexpected ZIP contents at " + extracted);
  let count = 0;
  for (const name of entries) {
    const from = path.join(directory,name), to = path.join(extracted,name);
    const actual = fs.lstatSync(to);
    if (fs.lstatSync(from).isDirectory()) {
      assert(actual.isDirectory(), name);
      count += verifyFiles(from, to);
    } else {
      assert(actual.isFile() && fs.readFileSync(from).equals(fs.readFileSync(to)), "ZIP mismatch at " + to);
      count++;
    }
  }
  return count;
}

function testExtension(root) {
  const env = {...process.env, CERTX_ROOT:root};
  for (const name of [
    "distribution", "panel-ui", "panel-language", "settings-controls", "settings-nav",
    "model-picker", "model-reasoning", "model-continuation", "model-compatibility",
    "model-media", "openrouter-catalog", "selection-model",
    "chat-compaction", "chat-reliability", "chat-recovery", "chat-actions", "chat-restart", "chat-attachment-retry",
    "chat-queue", "chat-budget", "chat-store", "history-startup", "kept-drafts",
    "chat-controls", "mcp-oauth", "record-arm", "reply-ui", "chat-dialogs", "attachments-pdf", "document-loaders", "document-backup",
  ]) {
    console.log("Testing",name);
    execFileSync(process.execPath,[path.join(__dirname,name+".browser.cjs"),"--dist"],{
      cwd:project, env, windowsHide:true, stdio:"inherit",
    });
  }
}

if (!process.argv.includes("--zip")) {
  testExtension(dist);
} else {
  const temp = fs.realpathSync(os.tmpdir());
  const scratch = fs.mkdtempSync(path.join(temp,"cert-x-release-"));
  try {
    const archive = path.join(project,"cert-x.zip");
    const windows = process.platform === "win32";
    execFileSync(windows ? windowsTar() : "unzip",windows ? ["-xf",archive] : ["-q",archive],
      {cwd:scratch, windowsHide:true, stdio:"inherit"});
    console.log("Verified",verifyFiles(dist,scratch),"ZIP entries against dist.");
    testExtension(scratch);
  } finally {
    assert.equal(path.dirname(scratch),temp);
    assert.equal(fs.realpathSync(scratch),scratch);
    fs.rmSync(scratch,{recursive:true,force:true,maxRetries:5});
  }
}
