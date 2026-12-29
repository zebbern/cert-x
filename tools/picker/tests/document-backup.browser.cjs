// Real panel and two throwaway profiles. Only a canned invitation and a local
// provider are used. A test sink collects the JSON instead of saving a file.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA,"npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root = path.resolve(__dirname, "../../.."), errors = [];
const title = "July invitation", original = "Meet at Maple Hall.", milestone = "Meet at Pine House.", latest = "Meet at Rose Yard.\nPoetry · 诗歌";
const version = "Approved location", question = "Draft our invitation";
let replies = 0;
const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  if (req.method === "OPTIONS") return res.end();
  res.setHeader("Content-Type", "application/json");
  if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data:[{id:"example/text",name:"Text"}] }));
  if (!req.url.endsWith("/chat/completions")) return res.writeHead(404).end();
  const chunks = [];
  for await (const part of req) chunks.push(part);
  const { model, stream } = JSON.parse(Buffer.concat(chunks).toString()), id = "sample" + replies;
  const msg = replies++ === 0 ? { role:"assistant", tool_calls:[{type:"function",index:0,id:"sample-note",
    function:{ name:"create_document",arguments:JSON.stringify({title,text:original}) }}] } : {role:"assistant",content:"Invitation ready."};
  const finish = msg.tool_calls ? "tool_calls" : "stop";
  if (!stream) return res.end(JSON.stringify({ model,id,choices:[{message:msg,index:0,finish_reason:finish}] }));
  const event = (delta,finish_reason) => "data: " + JSON.stringify({
    id,model,object:"chat.completion.chunk",choices:[{index:0,delta,finish_reason}],
  }) + "\n\n";
  res.setHeader("Content-Type","text/event-stream");
  res.end(event(msg,null) + event({},finish) + "data: [DONE]\n\n");
});

