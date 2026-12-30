// Refresh the checked-in, offline asset only when updating these dependencies.
// Run from the repo root, with an empty scratch directory:
// npm install --prefix <scratch> --ignore-scripts --no-save esbuild@0.28.2 beautiful-mermaid@0.1.3 xychart@npm:beautiful-mermaid@1.1.3 @dagrejs/dagre@1.1.8 @dagrejs/graphlib@2.2.4
// node tools/picker/build-diagrams.cjs <scratch>
// The Dagre edition keeps ELK out of the extension. Import only the independent
// XY chart modules from the newer edition, which added bar and line charts.
const fs = require("node:fs"), path = require("node:path");
if (!process.argv[2]) throw Error("Supply the scratch directory containing the pinned packages.");
const modules = path.resolve(process.argv[2], "node_modules");
const output = path.join(__dirname, "../../vendor/assets/diagrams");
const esbuild = require(path.join(modules, "esbuild"));
const packages = ["beautiful-mermaid", "xychart", "@dagrejs/dagre", "@dagrejs/graphlib"];
const notices = packages.map(name => {
  const dir = path.join(modules, name);
  const pkg = require(path.join(dir, "package.json"));
  return pkg.name + " " + pkg.version + "\n" + fs.readFileSync(path.join(dir, "LICENSE"), "utf8").trim();
});

esbuild.build({
  entryPoints: [path.join(__dirname, "../../src/adapters/ki-diagram.mjs")],
  nodePaths: [modules], bundle: true, platform: "browser", format: "esm", minify: true, write: false,
  plugins: [{name: "offline-diagram", setup(build) {
    build.onResolve({filter: /^xychart\//}, ({path: file}) => ({path: path.join(modules, file)}));
    build.onLoad({filter: /[\\/](index\.js|theme\.ts)$/}, ({path: file}) => {
      const code = fs.readFileSync(file, "utf8");
      if (!code.includes("fonts.googleapis.com")) return;
      const contents = code.replace(/const fontImports = \[[\s\S]*?\n  \]/, "const fontImports = []");
      return { contents, loader: file.endsWith(".ts") ? "ts" : "js" };
    });
  }}],
}).then(({outputFiles: [bundle]}) => {
  if (bundle.text.includes("fonts.googleapis.com")) throw Error("Unexpected remote font.");
  fs.mkdirSync(output, {recursive:true});
  fs.writeFileSync(path.join(output, "renderer.mjs"), bundle.contents);
  fs.writeFileSync(path.join(output, "LICENSES.txt"), notices.join("\n\n") + "\n");
});
