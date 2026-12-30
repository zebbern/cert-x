// Make a standalone Chrome directory from the installed resource inventory.
// Build beside dist first, so a failed copy/check leaves the last good build.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const inventory = require("./build-inventory.cjs");
const {extensionFiles,generated} = require("./extension-files.cjs");
const check = require("./check-extension.cjs");
const outputs = require("./outputs.cjs");
const root = path.resolve(__dirname,"../..");

const {replaceBuild,archive} = require("./package-files.cjs");

function buildDist(source,dest) {
  replaceBuild(dest,"cert-x",outputs.build,next=>{
    const inputs = extensionFiles(source);
    // Check source paths before mapping them. Every runtime path in an
    // unpacked developer checkout is deliberately ignored by Git.
    if (fs.existsSync(path.join(source,".git"))) {
      const paths = execFileSync("git",["ls-files","--cached","-z"],{cwd:source,encoding:"utf8",windowsHide:true});
      const tracked = new Set(paths.split("\0"));
      for (const input of inputs.values()) {
        if (!tracked.has(input)) throw Error("Untracked extension resource: "+input+". Track it or move it outside the runtime folders.");
      }
    }
    for (const output of generated) if (output !== outputs.build) inputs.set(output,output);
    for (const [name,input] of inputs) {
      const file = path.join(next,name);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.copyFileSync(path.join(source,input),file);
    }
    check(next);
    const {build,files} = inventory(next);
    const expected = JSON.parse(fs.readFileSync(path.join(source,outputs.build),"utf8"));
    if (build.id !== expected.id) throw Error("Extension resources changed during packaging. Rebuild before retrying.");
    fs.copyFileSync(path.join(source,outputs.build),path.join(next,outputs.build));
    console.log("Packaged",files.length+1,"files in",dest);
  });
}

module.exports = {buildDist};
if (require.main === module) {
  if (process.env.KI_TEST_HOOKS || process.env.KI_FAKE_EFFORT)
    throw Error("Unset KI_TEST_HOOKS and KI_FAKE_EFFORT before building a distribution.");
  require("./apply-picker.js").buildCheckout().then(()=>{
    const dest = path.join(root,"dist");
    buildDist(root,dest);
    if (process.argv.includes("--zip")) archive(dest,path.join(root,"cert-x.zip"));
  }).catch(error=>{ console.error(error); process.exitCode = 1; });
}
