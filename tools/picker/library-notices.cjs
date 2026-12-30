const fs = require("node:fs");
const path = require("node:path");
const {packages} = require("../../package-lock.json");
const {dependencies} = require("../../package.json");
const root = path.resolve(__dirname,"../..");

// Some monorepos publish the license in the repository root only. These
// copies come from the upstream revisions listed in vendor/README.md.
function licenseFiles(directory, name) {
  const local = fs.readdirSync(directory).sort()
    .filter(file=>/^(licen[sc]e|copying|notice)(?:[.-]|$)/i.test(file))
    .map(file=>path.join(directory,file)).filter(file=>fs.statSync(file).isFile());
  if (local.length) return local;
  let copy;
  if (name.startsWith("@rrweb/") || name === "rrweb" || name === "rrweb-snapshot") copy = "rrweb";
  if (name === "remark-math" || name === "rehype-katex") copy = "remark-math";
  if (name === "@lobehub/icons-static-svg") copy = "lobe-icons";
  if (name === "@tesseract.js-data/eng") copy = "tessdata";
  if (!copy) throw Error("Missing license text for "+name);
  return [path.join(root,"vendor/licenses",copy+".txt")];
}

function libraryNotices(inputs) {
  const used = new Set(Object.keys(dependencies).map(name=>"node_modules/"+name));
  for (const input of inputs) {
    const match = input.replaceAll("\\","/").match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
    if (match) used.add(match[1]);
  }
  const groups = new Map();
  for (const key of [...used].sort()) {
    const pkg = packages[key];
    if (!pkg) throw Error("Bundle contains an unlocked package: "+key);
    const name = pkg.name || key.split("node_modules/").at(-1);
    const license = licenseFiles(path.join(root,key),name)
      .map(file=>fs.readFileSync(file,"utf8").replace(/\r\n?/g,"\n").trim())
      .join("\n\n");
    if (!groups.has(license)) groups.set(license,[]);
    groups.get(license).push(name+"@"+pkg.version+" ("+pkg.license+")\n"+pkg.resolved);
  }
  const sections = ["cert-x browser dependencies"];
  for (const [license,lines] of groups) sections.push(lines.join("\n")+"\n\n"+license);
  return sections.join("\n\n----------------------------------------\n\n")+"\n";
}
module.exports = {libraryNotices};
