// These files are the ordered, private declarations of two ES entry modules.
// Everything behind an independent interface is imported by the module itself.
// No source is searched, patched or recovered at build time.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const outputs = require("./outputs.cjs");
const {notices} = require("./library-files.cjs");
const {bundleModules,contentScript,packageAssets} = require("./build-libraries.cjs");
const {mathStyles,utilities} = require("./build-styles.cjs");
const {libraryNotices} = require("./library-notices.cjs");
const { specs, tabCapable } = require("../../src/adapters/ki-tools.js");
const root = path.resolve(__dirname, "../..");
const read = name => fs.readFileSync(path.join(root, name), "utf8").trim();

function parts(dir, names, ext = "js") {
  return names.split(" ").map(name => fs.readFileSync(path.join(root, dir, name+"."+ext), "utf8").trimEnd());
}

function workerSettings() {
  // Preserve the existing bootstrap's build identity and catalog. Only data
  // crosses this seam. The executable declarations live in source files.
  const files = [
    "src/adapters/ki-security.js",
    "src/adapters/ki-context.js",
    "src/adapters/ki-provider-compat.js",
    "src/adapters/ki-upload.js",
    "src/security/config.mjs",
    "src/security/service.mjs",
    "src/security/runtime.mjs",
    "src/security/engine/coverage.mjs",
    "src/security/engine/operation-arguments.mjs",
    "src/security/ptk/background/automation.js",
    "src/security/ptk/background/dast/dastEngine.js",
    "src/security/ptk/background/sast.js",
    "src/security/skills/security-testing.md",
  ];
  const fingerprint = createHash("sha256").update(files.map(file =>
    fs.readFileSync(path.join(root,file),"utf8")).join("\n")).digest("hex");
  return [
    "globalThis.certXSecurityBuild = " + JSON.stringify({contract:"agent-security-v2",fingerprint}) + ";",
    "const kiExtraSchemas = " + JSON.stringify(specs) + ";",
    "const kiAdditionalTabTools = " + JSON.stringify(tabCapable) + ";",
    "const kiBundledSkillText = " + JSON.stringify(fs.readFileSync(path.join(root,"src/security/skills/security-testing.md"),"utf8")) + ";"
  ].join("\n");
}

const assets = packageAssets();
const panel = [
  ...parts("src/panel", "imports"),
  read(process.env.KI_FAKE_EFFORT ? "tools/picker/tests/model-efforts.js" : "src/panel/model-efforts.js"),
  ...parts("src/panel", "platform icons preferences status"),
  ...parts("src/adapters", "ki-history-ui"),
  ...parts("src/panel", "activity text-formatting highlighting rich-text typewriter"),
  ...parts("src/panel", "messages export notices permission-requests"),
  ...parts("src/panel", "notice-view activity-view suggestions file-preview transcript"),
  ...parts("src/panel", "onboarding controls appearance session"),

  ...parts("src/panel", "model-directory conversation draft selection-dom attachment-store recordings"),
  ...parts("src/panel", "commands skill-editor recording-view skills dialog-focus images files thread-export"),
  ...parts("src/panel", "composer composer-controls scroll-state"),
  "const kiVendorIcons = "+JSON.stringify(assets.icons)+";",
  ...parts("src/adapters", "ki-components ki-live ki-panel-ui ki-kept-drafts ki-archive"),
  ...parts("src/adapters", "ki-settings ki-context-ui ki-csp-ui ki-ptk-ui ki-dast-ui ki-outputs ki-attachments"),
  ...parts("src/adapters", "ki-attachments-pdf ki-reply-boundary ki-reply-ui ki-chat-cards ki-present-data"),
  ...parts("src/adapters", "ki-present-writing ki-present-reading ki-passage-ui ki-packet ki-writing-library"),
  ...parts("src/adapters", "ki-tab-references ki-chat-extras ki-model-feedback ki-saved-prompts"),
  ...parts("src/panel", "panel-hooks composer-sections app mount"),
].join("\n\n");

