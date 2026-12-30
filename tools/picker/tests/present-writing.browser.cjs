// Render only the writing views with the panel's bundled React and local test data.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("../../playwright-module.cjs");
const root = path.resolve(__dirname, "../../..");
const js = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-present-writing.js"), "utf8");
const html = `<!doctype html><meta charset=utf-8>
<style>
  body { --wb-font: system-ui; --wb-bg: white; --wb-text: #222; --wb-line: #ccc; --wb-mid: #555;
    --wb-fill-1: #eee; --wb-error: #a22; --wb-blue: #36d; }
</style>
<link rel="stylesheet" href="/src/adapters/ki-present-writing.css">
<div id="root"></div>
<script type="module">
  import {o as wrap} from "/chunks/chunk-vqPEJQhX.js";
  import {i as dom, o as react, t as jsx} from "/chunks/globals-Ckd05O8u.js";
  import {kiWritingPrefix, kiWritingMetaPrefix, kiWritingRead as read, kiWritingCommit as commit, kiWritingMoveMarks} from "/background/documents/store.mjs";
  import {kiWritingWords, kiWritingDiff, kiWritingMerge, kiWritingExpected, kiWritingProposalText, kiWritingFind} from "/background/documents/revisions.mjs";
  const _ = wrap(react()), A = jsx(), views = wrap(dom(), 1);
  const listeners = new Set();
  const chrome = { storage: {
    onChanged:{ addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn) },
    session: {
      get: async key => ({[key]:JSON.parse(sessionStorage.getItem(key))}),
      set: async data => { for(const [k,v] of Object.entries(data)) sessionStorage.setItem(k, JSON.stringify(v)); },
      remove: async key => sessionStorage.removeItem(key),
    },
    local: {
      get: async keys => Object.fromEntries(keys.map(key=>[key, key.startsWith("ki_writing_meta:") ? JSON.parse(localStorage.getItem(key)) : localStorage.getItem(key) ?? undefined])),
      set: async update => {
        if (window.rejectSave) throw Error("Synthetic storage failure");
        for (const [key,value] of Object.entries(update)) {
          localStorage.setItem(key,typeof value==="string"?value:JSON.stringify(value));
          for (const fn of listeners) fn({[key]:{newValue:value}},"local");
        }
      }
    }
  }};
  const kiWritingRead = id => read(id,chrome.storage.local);
  const kiWritingCommit = (id,edit) => commit(id,edit,chrome.storage.local);
  Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => {
    if (window.rejectCopy) throw Error("Synthetic clipboard failure");
    window.copied = text;
  }}});
  ${js}
  const content={id:"example:document",data:{title:"Library",text:"First draft"}};
  const kiWritingBaseline = id => id === content.id ? content.data : null;
  const kiWritingShare = async (id,version) => {window.shared={id,version};};
  const root=views.createRoot(document.getElementById("root"));
  const render=window.renderProposal=proposal=>root.render(A.jsxs(A.Fragment,{children:[
    A.jsx(KiWritingDocument,{...content,lang:"en"}),
    A.jsx(KiWritingDocument,{...content,lang:"zh-CN"}),
    A.jsx(KiWritingCompare,{lang:"en",data:{title:"Changes",before:"Shared\\nOld",after:"Shared\\nNew"}}),
    proposal && A.jsx(KiWritingProposal,{lang:"en",chat:"example",id:proposal.key,data:proposal},proposal.key),
  ]}));
  render(null);
</script>`;

