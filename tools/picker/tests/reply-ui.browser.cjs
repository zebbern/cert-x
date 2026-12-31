// Scripted text responses, disposable profile and stubbed clipboard/download surfaces.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const { chromium } = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");
const fence = String.fromCharCode(96).repeat(3);
const catalog = n => "[\n" + Array.from({length:n}, (_,i) => '  {"book":"Volume ' + String(i+1).padStart(4,"0") + '","copies":' + (i%8+1) + '}').join(",\n") + "\n]";
const long = catalog(1200);
const short = '{\n  "title": "Library receipts",\n  "cost": 12\n}';
const note = "### Club\n\n- [x] Tea\n- [ ] Coffee\n\nمرحبا بالعالم\n\n| Book | Price |\n| --- | --- |\n| Island | 12 |";
let reply = note + "\n\n" + fence + "json\n" + short + "\n" + fence, finish = "length";
const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Headers","*");
  if (req.method === "OPTIONS") return res.end();
  if (req.url.endsWith("/models")) {
    res.setHeader("Content-Type","application/json");
    return res.end(JSON.stringify({data:[{id:"local/text",name:"Text"}]}));
  }
  if (!req.url.endsWith("/chat/completions")) return res.writeHead(404).end();
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const {model,stream} = JSON.parse(Buffer.concat(chunks).toString());
  const part = (delta, finish_reason) => ({model,id:"local",choices:[{index:0,delta,finish_reason}]});
  if (!stream) {
    res.setHeader("Content-Type","application/json");
    return res.end(JSON.stringify({model,id:"local",choices:[{index:0,message:{role:"assistant",content:reply},finish_reason:finish}]}));
  }
  res.setHeader("Content-Type","text/event-stream");
  res.write("data: " + JSON.stringify(part({role:"assistant",content:reply},null)) + "\n\n");
  res.end("data: " + JSON.stringify(part({},finish)) + "\n\ndata: [DONE]\n\n");
});

