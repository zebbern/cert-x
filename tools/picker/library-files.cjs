// One list describes both the build and the files admitted to the release.
const fs = require("node:fs");
const path = require("node:path");
const {syntaxLanguages} = require("../../src/pages/panel/highlighting.mjs");
const providerIcons = require("../../src/panel/provider-icons.json");

const modules = {
  "background/libraries/openai.mjs": "src/libraries/openai.mjs",
  "background/libraries/anthropic.mjs": "src/libraries/anthropic.mjs",
  "chunks/ui.mjs": "src/libraries/ui.mjs",
  "chunks/docx.mjs": "src/libraries/docx.mjs",
  "chunks/highlighting.mjs": "src/libraries/highlighting.mjs",
  "assets/diagrams/renderer.mjs": "src/adapters/ki-diagram.mjs",
};
for (const language of syntaxLanguages) {
  modules["chunks/languages/"+language+".mjs"] = "@shikijs/langs/"+language;
}

const packages = path.resolve(__dirname,"../../node_modules");
const copies = {
  "chunks/pdf.mjs": "pdfjs-dist/build/pdf.min.mjs",
  "assets/pdf.worker.mjs": "pdfjs-dist/build/pdf.worker.min.mjs",
  "assets/pdf-ocr/tesseract-core-lstm.js": "tesseract.js-core/tesseract-core-lstm.js",
  "assets/pdf-ocr/tesseract-core-lstm.wasm": "tesseract.js-core/tesseract-core-lstm.wasm",
  "assets/pdf-ocr/eng.traineddata.gz": "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "assets/pdf-ocr/LICENSE": "tesseract.js-core/LICENSE",
};
const fonts = "katex/dist/fonts";
for (const name of fs.readdirSync(path.join(packages,fonts))) {
  if (name.endsWith(".woff2")) copies["assets/fonts/"+name] = fonts+"/"+name;
}
for (const file of new Set(Object.values(providerIcons))) {
  if (file.endsWith(".svg")) copies["icon/vendors/"+file] = "@lobehub/icons-static-svg/icons/"+file;
}
const notices = "assets/THIRD_PARTY_NOTICES.txt";
const libraryOutputs = [...Object.keys(modules), ...Object.keys(copies), notices];

module.exports = {packages, modules, copies, notices, providerIcons, libraryOutputs};