async function run() {
  const browser = await chromium.launch({ executablePath: require("../../chromium-path.cjs"), headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 710 } }), errors = [];
    page.setDefaultTimeout(6000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url()), name = url.pathname.slice(1);
      if (url.origin !== "https://writing.test") return route.abort();
      if (!name) return route.fulfill({contentType:"text/html", body:html});
      if (name === "background/documents/store.mjs" || name === "background/documents/revisions.mjs")
        return route.fulfill({contentType:"text/javascript",path:path.join(root,name)});
      if (name === "src/adapters/ki-present-writing.css" || /^chunks\/[\w.-]+\.js$/.test(name))
        return route.fulfill({ path:path.join(root,name) });
      return route.abort();
    });
    await page.goto("https://writing.test/");
    assert.deepEqual(errors, []);
    const button = name => page.getByRole("button",{name, exact:true});
    const text = page.getByRole("textbox", { name: "Document text" });
    await button("Edit").click();
    await text.fill("Discard this");
    await page.keyboard.press("Escape");
    assert.ok(await text.isVisible());
    await button("Keep editing").click();
    assert.equal(await text.inputValue(),"Discard this");
    await button("Cancel").click();
    await button("Discard edits").click();
    await page.locator(".ki-writing-editor").waitFor({ state:"detached" });
    assert.equal(await page.locator(".ki-writing-preview").first().innerText(),"First draft");
    await button("Edit").click();
    await text.fill("A new note");
    await page.evaluate(() => {window.rejectSave=true;});
    await button("Save").click();
    await page.getByRole("alert").filter({ hasText:/save/ }).waitFor();
    assert.equal(await text.inputValue(),"A new note");
    await page.evaluate(() => {window.rejectSave=false;localStorage.setItem("ki_writing:example:document","Changed elsewhere");});
    await button("Save").click();
    await button("Load saved").waitFor();
    assert.ok(await page.locator("dialog").evaluate(el => el.scrollWidth <= el.clientWidth));
    await button("Save my version").click();
    await page.locator(".ki-writing-editor").waitFor({state:"detached"});
    assert.deepEqual(await page.locator(".ki-writing-preview").allInnerTexts(),["A new note","A new note"]);
    await page.reload();
    await page.getByText("Saved on this device",{exact:true}).waitFor();
    await button("Copy").click();
    assert.equal(await page.evaluate(() => window.copied),"A new note");
    await page.evaluate(() => { window.rejectCopy=true; });
    await button("复制").click();
    await page.getByRole("alert").waitFor();
    assert.equal(await page.evaluate(() => window.getSelection().toString()),"A new note");
    await page.getByRole("checkbox", {name:"Changes only"}).check();
    assert.equal(await page.locator('[data-change="same"]').count(),0);
    assert.match(await page.locator("ins").innerText(),/New/);
    assert.match(await page.locator("del").innerText(),/Old/);

    const doc = page.locator(".ki-writing-document").first();
    const original = "Agenda\nSaturday at noon\nPlace\nReading room\nSaturday\nEnd";
    const edited = original.replaceAll("Saturday","Sunday");
    await button("Edit").click();
    await text.fill(original);
    await text.press("Control+f");
    const find = page.getByRole("textbox",{name:"Find text"});
    await find.fill("Saturday");
    await page.getByText("1 / 2",{exact:true}).waitFor();
    await button("Next match").click();
    assert.equal(await text.evaluate(el => el.selectionStart),original.lastIndexOf("Saturday"));
    await button("Previous match").click();
    assert.equal(await text.evaluate(el => el.selectionStart),original.indexOf("Saturday"));
    await page.getByRole("textbox",{name:"Replace with"}).fill("Sunday");
    await button("Replace all").click();
    const replacement = page.locator(".ki-writing-replace");
    await replacement.getByText("Preview replacements · 2").waitFor();
    assert.equal(await text.inputValue(),original);
    assert.equal(await replacement.locator("ins mark").first().innerText(),"Sunday");
    await replacement.getByRole("button",{name:"Next change"}).click();
    await replacement.getByText("Change 2 of 2").waitFor();
    await button("Apply replacements").click();
    assert.equal(await text.inputValue(),edited);
    await button("Close find").click();
    await button("Save").click();
    await doc.locator(".ki-writing-editor").waitFor({state:"detached"});
    const read=()=>page.evaluate(()=>localStorage.getItem("ki_writing:example:document"));
    assert.equal(await read(),edited);
    await doc.getByRole("button",{name:"Save version"}).click();
    await doc.getByLabel("Version name").fill("Sunday copy");
    await doc.getByRole("button",{name:"Save named version"}).click();
    await doc.getByRole("button",{name:"Versions"}).waitFor();
    await doc.getByRole("button",{name:"Use this revision"}).click();
    const shared = await page.evaluate(()=>window.shared);
    assert.equal(shared.version.text,edited);
    const proposal = {title:"Changes",documentId:"document",key:"valid",baseRevision:shared.version.revision,before:edited,
      after:edited.replace("Sunday at noon","Tuesday at noon").replace("Reading room","Library")};
    await page.evaluate(value=>renderProposal(value),proposal);
    const review = page.locator(".ki-writing-proposal");
    await review.getByRole("button",{name:"Accept change 1"}).click();
    await review.getByRole("button",{name:"Reject change 2"}).click();
    assert.equal(await read(),edited);
    await review.getByRole("button",{name:"Apply changes"}).click();
    await review.getByText("Changes applied").waitFor();
    const applied = edited.replace("Sunday at noon","Tuesday at noon");
    assert.equal(await read(),applied);
    await page.evaluate(value=>renderProposal(value),{...proposal,key:"stale"});
    await review.getByText(/out of date/).waitFor();
    assert.equal(await review.getByRole("button",{name:"Apply changes"}).count(),0);
    await review.getByRole("button",{name:"Save version"}).click();
    await review.getByLabel("Version name").fill("Alternative");
    await review.getByRole("button",{name:"Save named version"}).click();
    await review.getByText(/Saved separate version/).waitFor();
    assert.equal(await read(),applied);
    await page.evaluate(value=>renderProposal(value),{...proposal,key:"other",documentId:"different:document"});
    await review.getByText(/Original document unavailable/).waitFor();
    assert.equal(await review.getByRole("button",{name:"Apply changes"}).count(),0);
    await doc.getByRole("button",{name:"Versions"}).click();
    const versions = page.getByRole("dialog",{name:"Versions"});
    await versions.getByLabel("Choose version").selectOption({label:"Sunday copy"});
    await versions.getByRole("button",{name:"Restore to editor"}).click();
    assert.equal(await text.inputValue(),edited);
    assert.equal(await read(),applied);
    await button("Cancel").click();
    await button("Discard edits").click();
    await button("Edit").click();
    await text.fill("Unfinished note");
    await page.waitForFunction(() => sessionStorage.getItem("ki_writing_draft:example:document")?.includes("Unfinished note"));
    await page.reload();
    await button("Recover draft").click();
    assert.equal(await text.inputValue(),"Unfinished note");
    assert.equal(await read(),applied);
    await button("Cancel").click();
    await button("Discard edits").click();
    await page.waitForFunction(()=>!sessionStorage.getItem("ki_writing_draft:example:document"));
    const invitation = "Dear readers,\nWe meet Friday, 4 pm at the library.\nBest regards.";
    await button("Edit").click();
    await text.fill(invitation);
    await button("Save").click();
    await doc.locator(".ki-writing-editor").waitFor({state:"detached"});
    await doc.getByText(invitation, { exact: true }).waitFor();
    assert.equal(await read(),invitation);
    const revision = await page.evaluate(()=>JSON.parse(localStorage.getItem("ki_writing_meta:example:document")).revision);
    const excerpt = { title:"Change the date",documentId:"document",baseRevision:revision,before:"Friday, 4 pm",after:"Saturday, 4 pm" };
    for (const [key,patch] of [
      ["oldreading",{baseRevision:revision-1}],["absent",{before:"Sunday, 4 pm"}],["ambiguous",{before:"e"}],
    ]) {
      await page.evaluate(value=>renderProposal(value),{...excerpt,key,...patch});
      await review.getByRole("alert").waitFor();
      assert.equal(await review.getByRole("button",{name:"Apply changes"}).count(),0);
      assert.equal(await read(),invitation);
    }
    await page.evaluate(value=>renderProposal(value),{...excerpt,key:"unique"});
    await review.getByText(/Exact excerpt/).waitFor();
    assert.ok((await review.innerText()).includes("Dear readers,"));
    assert.ok((await review.innerText()).includes("Best regards."));
    await review.getByRole("button",{name:"Accept change 1"}).click();
    assert.equal(await read(),invitation);
    await review.getByRole("button",{name:"Apply changes"}).click();
    await review.getByText("Changes applied").waitFor();
    assert.equal(await read(),invitation.replace(excerpt.before,excerpt.after));
    const longNote = "Opening chapter\n" + "Book club meeting\n".repeat(100) + "Final chapter";
    await button("Edit").click();
    await text.fill(longNote);
    await text.press("Control+End");
    await button("Bookmark line").click();
    await text.press("Control+Home");
    await button("Bookmark line").click();
    await button("Save").click();
    await doc.locator(".ki-writing-editor").waitFor({state:"detached"});
    await page.reload();
    await button("Edit").click();
    const selected = () => text.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd));
    await text.press("Control+Home");
    await button("Next bookmark").click();
    assert.equal(await selected(),"Final chapter");
    await page.waitForFunction(()=>document.querySelector(".ki-writing-editor textarea").scrollTop > 0);
    await button("Previous bookmark").click();
    assert.equal(await selected(),"Opening chapter");
    await button("Remove bookmark").click();
    await button("Cancel").click();
    await button("Keep editing").click();
    await button("Save").click();
    await doc.locator(".ki-writing-editor").waitFor({state:"detached"});
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("ki_writing_meta:example:document")).bookmarks),[101]);
    assert.deepEqual(errors, []);
    console.log("Writing conflicts, draft recovery, version restore, replacement previews and individual proposal decisions passed.");
  } finally { await browser.close(); }
}
run().catch(error=>{ console.error(error); process.exitCode = 1; });