const worker = [
  ...parts("src/worker", "imports"),
  workerSettings(),
  ...parts("src/adapters", "ki-prompt-store ki-conversation-worker"),
  ...parts("src/worker", "integration"),
  ...parts("src/adapters", "ki-provider-compat"),
  ...parts("src/security/compat", "dast-inputs"),
  ...parts("src/adapters", "ki-context ki-telemetry ki-graph ki-csp ki-security ki-ptk ki-dast-transport"),
  ...parts("src/adapters", "ki-dast ki-authz ki-permissions ki-background ki-browse ki-native ki-browser-control"),
  ...parts("src/adapters", "ki-workspace"),
  ...parts("src/worker", "events references connection storage sessions page-state"),
  ...parts("src/worker", "page-content documents browser interactions actions timeline recording-state"),
  ...parts("src/worker", "recording-storage sidepanel"),

  ...parts("src/worker", "model-directory presentation capabilities media limits"),
  ...parts("src/worker", "images failure"),
  ...parts("src/worker", "recording-format recording recording-session local-state history"),
  ...parts("src/worker", "session-cleanup preferences skills request-tracking"),
  ...parts("src/worker", "operations dispatch steps turn reminders file-data"),
  ...parts("src/worker", "permissions delegation catalog file-access"),
  ...parts("src/adapters", "ki-upload"),
  ...parts("src/worker", "builtins binding tool-results tools context conversation browser-context prompts"),
  ...parts("src/worker", "chat attachments journal replay transcript-store live chat-queue run chat-updates"),
  ...parts("src/worker", "chat-history"),
  ...parts("src/adapters", "ki-archive-worker"),
  ...parts("src/worker", "archive"),
  ...parts("src/adapters", "ki-history-worker"),
  ...parts("src/worker", "open-history selection"),
  ...parts("src/adapters", "ki-selection-model"),
  ...parts("src/worker", "selection-request connections-ui installation panel-requests"),
  ...(process.env.KI_TEST_HOOKS ? [read("tools/picker/tests/worker-hooks.js")] : []),
  ...parts("src/worker", "launch"),
].join("\n\n");

const math = mathStyles(assets.files);
const recorder = [read("src/content/record.js"), "initializeRecorder();"].join("\n\n");
const selection = [
  "const mathFonts = " + JSON.stringify(math.fonts) + ";",
  "const mathStyles = " + JSON.stringify(math.selection) + ";",
  ...parts("src/content", "runtime selection math markup card excerpt languages toolbar start"),
  "startToolbar();",
].join("\n\n");

const styles = [
  ...parts("src/styles","foundation","css"),
  math.panel,
  read("src/styles/panel.css"),
  ...parts("src/adapters", "ki-picker ki-attachments ki-history-ui ki-archive ki-reply-ui ki-chat-extras", "css"),
  ...parts("src/providers", "security", "css"),
  ...parts("src/adapters", "ki-chat-cards ki-present-data ki-present-writing ki-present-reading ki-passage-ui", "css"),
  ...parts("src/adapters", "ki-packet", "css"),
].join("\n\n");

for (const [name,source] of [[outputs.worker,worker],[outputs.panel,panel]]) {
  try {
    execFileSync(process.execPath,[path.join(__dirname,"scope-check.mjs"),"--module"],{
      input:source,windowsHide:true,stdio:["pipe","inherit","inherit"]
    });
  } catch(error) {
    throw new Error(name+" failed the top-level scope check",{cause:error});
  }
}

module.exports = async function buildApplication() {
  const [libraries,record,toolbar,base] = await Promise.all([
    bundleModules(),
    contentScript(outputs.record,recorder),
    contentScript(outputs.selection,selection),
    utilities(panel),
  ]);
  return {
    ...assets.files,
    ...libraries.files,
    [notices]:libraryNotices([...libraries.inputs,...record.inputs,...toolbar.inputs]),
    [outputs.record]:record.code,
    [outputs.selection]:toolbar.code,
    [outputs.worker]:worker+"\n",
    [outputs.panel]:panel+"\n",
    [outputs.styles]:base+"\n"+styles+"\n",
  };
};
