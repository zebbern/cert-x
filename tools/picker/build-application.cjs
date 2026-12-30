// These files are the ordered, private declarations of two ES entry modules.
// Everything behind an independent interface is imported by the module itself.
// No source is searched, patched or recovered at build time.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const outputs = require("./outputs.cjs");
const { specs, tabCapable } = require("./src/ki-tools.js");
const root = path.resolve(__dirname, "../..");
const read = name => fs.readFileSync(path.join(root, name), "utf8").trim();

function parts(dir, names, ext = "js") {
  return names.split(" ").map(name => fs.readFileSync(path.join(root, dir, name+"."+ext), "utf8").trimEnd());
}

function workerSettings() {
  // Preserve the existing bootstrap's build identity and catalog. Only data
  // crosses this seam. The executable declarations live in source files.
  const files = [
    "tools/picker/src/ki-security.js",
    "tools/picker/src/ki-context.js",
    "tools/picker/src/ki-provider-compat.js",
    "tools/picker/src/ki-upload.js",
    "security/config.mjs",
    "security/service.mjs",
    "security/runtime.mjs",
    "security/engine/coverage.mjs",
    "security/engine/operation-arguments.mjs",
    "security/ptk/background/automation.js",
    "security/ptk/background/dast/dastEngine.js",
    "security/ptk/background/sast.js",
    "security/skills/security-testing.md",
  ];
  const fingerprint = createHash("sha256").update(files.map(file =>
    fs.readFileSync(path.join(root,file),"utf8")).join("\n")).digest("hex");
  return [
    "globalThis.certXSecurityBuild = " + JSON.stringify({contract:"agent-security-v2",fingerprint}) + ";",
    "const kiExtraSchemas = " + JSON.stringify(specs) + ";",
    "const kiAdditionalTabTools = " + JSON.stringify(tabCapable) + ";",
    "const kiBundledSkillText = " + JSON.stringify(fs.readFileSync(path.join(root,"security/skills/security-testing.md"),"utf8")) + ";"
  ].join("\n");
}

const panel = [
  ...parts("src/panel", "imports"),
  read(process.env.KI_FAKE_EFFORT ? "tools/picker/tests/model-efforts.js" : "src/panel/model-efforts.js"),
  ...parts("src/panel", "assets platform icons preferences status"),
  ...parts("src/panel", "titles"),
  ...parts("tools/picker/src", "ki-history-ui"),
  ...parts("src/panel", "activity text-formatting highlighting rich-text typewriter"),
  ...parts("src/panel", "messages export notices permission-requests"),
  ...parts("src/panel", "notice-view activity-view suggestions file-preview transcript"),
  ...parts("src/panel", "onboarding controls appearance session"),

  ...parts("src/panel", "model-directory groups conversation draft selection-dom attachment-store recordings"),
  ...parts("src/panel", "commands skill-editor recording-view skills dialog-focus images files thread-export"),
  ...parts("src/panel", "composer composer-controls scroll-state"),
  ...parts("tools/picker/src", "ki-vendor-icons ki-components ki-live ki-panel-ui ki-kept-drafts ki-archive"),
  ...parts("tools/picker/src", "ki-settings ki-context-ui ki-csp-ui ki-ptk-ui ki-dast-ui ki-outputs ki-attachments"),
  ...parts("tools/picker/src", "ki-attachments-pdf ki-reply-boundary ki-reply-ui ki-chat-cards ki-present-data"),
  ...parts("tools/picker/src", "ki-present-writing ki-present-reading ki-passage-ui ki-packet ki-writing-library"),
  ...parts("tools/picker/src", "ki-tab-references ki-chat-helpers ki-chat-extras ki-model-feedback ki-saved-prompts"),
  ...parts("src/panel", "panel-hooks composer-sections app mount"),
].join("\n\n");

