// Keep the checkout loadable in place for existing extension IDs and profiles.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const root = path.resolve(__dirname, "../..");
const outputs = require("./outputs.cjs");
const {extensionFiles} = require("./extension-files.cjs");
const buildApplication = require("./build-application.cjs");

async function buildCheckout() {
  const resources = await buildApplication();
  // Refresh just the installed files. Never clear a developer's existing
  // extension directory or overwrite unrelated local configuration.
  for (const [name, input] of extensionFiles(root)) {
    const source = path.join(root,input);
    const dest = path.join(root,name);
    if (fs.existsSync(dest) && fs.readFileSync(source).equals(fs.readFileSync(dest))) continue;
    fs.mkdirSync(path.dirname(dest), {recursive:true});
    fs.copyFileSync(source,dest);
  }
  for (const [name, content] of Object.entries(resources)) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, content);
  }

  // The module validator follows the worker import. On a fresh checkout the
  // worker does not exist until the compiler finishes, so validate here.
  execFileSync(process.execPath, [path.join(root, "tools/security/validate.mjs")],
    { stdio: "inherit", windowsHide: true });
  require("./check-extension.cjs")(root);
  const { build } = require("./build-inventory.cjs")(root);
  fs.writeFileSync(path.join(root, outputs.build), JSON.stringify(build) + "\n");
  console.log("cert-x", build.version, build.id);
}

if (require.main === module) buildCheckout().catch(error=>{ console.error(error); process.exitCode = 1; });
module.exports = {buildCheckout};
