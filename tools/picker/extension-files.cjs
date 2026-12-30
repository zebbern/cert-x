// These paths are relative to the extension, regardless of the source layout.
// Panel, worker, content-script and style inputs are compiled separately.
const fs = require("node:fs");
const path = require("node:path");
const outputs = require("./outputs.cjs");

const direct = ["_locales","assets","background","icon","media","pages","providers","security"];
const libraries = {
  assets: "assets",
  chunks: "chunks",
  icons: "icon/vendors",
  models: "background/libraries",
  pages: "pages/libraries",
};

function* filesUnder(directory, prefix = "") {
  for (const entry of fs.readdirSync(directory, {withFileTypes:true})) {
    const name = entry.name;
    if (name.startsWith(".") || name === "node_modules" || name === "tests" ||
        /\.test\.[cm]?js$|\.log$/i.test(name) || /^(desktop\.ini|Thumbs\.db)$/i.test(name)) continue;
    const relative = prefix + name;
    if (entry.isDirectory()) yield* filesUnder(path.join(directory,name), relative+"/");
    else if (entry.isFile()) yield relative;
  }
}

function extensionFiles(project) {
  const files = new Map([["manifest.json","src/manifest.json"]]);
  function mount(source, target) {
    for (const file of filesUnder(path.join(project,source))) {
      const name = target + "/" + file;
      if (name.startsWith("providers/ptk-connection.json") || /^security\/[^/]+\.md$/.test(name)) continue;
      const input = source + "/" + file;
      if (files.has(name)) throw Error("Duplicate extension resource " + name + " from " + files.get(name) + " and " + input);
      files.set(name,input);
    }
  }
  for (const dir of direct) mount("src/"+dir,dir);
  for (const [dir,target] of Object.entries(libraries)) mount("vendor/"+dir,target);
  for (const name of Object.values(outputs)) {
    if (files.has(name)) throw Error("Source would overwrite a generated file: " + files.get(name));
  }
  return files;
}

module.exports = {extensionFiles,filesUnder};