const worker = [
  ...parts("src/worker", "imports"),
  workerSettings(),
  ...parts("tools/picker/src", "ki-chat-helpers ki-prompt-store ki-conversation-worker"),
  ...parts("src/worker", "integration"),
  ...parts("tools/picker/src", "ki-provider-compat"),
  ...parts("security/compat", "dast-inputs"),
  ...parts("tools/picker/src", "ki-context ki-telemetry ki-graph ki-csp ki-security ki-ptk ki-dast-transport"),
  ...parts("tools/picker/src", "ki-dast ki-authz ki-permissions ki-background ki-browse ki-native ki-browser-control"),
  ...parts("tools/picker/src", "ki-workspace"),
  ...parts("src/worker", "events references connection storage session-index sessions page-state"),
  ...parts("src/worker", "page-content documents browser interactions actions timeline recording-state"),
  ...parts("src/worker", "recording-storage sidepanel"),

  ...parts("src/worker", "model-directory presentation capabilities media limits"),
  ...parts("src/worker", "images failure"),
  ...parts("src/worker", "recording-format recording recording-session local-state titles history"),
  ...parts("src/worker", "session-cleanup preferences skills request-tracking"),
  ...parts("src/worker", "operations dispatch steps turn reminders file-data"),
  ...parts("src/worker", "permissions delegation catalog file-access"),
  ...parts("tools/picker/src", "ki-upload"),
  ...parts("src/worker", "builtins binding tool-results tools context conversation browser-context prompts"),
  ...parts("src/worker", "chat attachments journal replay transcript-store live chat-queue run chat-updates"),
  ...parts("src/worker", "chat-history"),
  ...parts("tools/picker/src", "ki-archive-worker"),
  ...parts("src/worker", "archive"),
  ...parts("tools/picker/src", "ki-history-worker"),
  ...parts("src/worker", "open-history selection"),
  ...parts("tools/picker/src", "ki-selection-model"),
  ...parts("src/worker", "selection-request connections-ui installation panel-requests"),
  ...(process.env.KI_TEST_HOOKS ? [read("tools/picker/tests/worker-hooks.js")] : []),
  ...parts("src/worker", "launch"),
].join("\n\n");

// Pages cannot fetch extension fonts directly. Feed the same font sources
// to both the panel's stylesheet and the isolated selection UI.
const fonts = require("../../src/styles/math-fonts.json");
const mathFonts = fonts.map(({family, style, weight, file}) => ({
  family, style, weight, data: fs.readFileSync(path.join(root, "assets", file)).toString("base64"),
}));
const record = [
  "(() => {",
  read("src/content/libraries/rrweb.js"),
  read("src/content/record.js"),
  "initializeRecorder();",
  "})();",
].join("\n\n");

const selection = [
  "(() => {",
  "const mathFonts = " + JSON.stringify(mathFonts) + ";",
  "const mathStyles = " + JSON.stringify(read("src/content/math.css")) + ";",
  read("src/content/libraries/katex.js"),
  ...parts("src/content", "runtime selection math markup card excerpt languages toolbar start"),
  "startToolbar();",
  "})();",
].join("\n\n");

const styles = [
  ...fonts.map(({family, style, weight, file}) => [
    "@font-face {", "  font-display: block;", "  font-family: "+family+";",
    "  font-style: "+style+";", "  font-weight: "+weight+";",
    "  src: url(/assets/"+file+") format(\"woff2\");", "}",
  ].join("\n")),
  ...parts("src/styles", "math panel", "css"),
  ...parts("tools/picker/src", "ki-picker ki-attachments ki-history-ui ki-archive ki-reply-ui ki-chat-extras", "css"),
  ...parts("providers", "security", "css"),
  ...parts("tools/picker/src", "ki-chat-cards ki-present-data ki-present-writing ki-present-reading ki-passage-ui", "css"),
  ...parts("tools/picker/src", "ki-packet", "css"),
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

module.exports = {
  [outputs.record]:record+"\n",
  [outputs.selection]:selection+"\n",
  [outputs.worker]:worker+"\n",
  [outputs.panel]:panel+"\n",
  [outputs.styles]:styles+"\n"
};
