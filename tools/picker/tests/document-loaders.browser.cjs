// Load a real DOCX file and lazy syntax modules through the panel. The local
// fixture returns Markdown without interpreting the document itself.
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const {archive} = require("../package-files.cjs");
const {withProfile} = require("./chat-ui-fixture.cjs");

function sampleDocument() {
  const temp=fs.realpathSync(os.tmpdir());
  const dir=fs.mkdtempSync(path.join(temp,"cert-x-docx-"));
  try {
    const doc=path.join(dir,"doc");
    const zip=path.join(dir,"minutes.zip");
    fs.mkdirSync(path.join(doc,"word"),{recursive:true});
    fs.mkdirSync(path.join(doc,"_rels"));
    fs.writeFileSync(path.join(doc,"[Content_Types].xml"),
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    fs.writeFileSync(path.join(doc,"_rels",".rels"),
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
      '<Relationship Id="title" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    fs.writeFileSync(path.join(doc,"word","document.xml"),
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
      '<w:body><w:p><w:r><w:t>Library minutes 423</w:t></w:r></w:p></w:body></w:document>');
    archive(doc,zip);
    return {name:"minutes.docx",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer:fs.readFileSync(zip)};
  } finally {
    assert.equal(path.dirname(dir),temp);
    assert.equal(fs.realpathSync(dir),dir);
    fs.rmSync(dir,{recursive:true,force:true});
  }
}

withProfile(open=>open(false,async(page,respond,requests)=>{
  const samples={
    tsx:"const book = <b>Emma</b>;",js:'const title = "Emma";',json:'{"book":"Emma"}',
    sh:"echo Emma",py:"print('Emma')",go:"package library",rust:"fn book() {}",
    java:"class Library {}",kotlin:"val book = \"Emma\"",c:"int books = 1;",
    html:"<b>Library</b>",css:"b { color: blue; }",xml:"<book/>",sql:"SELECT title FROM books;",
    yaml:"title: Emma",toml:'title = "Emma"',md:"# Reading",diff:"+ Emma",dockerfile:"FROM scratch",
  };
  const {syntaxLanguage,syntaxLanguages}=await import("../../../pages/panel/highlighting.mjs");
  assert.deepEqual(Object.keys(samples).map(syntaxLanguage).sort(),[...syntaxLanguages].sort());
  const fence=String.fromCharCode(96).repeat(3);
  respond("Equation: $x^2$\n\n"+Object.entries(samples).map(([lang,text])=>[fence+lang,text,fence].join("\n")).join("\n\n"));
  await page.locator(".wb-file-input").setInputFiles(sampleDocument());
  await page.locator(".wb-file-card:not(.is-parsing)").waitFor();
  await page.locator(".wb-editor").first().fill("Show the library examples.");
  await page.locator(".wb-send:enabled").click();
  const code=page.locator(".wb-assistant-body .wb-rt-hl");
  await code.nth(Object.keys(samples).length-1).waitFor({state:"attached"});
  assert.deepEqual(await code.allTextContents(),Object.values(samples));
  assert.equal(await page.locator(".wb-assistant-body .katex-mathml annotation").first().textContent(),"x^2");
  assert.ok(await page.evaluate(async()=>{
    const fonts=await document.fonts.load("16px KaTeX_Main");
    return fonts.length>0 && fonts.every(face=>face.status==="loaded");
  }),"the packaged math fonts must load");
  assert.equal(requests.length,1);
  assert.ok(requests[0].messages.some(m=>m.role==="user" && JSON.stringify(m.content).includes("Library minutes 423")));
  console.log("DOCX text reached the provider. Math fonts and all",syntaxLanguages.length,"grammars loaded offline.");
})).catch(error=>{console.error(error);process.exitCode=1;});