async function check(ctx) {
  const worker=ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  const page=await ctx.newPage(), errors=[];
  page.on("pageerror", e=>errors.push(e.message));
  let diagrams=0;
  page.on("request", req=>{ if (req.url().endsWith("/assets/diagrams/renderer.mjs")) diagrams++; });
  const base="chrome-extension://" + new URL(worker.url()).host;
  page.on("requestfailed", req=>{
    if(req.url().startsWith(base+"/chunks/"))errors.push(new URL(req.url()).pathname+" "+req.failure()?.errorText);
  });
  await page.goto(base+"/pages/options.html");
  await worker.evaluate(host=>chrome.storage.local.set({sidepanel_theme:"dark",sidepanel_language:"en",
    sidepanel_connections:[{id:"sample",label:"Sample",host,apiKey:"",presetId:"local"}]}), "http://127.0.0.1:"+server.address().port+"/v1");
  await page.addInitScript(()=>{
    if (!location.pathname.endsWith("sidepanel.html")) return;
    window.blocked=true;
    Object.defineProperty(navigator, "clipboard", {value:{
      writeText:async value=>{ if(window.blocked)throw Error("Simulated failure");window.copied=value; },
      write:async ([item])=>{ if(window.blocked)throw Error("Simulated failure");
        window.turn={plain:await (await item.getType("text/plain")).text(), rich:await (await item.getType("text/html")).text()}; },
    }});
    const click=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if (this.download?.endsWith(".md")) {fetch(this.href).then(r=>r.text()).then(t=>window.exported=t);return;}
      return click.call(this);
    };
  });
  await page.goto(base+"/pages/sidepanel.html");
  const editor=page.locator(".wb-editor").first(), latest=page.locator(".wb-assistant").last();
  const send=async text=>{
    await editor.fill(text);
    await page.locator(".wb-send:enabled").click();
  };
  const setBlocked=value=>page.evaluate(value=>window.blocked=value,value);
  const manual=async (container, expected)=>{
    await container.getByRole("button",{name:"Select text",exact:true}).click();
    const field=container.locator("dialog[open] textarea");
    const selection=await field.evaluate(el=>el.value.slice(el.selectionStart, el.selectionEnd));
    assert.equal(selection,expected);
    await field.press("Escape");
    await field.waitFor({state:"hidden"});
  };
  await page.getByText("Text",{exact:true}).first().waitFor();
  await send("Reading club");
  const notice="The response hit the output length limit and was cut off";
  await page.locator(".wb-notice-text").filter({hasText:notice}).waitFor();
  await page.waitForFunction(n=>document.querySelector(".wb-composer > .ki-sr-only")?.textContent===n,notice);
  const code=latest.locator(".wb-rt-codewrap"),pre=code.locator("pre");
  await code.locator(".wb-rt-hl").waitFor().catch(error=>{
    if (errors.length) throw Error(errors.join("\n"),{cause:error});
    throw error;
  });
  assert.ok(!await pre.getAttribute("aria-label"));
  const portion=await latest.locator("table").evaluate(table=>{
    const value=table.querySelector("td").firstChild;
    const range=document.createRange();
    range.setStart(value,1);range.setEnd(value,4);
    const selection=getSelection();
    selection.removeAllRanges();selection.addRange(range);
    const text=selection.toString();
    selection.removeAllRanges();
    return {text,scrollLabel:table.parentElement.getAttribute("aria-label")};
  });
  assert.deepEqual(portion,{text:"sla",scrollLabel:null});
  const copyCode=async()=>{await code.hover();await code.locator(".wb-rt-copy").click();};
  const copyMessage=async()=>{await latest.hover();await latest.getByRole("button",{name:"Copy message"}).click();};
  await copyCode();
  await manual(code,short);
  await setBlocked(false);await copyCode();
  await code.locator(".wb-rt-copy").filter({hasText:"Copied"}).waitFor();
  assert.equal(await page.evaluate(()=>window.copied),short);
  await setBlocked(true);await copyMessage();
  await manual(latest.locator(".wb-feedback"),"> "+notice+"\n\n"+reply);
  await setBlocked(false);await copyMessage();
  await latest.locator(".wb-mini-action.on").waitFor();
  assert.equal(await page.evaluate(()=>window.copied),"> "+notice+"\n\n"+reply);
  await setBlocked(true);
  await latest.getByRole("button",{name:"Select turns to export"}).click();
  const bar=page.locator(".wb-turn-bar"),copy=bar.locator(".wb-turn-bar-action").first();
  await copy.click();await bar.locator(".ki-copy-issue").waitFor();
  assert.equal(await bar.locator(".wb-turn-bar-all").getAttribute("aria-checked"),"true");
  await bar.getByRole("button",{name:"Select text"}).click();
  const fallback=bar.locator("dialog[open] textarea");
  const manuallySelected=await fallback.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd));
  await fallback.press("Escape");
  await setBlocked(false);await copy.click();
  await page.waitForFunction(()=>window.turn);
  const {plain,rich}=await page.evaluate(()=>window.turn);
  assert.equal(plain,manuallySelected);
  assert.ok(plain.includes(notice)&&plain.includes(short)&&plain.includes("[x] Tea")&&plain.includes("مرحبا بالعالم"));
  assert.ok(rich.includes(notice)&&rich.includes("<table>")&&rich.includes("checkbox")&&rich.includes("<pre>"));
  await bar.locator(".wb-turn-bar-action").last().click();
  await page.getByText("Markdown download requested",{exact:true}).waitFor();
  await page.waitForFunction(()=>window.exported);
  assert.ok((await page.evaluate(()=>window.exported)).includes(plain));
  await bar.locator(".wb-icon-button").click();
  finish="stop";
  reply=fence+"json\n"+long+"\n"+fence;
  await send("Large catalog");
  await latest.getByRole("button",{name:"Show highlighting"}).waitFor();
  await page.locator(".ki-profile-control > button:enabled").waitFor();
  await page.waitForFunction(n=>document.querySelectorAll(".wb-rt-pre")[1]?.textContent.length===n,long.length);
  assert.equal(await pre.textContent(),long);
  assert.equal(await pre.locator("*").count(),1);
  await copyCode();assert.equal(await page.evaluate(()=>window.copied),long);
  await code.locator(".ki-highlight").click();await pre.locator(".wb-rt-hl").waitFor();
  assert.equal(await pre.textContent(),long);
  await code.locator(".ki-highlight").click();assert.equal(await pre.locator("*").count(),1);
  await page.reload();
  await page.locator(".ki-highlight").waitFor();
  assert.equal(await pre.textContent(),long);
  assert.equal(await pre.locator("*").count(),1);
  reply="### Wide examples\n\n|"+Array(8).fill("Column").join("|")+"|\n|"+Array(8).fill("---").join("|")+"|\n|"+Array(8).fill("Library").join("|")+"|\n\n"+fence+"text\n"+"sample ".repeat(60)+"end\n"+fence;
  await send("Wide table");
  for (const label of ["Table, scrolls sideways","Code, scrolls sideways"]) {
    const scroller=latest.getByRole("group",{name:label});
    await scroller.waitFor();
    await scroller.focus();await scroller.press("ArrowRight");
    await page.waitForFunction(name=>document.activeElement.getAttribute("aria-label")===name&&document.activeElement.scrollLeft>0,label);
  }
  assert.equal(diagrams,0,"ordinary messages should not load the preview renderer");
  const flow="flowchart LR\nA[Borrow] --> B[Return]";
  const sequence="sequenceDiagram\nLibrary->>Reader: Book ready";
  const chart="xychart-beta\nx-axis [May,June]\nbar [3,5]";
  const broken="flowchart LR\nA -->";
  reply=[flow,sequence,chart,broken].map(text=>fence+"mermaid\n"+text+"\n"+fence).join("\n\n");
  await send("Reading club diagrams");
  const previews=latest.locator(".ki-diagram");
  await previews.nth(3).getByRole("status").waitFor();
  assert.equal(await previews.nth(3).locator("pre").textContent(),broken);
  for (let i=0;i<3;i++) {
    const image=previews.nth(i).locator("img");
    await image.waitFor();
    const svg=await image.evaluate(async el=>{
      await el.decode();
      if (!el.naturalWidth || !el.naturalHeight) throw Error("Empty preview");
      return (await fetch(el.src)).text();
    });
    assert.ok(svg.includes(["Borrow","Book ready","May"][i]));
    assert.doesNotMatch(svg,/@import/);
  }
  assert.equal(diagrams,1);
  const chartView=previews.nth(2);
  await chartView.getByRole("button",{name:"Actual size"}).click();
  assert.ok(await chartView.locator(".ki-diagram-view").evaluate(el=>el.scrollWidth>el.clientWidth));
  await chartView.getByRole("button",{name:"Fit to width"}).click();
  assert.ok(await chartView.locator(".ki-diagram-view").evaluate(el=>el.scrollWidth===el.clientWidth));
  const first=previews.first();
  // Reload above resets the fixture's simulated clipboard failure.
  await setBlocked(false);
  await first.locator(".wb-rt-copy").click();
  assert.equal(await page.evaluate(()=>window.copied),flow);
  await first.getByRole("button",{name:"Show source"}).click();
  assert.equal(await first.locator("pre").textContent(),flow);
  await first.getByRole("button",{name:"Preview"}).click();
  await first.locator("img").waitFor();
  await copyMessage();
  assert.equal(await page.evaluate(()=>window.copied),reply);
  // Throw only in the new block's layout effect. The original row should
  // re-render on retry without submitting a second message or losing drafts.
  await page.evaluate(()=>{
    const observe=ResizeObserver.prototype.observe;
    ResizeObserver.prototype.observe=function(el,...rest){
      if (el.matches(".wb-rt-pre") && el.textContent.includes("Row retry fixture")) throw Error("Simulated row failure");
      return observe.call(this,el,...rest);
    };
    window.restoreRendering=()=>{ ResizeObserver.prototype.observe=observe; };
  });
  reply="### Receipt\n\n"+fence+"text\nRow retry fixture\n"+fence;
  await send("New receipt");
  const failed=page.locator(".ki-render-fallback");
  await failed.waitFor();
  await page.locator(".ki-profile-control > button:enabled").waitFor();
  assert.equal(await failed.locator("pre").textContent(),reply);
  await editor.fill("Keep this unsent note");
  const previous=await page.locator(".wb-stream-row").count();
  assert.equal(await page.locator(".ki-diagram img").count(),3);
  await page.evaluate(()=>window.restoreRendering());
  await failed.getByRole("button",{name:"Try again"}).click();
  await failed.waitFor({state:"detached"});
  await latest.locator("pre").filter({hasText:"Row retry fixture"}).waitFor();
  assert.equal(await page.locator(".wb-stream-row").count(),previous);
  assert.equal(await editor.textContent(),"Keep this unsent note");
  assert.deepEqual(errors,[]);
  console.log("Verified manual copy, cutoff and export, keyboard overflow, offline Mermaid previews, source and local row retry.");
}
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const ctx=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),viewport:{width:390,height:812},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try { await check(ctx); } finally { await ctx.close(); }
})().catch(e=>{console.error(e.stack.slice(0,950));process.exitCode=1}).finally(()=>server.close());
