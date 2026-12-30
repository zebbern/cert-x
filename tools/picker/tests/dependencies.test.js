const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const root = path.resolve(__dirname,"../../..");
const manifest = require("../../../package.json");
const {packages} = require("../../../package-lock.json");
const direct = {...manifest.dependencies,...manifest.devDependencies};

test("the dependency lock pins every package and keeps integrity data",()=>{
  for (const [name,spec] of Object.entries(direct)) {
    const version = spec.replace(/^npm:[^@]+@/,"");
    assert.match(version,/^\d+\.\d+\.\d+$/,name);
    assert.equal(packages["node_modules/"+name]?.version,version,name);
  }
  for (const [name,record] of Object.entries(packages)) {
    if (!name) continue;
    assert.equal(new URL(record.resolved).origin,"https://registry.npmjs.org",name);
    assert.match(record.integrity,/^sha512-/,name);
    assert.ok(record.license,name);
  }
});

test("the dependency guide lists every direct package, version, source, license and purpose",()=>{
  const guide = fs.readFileSync(path.join(root,"vendor/README.md"),"utf8");
  const rows = guide.split("\n").filter(line=>line.startsWith("| ["));
  assert.equal(rows.length,Object.keys(direct).length);
  for (const name of Object.keys(direct)) {
    const pkg=packages["node_modules/"+name];
    const release = "https://www.npmjs.com/package/"+(pkg.name || name)+"/v/"+pkg.version;
    const row = rows.find(line=>line.includes("]("+release+")"));
    assert.ok(row?.includes("| "+pkg.version+" | "+pkg.license+" | "),name);
    assert.ok(row.split("|")[4].trim(),name+" needs a purpose");
  }
});

test("generated vendor libraries and copied package files stay out of Git",()=>{
  const files = execFileSync("git",["ls-files","-z","vendor","node_modules"],{cwd:root,encoding:"utf8"}).split("\0").filter(Boolean);
  assert.deepEqual(files.filter(name=>!/^vendor\/(?:README\.md|avatars\/[\w-]+\.png|licenses\/[\w.-]+\.txt)$/.test(name)),[]);
});

test("a packaged extension includes provenance for each shipped dependency",()=>{
  const notices=fs.readFileSync(path.join(root,"assets/THIRD_PARTY_NOTICES.txt"),"utf8");
  for (const name of Object.keys(manifest.dependencies)) {
    const pkg=packages["node_modules/"+name];
    assert.ok(notices.includes((pkg.name || name)+"@"+pkg.version),name);
  }
  assert.match(notices,/MIT License|Permission is hereby granted/);
  assert.match(notices,/Apache License/);
});

test("an offline package contains the matching PDF worker, font files and OCR data",()=>{
  for (const [input,destination] of [
    ["pdfjs-dist/build/pdf.min.mjs","chunks/pdf.mjs"],
    ["pdfjs-dist/build/pdf.worker.min.mjs","assets/pdf.worker.mjs"],
    ["katex/dist/fonts/KaTeX_Main-Regular.woff2","assets/fonts/KaTeX_Main-Regular.woff2"],
    ["tesseract.js-core/tesseract-core-lstm.wasm","assets/pdf-ocr/tesseract-core-lstm.wasm"],
    ["@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz","assets/pdf-ocr/eng.traineddata.gz"],
  ]) {
    const bytes = fs.readFileSync(path.join(root,"node_modules",input));
    assert.ok(bytes.equals(fs.readFileSync(path.join(root,destination))),destination);
  }
});
