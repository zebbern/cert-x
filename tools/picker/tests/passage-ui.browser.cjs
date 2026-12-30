// Local reading views only. The test never opens or contacts a reference.
const path = require("node:path");
const { chromium } = require("../../playwright-module.cjs");
const fs = require("node:fs"), assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../../..");

function fixture() {
  const source = ["ki-present-reading", "ki-passage-ui"]
    .map(name => fs.readFileSync(path.join(__dirname, "../../../src/adapters",name+".js"),"utf8")).join("\n");
  return '<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{font:14px system-ui;--wb-blue:#2460bb;--wb-text:#222;--wb-bg:white;--wb-mid:#666;--wb-fill-1:#eee;--wb-line:#ccc;--wb-font:system-ui}.wb-scroll{height:510px;overflow:auto}.space{height:550px}</style>'+
    '<link rel="stylesheet" href="/src/adapters/ki-present-reading.css"><link rel="stylesheet" href="/src/adapters/ki-passage-ui.css">'+
    '<div id="root"></div><script type="module">'+
    'import {kiArticleUrl,kiReadingTimeline,kiPassageHref,kiPassageMatch,kiQuotedSource,kiReadingMatches} from "/pages/documents/references.mjs";'+
    'import {kiWritingWords} from "/background/documents/revisions.mjs";'+
    'import {o as wrap} from "/chunks/chunk-vqPEJQhX.js"; import {i as dom,o as react,t as jsx} from "/chunks/globals-Ckd05O8u.js";'+
    'const _=wrap(react()),A=jsx(),views=wrap(dom(),1);'+
    'const listeners=new Set(); const chrome={storage:{onChanged:{addListener:l=>listeners.add(l),removeListener:l=>listeners.delete(l)},local:{'+
    'get:async key=>({[key]:JSON.parse(localStorage.getItem(key))}),set:async m=>{for(const [key,value] of Object.entries(m)){localStorage.setItem(key,JSON.stringify(value));for(const f of listeners)f({[key]:{newValue:value}},"local")}}}}};'+
    'window.opened=[];window.open=url=>window.opened.push(url); document.addEventListener("click",e=>{const a=e.target.closest("a");if(a){e.preventDefault();window.opened.push(a.href)}});'+
    'Object.defineProperty(navigator,"clipboard",{value:{writeText:async t=>{window.copied=t}}});window.draft="Preserve me";async function kiInsertReadingText(text){window.draft+="\\n"+text}'+
    source+
    'const april={url:"https://club.example/april",title:"Minutes",quote:"Open at noon.",claim:"Noon opening"},may={...april,url:"https://club.example/may"},june={...april,url:"https://club.example/june",quote:"Open at four."};'+
    'function Foldable(){const [closed,fold]=_.useState(false);return A.jsxs("section",{"data-reading-id":"club:one",children:['+
      'A.jsx("button",{onClick:()=>fold(!closed),children:closed?"Expand":"Collapse"}),'+
      '!closed&&A.jsx(KiReadingSources,{lang:"en",data:{sources:[april,may]},selections:[april,{...april,quote:"Weekdays. Open at noon. Weekends. Open at noon."}]})]})}'+
    'views.createRoot(document.querySelector("#root")).render(A.jsxs(A.Fragment,{children:['+
    'A.jsxs("main",{className:"wb-scroll",children:['+
      'A.jsx(Foldable,{}),'+
      'A.jsx(KiReadingOutline,{lang:"en",data:{sections:[{...june,summary:"New meeting time"}]}}),'+
      'A.jsx(KiPassageCompare,{lang:"en",data:{passages:[april,june,may]}}),'+
      'A.jsx("div",{className:"space"})]}),'+
    'A.jsx(KiReadingReturn,{lang:"en"}), A.jsx(KiReadingSets,{lang:"en"})]}));</script>';
}
async function run() {
  const browser = await chromium.launch({ headless:true, executablePath: require("../../chromium-path.cjs") });
  try {
    const page = await browser.newPage({viewport:{width:320,height:840}}), errors=[];
    page.setDefaultTimeout(6000);
    page.on("pageerror", e=>errors.push(e.message));
    await page.route("**/*", route => {
      const { origin, pathname } = new URL(route.request().url());
      if (origin !== "https://reading.test") {errors.push("unexpected request");return route.abort();}
      if (pathname === "/") return route.fulfill({ contentType:"text/html",body:fixture() });
      if (pathname === "/background/documents/revisions.mjs" || pathname === "/pages/documents/references.mjs") return route.fulfill({contentType:"text/javascript",path:path.join(root,pathname.slice(1))});
      if (/^\/(chunks\/[\w.-]+\.js|src\/adapters\/ki-(present-reading|passage-ui)\.css)$/.test(pathname)) return route.fulfill({path:path.join(root,pathname.slice(1))});
      return route.abort();
    });
    const button = (parent,name) => parent.getByRole("button",{name,exact:true});
    await page.goto("https://reading.test/");
    const rows = page.locator(".ki-reading-sources li");
    await rows.nth(1).waitFor();
    assert.match(await rows.first().innerText(),/Exact match/);
    assert.match(await rows.nth(1).innerText(),/Model-supplied/);
    assert.deepEqual(await page.evaluate(()=>window.opened),[]);
    const find = rows.first().getByRole("link",{name:"Find passage"});
    await find.click();
    assert.deepEqual(await page.evaluate(()=>window.opened),["https://club.example/april#:~:text=Open%20at%20noon."]);
    await page.locator("main").evaluate(e=>e.scrollTop=e.scrollHeight);
    await button(page,"Back to passage").click();
    assert.ok(await find.evaluate(e=>document.activeElement===e && e.getBoundingClientRect().top < 510));
    await find.click();
    await button(page,"Collapse").click();
    await button(page,"Back to passage").click();
    await page.getByText("Reopen the original chat and expand the source, then try again.").waitFor();
    await button(page,"Expand").click();
    await button(page,"Back to passage").click();
    assert.ok(await find.evaluate(e=>document.activeElement===e), "Return targets the exact source after a card remount");
    await button(rows.first(),"Find in text").click();
    await button(rows.first(),"Use selected text").click();
    await rows.first().getByText("1 of 2",{exact:true}).waitFor();
    await button(rows.first(),"Close preview").click();
    await button(rows.nth(1),"Copy with source").click();
    assert.equal(await page.evaluate(()=>window.copied), undefined);
    assert.equal(await rows.nth(1).locator(".ki-citation-preview pre").textContent(),"Open at noon.\nMinutes · https://club.example/may");
    await button(rows.nth(1),"Copy").click();
    assert.equal(await page.evaluate(()=>window.copied),"Open at noon.\nMinutes · https://club.example/may");
    await button(rows.nth(1),"Find in text").click();
    assert.equal(await button(rows.nth(1),"Use selected text").count(),0,"Never borrow longer text from another page");
    const text = rows.nth(1).getByLabel("Source text");
    await text.fill("Monday. Open at noon. Friday. Open at noon.");
    await rows.nth(1).getByText("1 of 2",{exact:true}).waitFor();
    await button(rows.nth(1),"Next match").click();
    await rows.nth(1).getByText("2 of 2",{exact:true}).waitFor();
    assert.equal(await rows.nth(1).locator(".ki-citation-preview mark").count(), 1);
    assert.equal(await rows.nth(1).locator(".ki-citation-preview mark").evaluate(el=>el.previousSibling.nodeValue), "Monday. Open at noon. Friday. ");
    await text.fill("We open tomorrow.");
    await rows.nth(1).getByText("No exact match in this text.",{exact:true}).waitFor();
    await rows.nth(1).locator(".ki-citation-preview pre").filter({hasText:"Open at noon."}).waitFor();
    await button(rows.nth(1),"Close preview").click();
    await button(rows.first(),"Insert into draft").click();
    assert.equal(await page.evaluate(()=>window.draft),"Preserve me\nOpen at noon.\nMinutes · https://club.example/april");
    for (const row of [rows.first(),rows.nth(1)]) {
      await button(row,"Save link").click();
      await row.getByLabel("Reading set name").fill("Book club");
      await button(row,"Save").click();
      await row.getByText(/Link saved/).waitFor();
      await button(row,"Compare").click();
    }
    await button(page,"Compare passages").click();
    const modal=page.getByRole("dialog");
    await modal.getByText(/Identical wording/).waitFor();
    assert.deepEqual(await modal.locator(".ki-reading-path").allTextContents(),["/april","/may"]);
    await button(modal,"Close").click();
    const outline=page.locator(".ki-reading-outline");
    await outline.locator("summary").click();
    assert.equal(await outline.locator("blockquote").textContent(),"Open at four.");
    await button(outline,"Open beside").click();
    assert.equal(await page.evaluate(()=>window.opened.at(-1)),"https://club.example/june#:~:text=Open%20at%20four.");
    const compare=page.locator("main .ki-passage-compare");
    assert.deepEqual(await compare.locator("mark").allTextContents(),["noon","four"]);
    await compare.getByLabel("Passage 2").selectOption("2");
    assert.equal(await compare.locator("mark").count(),0);
    for (const width of [320,214,720]) {
      await page.setViewportSize({width,height:800});
      assert.ok(await page.locator("main").evaluate(e=>e.scrollWidth<=e.clientWidth));
    }
    await page.reload();
    await page.locator(".ki-reading-sets summary").click();
    assert.deepEqual(await page.evaluate(()=>window.opened),[]);
    await button(page,"Open all articles").click();
    assert.deepEqual(await page.evaluate(()=>window.opened),["https://club.example/april","https://club.example/may"]);
    assert.ok(!await page.evaluate(()=>localStorage.getItem("ki_reading_sets").includes("Open at noon.")));
    await button(page,"Remove").first().click();
    await page.locator(".ki-reading-sets summary").filter({hasText:"1"}).waitFor();
    assert.deepEqual(errors,[]);
    console.log("Quote provenance, source actions, reading sets, return and multi-passage comparison passed.");
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
