// Exercise automatic history cleanup with one explicitly saved document and
// ten ordinary chats. The provider is scripted, offline, and text-only.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const { chromium } = require("../../playwright-module.cjs");
const root = path.resolve(__dirname, "../../..");
const original = "Members meet at the library.", saved = "Our club location is Rose Yard.";
const title = "Reading club invitation", first = "Invitation drafts for July";
let round = 0;
const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  if (req.method === "OPTIONS") return res.end();
  res.setHeader("Content-Type", "application/json");
  if (req.url.endsWith("/models")) return res.end(JSON.stringify({data:[{id:"local/writing",name:"Writer"}]}));
  if (!req.url.endsWith("/chat/completions")) return res.writeHead(404).end();
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const { model, stream } = JSON.parse(Buffer.concat(chunks).toString());
  const i = round++, id = "writing" + i;
  const message = i ? {role:"assistant", content:"Confirmed club entry " + i + "."} : {
    role:"assistant", tool_calls:[{index:0, id:"clubletter",type:"function",
      function:{name:"create_document",arguments:JSON.stringify({title,text:original})}}],
  };
  const reason = i ? "stop" : "tool_calls";
  if (!stream) return res.end(JSON.stringify({id,model,choices:[{index:0,message,finish_reason:reason}]}));
  const part = (delta, finish_reason) => "data: " + JSON.stringify({id,model,object:"chat.completion.chunk",
    choices:[{index:0,delta,finish_reason}]}) + "\n\n";
  res.setHeader("Content-Type","text/event-stream");
  res.end(part(message,null) + part({},reason) + "data: [DONE]\n\n");
});

async function check(ctx) {
  const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  const page = await ctx.newPage(), base = "chrome-extension://" + new URL(worker.url()).host;
  const errors = [];
  page.on("pageerror",error => errors.push(error.message));
  await page.goto(base + "/pages/options.html");
  await worker.evaluate(host => chrome.storage.local.set({
    sidepanel_language:"en",sidepanel_connections:[{id:"demo",label:"Example",presetId:"local",apiKey:"",host}],
  }), "http://127.0.0.1:" + server.address().port + "/v1");
  const button = (view,name) => view.getByRole("button",{name,exact:true});
  const ready = () => page.locator(".ki-profile-control > button:enabled").waitFor();
  const composer = page.locator(".wb-editor").first();
  const send = async (prompt, i) => {
    await composer.fill(prompt);
    await page.locator(".wb-send:enabled").click();
    await page.getByText("Confirmed club entry " + i + ".",{exact:true}).waitFor();
    await ready();
  };
  await page.goto(base + "/pages/sidepanel.html");
  const welcome = page.locator(".wb-welcome-prompt").first();
  await welcome.waitFor();
  await send(first,1);
  const file = page.locator('[data-presentation="create_document"]');
  for (const text of ["Our club location is Maple Square.", saved]) {
    await button(file,"Edit").click();
    const editor = file.locator("dialog.ki-writing-editor");
    await editor.locator("textarea").fill(text);
    await button(editor,"Save").click();
    await editor.waitFor({state:"detached"});
    await file.locator(".ki-writing-preview").filter({hasText:text}).waitFor();
  }
  for (let i=2; i<=11; i++) {
    // Delay the first fresh chat's empty view read. The old chat may also
    // read its existing view to persist a final snapshot during the switch.
    if (i===2) await page.evaluate(async()=>{
      const {ki_contexts} = await chrome.storage.local.get("ki_contexts");
      const existing = new Set(Object.keys(ki_contexts.chats));
      const get = chrome.storage.session.get.bind(chrome.storage.session);
      chrome.storage.session.get = async (key,...args)=>{
        const result = await get(key,...args);
        if (typeof key==="string" && key.startsWith("vs:") && !existing.has(key.slice(3)) && !result[key]) {
          chrome.storage.session.get = get;
          await new Promise(resolve=>{ window.resumeViewLoad=resolve; });
        }
        return result;
      };
    });
    await button(page,"New task").click();
    const confirm = button(page,"Start new task");
    await welcome.or(confirm).first().waitFor({state:"attached"});
    if (await confirm.isVisible()) await confirm.click();
    if (i===2) {
      await page.waitForFunction(()=>!!window.resumeViewLoad);
      assert.ok(!await composer.isVisible() || !await composer.isEditable(),
        "Typing before the new chat restores its draft would be lost");
      await page.evaluate(()=>window.resumeViewLoad());
    }
    await welcome.waitFor();
    await ready();
    await send("Library day " + i,i);
  }
  await page.reload();
  await ready();
  await button(page,"Chat history").click();
  const history = page.locator(".wb-history-page");
  await history.locator(".wb-history-foot").waitFor();
  assert.equal(await history.locator(".wb-history-title").count(),11);
  await history.locator(".wb-history-row").filter({hasText:first}).getByText("Kept",{exact:true}).waitFor();
  await history.locator(".ki-writing-shelf > summary").click();
  const item = history.locator(".ki-shelf-entry");
  await item.locator("summary").filter({hasText:title}).click();
  const shelf = item.locator(".ki-writing-document");
  await shelf.getByText(saved,{exact:true}).waitFor();
  assert.equal(await button(shelf,"Use this revision").count(),0);
  await shelf.getByText("Compare with original").click();
  assert.equal(await shelf.locator("del > div").textContent(),original);
  assert.equal(await shelf.locator("ins > div").textContent(),saved);
  // Editing from the open shelf must also update search, not just the preview.
  const search = history.getByLabel("Search documents");
  const latest = "Our club location is Willow Hall.";
  await button(shelf,"Edit").click();
  const dialog = shelf.locator("dialog.ki-writing-editor");
  await dialog.locator("textarea").fill(latest);
  await button(dialog,"Save").click();
  await dialog.waitFor({state:"detached"});
  await search.fill("Willow");
  await history.getByRole("status").filter({hasText:/^1 document$/}).waitFor();
  await item.waitFor();
  await search.fill("Rose Yard");
  await history.getByText("No matching documents",{exact:true}).waitFor();
  await search.fill("Willow");
  await item.locator("summary").filter({hasText:title}).click();
  await shelf.getByText(latest,{exact:true}).waitFor();
  await button(item,"Open source chat").click();
  await file.getByText(latest,{exact:true}).waitFor();
  await file.getByText("Compare with original").click();
  assert.equal(await file.locator("del > div").textContent(),original);
  assert.equal(await file.locator("ins > div").textContent(),latest);
  assert.equal(round,12,"Reopening a saved document must not send another prompt");
  assert.deepEqual(errors,[]);
  console.log("Eleven chats, retained saved revision and original, Documents view and source chat passed.");
}
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const context=await chromium.launchPersistentContext("",{executablePath:require("../../chromium-path.cjs"),headless:true,
    viewport:{width:410,height:844},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try { await check(context); } finally { await context.close(); }
})().catch(error=>{console.error(error.stack); process.exitCode=1;}).finally(()=>server.close());
