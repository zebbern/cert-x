// Keep the checkout loadable in place for existing extension IDs and profiles.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const root = path.resolve(__dirname, "../..");
const outputs = require("./outputs.cjs");
const resources = require("./build-application.cjs");
for (const [name, content] of Object.entries(resources)) {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, content);
}
fs.writeFileSync(path.join(root, outputs.panelAlias), 'export * from "./' + path.basename(outputs.panel) + '";\n');

// The module validator follows the worker import. On a fresh checkout the
// worker does not exist until the compiler finishes, so validate here.
execFileSync(process.execPath, [path.join(root, "tools/security/validate.mjs")],
  { stdio: "inherit", windowsHide: true });
require("./check-extension.cjs")(root);
const { build } = require("./build-inventory.cjs")(root);
fs.writeFileSync(path.join(root, outputs.build), JSON.stringify(build) + "\n");
console.log("cert-x", build.version, build.id);
