const fs = require("node:fs");
const path = require("node:path");
const postcss = require("postcss");
const tailwind = require("tailwindcss");
const {packages} = require("./library-files.cjs");

function mathStyles(files) {
  // Keep the renderer, stylesheet and font metrics on the same KaTeX version.
  const css = postcss.parse(fs.readFileSync(path.join(packages,"katex/dist/katex.css"),"utf8"));
  const fonts = [];
  css.walkAtRules("font-face", face=>{
    const rules = Object.fromEntries(face.nodes.map(node=>[node.prop,node.value]));
    const file = /url\(["']?fonts\/([\w-]+\.woff2)/.exec(rules.src)?.[1];
    const url = "assets/fonts/"+file;
    if (!files[url]) throw Error("Missing KaTeX font "+rules.src);
    fonts.push({
      family:rules["font-family"].replace(/["']/g,""),
      style:rules["font-style"],weight:rules["font-weight"],
      data:files[url].toString("base64"),
    });
    face.walkDecls("src",decl=>{decl.value='url(/'+url+') format("woff2")';});
  });
  const panel = css.toString();
  // Content scripts register their own FontFace instances in the page.
  css.walkAtRules("font-face",face=>face.remove());
  const selection = css.toString().replaceAll("KaTeX_","certXSelection_KaTeX_");
  return {fonts,panel,selection};
}

async function utilities(panel) {
  const sheet = name=>fs.readFileSync(path.join(packages,"tailwindcss",name+".css"),"utf8");
  const compiler = await tailwind.compile([
    "@layer theme, base, utilities;",
    "@layer theme {",sheet("theme"),"}",
    "@layer base {",sheet("preflight"),"}",
    "@layer utilities { @tailwind utilities; }",
  ].join("\n"));
  // The panel is written with plain JS class strings. Scan just this entry,
  // keeping local profiles and build output out of the class list.
  return compiler.build([...new Set(panel.split(/[\s"'\x60<>{}(),;]+/))]);
}

module.exports = {mathStyles,utilities};