const button = (view,name) => view.getByRole("button",{name,exact:true});
async function panel(withCatalog,run) {
  const ctx = await chromium.launchPersistentContext("",{
    headless:true,executablePath:require("../../chromium-path.cjs"),viewport:{width:390,height:810},
    args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  });
  try {
    const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
    const page = await ctx.newPage(), base = "chrome-extension://"+new URL(worker.url()).host;
    page.on("pageerror",error=>errors.push(error.message));
    page.setDefaultTimeout(14000);
    await page.goto(base+"/pages/options.html");
    const connections = withCatalog ? [{ id:"demo",label:"Sample",presetId:"local",apiKey:"",host:"http://127.0.0.1:"+server.address().port+"/v1" }] : [];
    await worker.evaluate(connections=>chrome.storage.local.set({ sidepanel_language:"en",sidepanel_connections:connections }),connections);
    await page.goto(base+"/pages/sidepanel.html");
    await page.locator(".ki-profile-control select:enabled").waitFor();
    return await run(page);
  } finally { await ctx.close(); }
}
async function openBackup(page) {
  await button(page,"Chat history").click();
  const archive = page.locator(".ki-archive:not(.ki-writing-shelf)").filter({hasText:"Back up or restore chats"});
  await archive.locator("summary").first().click();
  return archive;
}
async function create(page) {
  const card = page.locator('[data-presentation="create_document"]');
  await page.locator(".wb-editor").first().fill(question);
  await page.locator(".wb-send:enabled").click();
  await page.getByText("Invitation ready.",{exact:true}).waitFor();
  await card.getByText(original,{exact:true}).waitFor();
  async function edit(text) {
    await button(card,"Edit").click();
    const dialog = card.locator("dialog.ki-writing-editor");
    await dialog.locator("textarea").fill(text);
    if (text === latest) {
      await dialog.locator("textarea").press("Control+End");
      await button(dialog,"Bookmark line").click();
      await button(dialog,"Remove bookmark").waitFor();
    }
    await button(dialog,"Save").click();
    await dialog.waitFor({state:"detached"});
    await card.locator(".ki-writing-preview").filter({hasText:text}).waitFor();
  }
  await edit(milestone);
  await button(card,"Save version").click();
  await card.getByLabel("Version name").fill(version);
  await button(card,"Save named version").click();
  await button(card,"Versions").waitFor();
  await edit(latest);
  await button(page,"New task").click();
  const welcome = page.locator(".wb-welcome-prompt").first(), confirm = button(page,"Start new task");
  await welcome.or(confirm).first().waitFor();
  if (await confirm.isVisible()) await confirm.click();
  await welcome.waitFor();
  await page.evaluate(()=>{
    window.captured=[];
    const click=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if(this.download?.endsWith(".json")){
        fetch(this.href).then(r=>r.json()).then(value=>window.captured.push(value));return;
      }
      return click.call(this);
    };
  });
  const archive = await openBackup(page);
  await archive.locator(".ki-archive-list input").check();
  const include = archive.getByRole("checkbox",{name:/Include saved documents and versions/});
  assert.equal(await include.isChecked(),false);
  await button(archive,"Download backup").click();
  await page.waitForFunction(()=>window.captured.length === 1);
  const plain = await page.evaluate(()=>window.captured[0]);
  assert.equal(plain.chats[0].documents,undefined);
  assert.ok(!JSON.stringify(plain).includes(milestone));
  await include.check();
  await button(archive,"Download backup").click();
  await page.waitForFunction(()=>window.captured.length === 2);
  const file = await page.evaluate(()=>window.captured[1]);
  assert.equal(file.chats.length,1);
  const docs=file.chats[0].documents;
  assert.equal(docs.length,1);
  assert.equal(docs[0].title,title);
  assert.equal(docs[0].original,original);
  assert.equal(docs[0].text,latest);
  assert.deepEqual(docs[0].bookmarks,[1],"Bookmark the second line of the saved revision");
  assert.deepEqual(docs[0].versions.map(v=>[v.name,v.text]),[[version,milestone]]);
  const row = page.locator(".wb-history-row").first();
  await row.hover();
  await row.locator(".is-danger").click();
  await page.getByText(/1 saved document including versions/).waitFor();
  assert.equal(await button(page,"Delete chat and documents").count(),1);
  await button(page,"Cancel").click();
  await row.waitFor();
  assert.equal(await button(page,"Undo").count(),0);
  return file;
}
async function restore(page,file) {
  let archive = await openBackup(page);
  const rows = page.locator(".wb-history-row");
  async function preview(count) {
    const picker=page.waitForEvent("filechooser");
    await button(archive,"Open backup").click();
    await (await picker).setFiles({name:"invitation.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(file))});
    await archive.getByText(count,{exact:true}).waitFor();
    await archive.getByText("Documents with saved versions · 1",{exact:true}).waitFor();
  }
  await preview("1 new · 0 unchanged · 0 conflicting");
  assert.equal(await rows.count(),0);
  assert.equal(await page.locator(".ki-writing-shelf").count(),0);
  await button(archive,"Restore backup").click();
  await archive.getByText("Restored 1 chat.",{exact:true}).waitFor();
  await page.reload();
  archive = await openBackup(page);
  await preview("0 new · 1 unchanged · 0 conflicting");
  assert.ok(await button(archive,"Restore backup").isDisabled());
  assert.equal(await rows.count(),1);
  await button(archive,"Cancel").click();
  await page.locator(".ki-writing-shelf > summary").filter({hasText:/Documents.*1/}).click();
  const item = page.locator(".ki-shelf-entry");
  await item.locator(":scope > summary").filter({hasText:title}).click();
  await item.getByText("Read-only backup",{exact:true}).waitFor();
  const doc=file.chats[0].documents[0];
  for (const [label,text] of [["Original",original],[version,milestone],["Revision "+doc.revision,latest]]) {
    const saved=item.locator("details").filter({has:page.getByText(label,{exact:true})});
    await saved.locator("summary").click();
    assert.equal(await saved.locator("pre").textContent(),text);
    assert.deepEqual(await saved.locator("pre mark").allTextContents(),text===latest?["Poetry · 诗歌"]:[]);
  }
  assert.equal(await item.locator("input,textarea,[contenteditable=true]").count(),0);
  assert.equal(await button(item,"Edit").count(),0);
  assert.equal(await page.locator(".ki-shelf-entry").count(),1);
}
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const file = await panel(true,create);
  await panel(false,page=>restore(page,file));
  assert.equal(replies,2);
  assert.deepEqual(errors,[]);
  console.log("Document backup opt-in, named version, delete warning, read-only restore and duplicate suppression passed.");
})().catch(error=>{console.error(error.stack?.slice(0,1000));process.exitCode=1;}).finally(()=>server.close());
