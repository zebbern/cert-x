const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const {packages,modules,copies,providerIcons} = require("./library-files.cjs");
const root = path.resolve(__dirname,"../..");
const browser = {
  absWorkingDir: root, platform:"browser", target:"es2022", bundle:true,
  write:false, minify:true, metafile:true, legalComments:"inline",
  define:{"process.env.NODE_ENV":'"production"'},
};

const offlineImports = {
  name:"chrome-extension",
  setup(build) {
    // The SDK's optional CLI profile discovery uses dynamic Node imports.
    // cert-x supplies an explicit API key. Do not ship filesystem polyfills.
    build.onResolve({filter:/^node:(fs|path)$/}, args => {
      if (args.kind === "dynamic-import" && args.importer.includes("@anthropic-ai")) {
        return {path:args.path,namespace:"node-only"};
      }
    });
    build.onLoad({filter:/.*/,namespace:"node-only"}, () => ({
      contents:'throw Error("Local SDK profiles are unavailable in Chrome. Choose a configured provider.");',
    }));

    // The Dagre edition handles Mermaid. Use only the XY chart pieces of
    // the newer release so the extension does not have to load ELK.
    build.onResolve({filter:/^xychart\//}, ({path:file})=>({path:path.join(packages,file)}));
    build.onLoad({filter:/[\\/](index\.js|theme\.ts)$/}, ({path:file})=>{
      if (!file.includes("beautiful-mermaid") && !file.includes("xychart")) return;
      const code = fs.readFileSync(file,"utf8");
      if (!code.includes("fonts.googleapis.com")) return;
      return {
        contents:code.replace(/const fontImports = \[[\s\S]*?\n  \]/,"const fontImports = [];"),
        loader:file.endsWith(".ts") ? "ts" : "js",
      };
    });
  },
};

async function bundleModules() {
  const entryPoints = Object.entries(modules).map(([name,input]) => ({in:input,out:name.slice(0,-4)}));
  const built = await esbuild.build({
    ...browser,entryPoints,outdir:root,format:"esm",outExtension:{".js":".mjs"},
    plugins:[offlineImports],
  });
  const files = {};
  for (const output of built.outputFiles) {
    const name = path.relative(root,output.path).split(path.sep).join("/");
    if (!Object.hasOwn(modules,name)) throw Error("Unexpected library output: "+name);
    if (output.text.includes("fonts.googleapis.com")) throw Error("Remote font in "+name);
    files[name] = output.contents;
  }
  return {files,inputs:Object.keys(built.metafile.inputs)};
}

async function contentScript(name, contents) {
  const built = await esbuild.build({
    ...browser,format:"iife",stdin:{contents,resolveDir:root,sourcefile:name},
  });
  return {code:built.outputFiles[0].contents,inputs:Object.keys(built.metafile.inputs)};
}

function packageAssets() {
  const files = {};
  for (const [name,source] of Object.entries(copies)) {
    files[name] = fs.readFileSync(path.join(packages,source));
  }
  const icons = {};
  for (const [key,file] of Object.entries(providerIcons)) {
    if (file.endsWith(".png")) {
      icons[key] = {f:file,img:1};
    } else {
      const svg = files["icon/vendors/"+file].toString("utf8");
      icons[key] = {f:file,mono:/fill="currentColor"/.test(svg.slice(0,200))};
    }
  }
  return {files,icons};
}

module.exports = {bundleModules,contentScript,packageAssets};
