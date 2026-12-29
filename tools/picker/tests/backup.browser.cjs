// Round-trip visible text between two disposable Chromium profiles. All replies
// come from a loopback fixture and all downloads stay in this test's memory.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA || "", "npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root = path.resolve(__dirname, "../../.."), errors = [];
const question = "Reading club opening times";
const answer = "Sunday at noon.\n\n<b>Fiction</b> · **诗歌**";
const server = http.createServer(async (req,res) => {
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
  const {model,stream,messages} = JSON.parse(Buffer.concat(chunks).toString());
  const content = JSON.stringify(messages).includes(question) ? answer : "Unselected reply";
  const message = {role:"assistant",content};
  if (!stream) {
    res.setHeader("Content-Type","application/json");
    return res.end(JSON.stringify({model,id:"local",choices:[{index:0,message,finish_reason:"stop"}]}));
  }
  const event = (delta,finish_reason) => "data: " + JSON.stringify({model,id:"local",object:"chat.completion.chunk",choices:[{index:0,delta,finish_reason}]}) + "\n\n";
  res.writeHead(200,{"Content-Type":"text/event-stream"});
  res.end(event(message,null)+event({},"stop")+"data: [DONE]\n\n");
});
const button = (parent,name) => parent.getByRole("button",{name,exact:true});
const check = (parent,name) => parent.getByRole("checkbox",{name,exact:true});

async function withPanel(source, use) {
  const ctx = await chromium.launchPersistentContext("",{
    headless:true, executablePath:require("../../chromium-path.cjs"), viewport:{width:390,height:812},
    args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  });
  try {
    const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
    const page = await ctx.newPage(), base = "chrome-extension://"+new URL(worker.url()).host;
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(base+"/pages/options.html");
    const display = {sidepanel_theme:source?"dark":"light",sidepanel_language:"en",sidepanel_zoom:1};
    const connections = source ? [{id:"fixture",label:"HIDDEN_PROVIDER",presetId:"local",apiKey:"",host:"http://127.0.0.1:"+server.address().port+"/v1"}] : [];
    await worker.evaluate(data=>chrome.storage.local.set(data),{...display,sidepanel_connections:connections});
    await page.goto(base+"/pages/sidepanel.html");
    await page.locator(".ki-profile-control select:enabled").waitFor();
    async function openArchive() {
      await page.getByRole("button",{name:/history/i}).click();
      const archive = page.locator(".ki-archive");
      await archive.locator("summary").click();
      return archive;
    }
    return await use(page,openArchive);
  } finally {await ctx.close();}
}

async function exportChat(page,openArchive) {
  const editor=page.locator(".wb-editor").first();
  async function send(text,expected) {
    await editor.fill(text);
    await page.locator(".wb-send:enabled").click();
    await page.getByText(expected,{exact:false}).last().waitFor();
    await page.locator(".ki-profile-control select:enabled").waitFor();
  }
  await page.locator(".wb-file-input").setInputFiles([{name:"private-example.txt",mimeType:"text/plain",buffer:Buffer.from("ATTACHMENT_BYTES_MARKER")}]);
  await page.locator(".wb-file-card:not(.is-parsing)").waitFor();
  await send(question, "Sunday at noon.");
  await button(page,"New task").click();
  const confirm = page.getByRole("alertdialog").locator(".wb-btn--primary");
  await page.locator(".wb-welcome-prompt").first().or(confirm).first().waitFor();
  if (await confirm.isVisible()) await confirm.click();
  await page.locator(".wb-welcome-prompt").first().waitFor();
  await send("Unselected conversation", "Unselected reply");
  await page.evaluate(()=>{
    window.captured = [];
    const click=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if(this.download?.endsWith(".json")) {
        fetch(this.href).then(r=>r.json()).then(data=>window.captured.push(data));
        return;
      }
      return click.call(this);
    };
  });
  const archive=await openArchive();
  await page.locator(".wb-history-row").nth(1).waitFor();
  assert.equal(await archive.locator(".ki-archive-list input").count(),2);
  const download=button(archive,"Download backup");
  assert.ok(await download.isDisabled());
  await archive.getByRole("checkbox",{name:/Reading club/i}).check();
  await download.click();
  await page.waitForFunction(()=>window.captured.length===1);
  assert.equal(await page.evaluate(()=>window.captured[0].display),undefined);
  await check(archive,"Include appearance, language and zoom").check();
  await download.click();
  await page.waitForFunction(()=>window.captured.length===2);
  const file=await page.evaluate(()=>window.captured[1]);
  assert.deepEqual(file.display,{sidepanel_theme:"dark",sidepanel_language:"en",sidepanel_zoom:1});
  assert.equal(file.chats.length,1);
  const [chat]=file.chats;
  assert.match(chat.title,/Reading club/i);
  assert.deepEqual(Object.keys(chat).sort(),["date","id","kept","messages","title"]);
  assert.ok(Number.isSafeInteger(chat.date)&&chat.date>0);
  assert.deepEqual(chat.messages,[{role:"user",text:question},{role:"assistant",text:answer}]);
  assert.doesNotMatch(JSON.stringify(file),/ATTACHMENT_BYTES_MARKER|private-example|HIDDEN_PROVIDER|Unselected|127\.0\.0\.1/);
  return file;
}
async function restoreChat(page,openArchive,file) {
  let archive=await openArchive();
  const rows=page.locator(".wb-history-row"), reader=page.locator("dialog.ki-archive-reader");
  const theme=()=>page.evaluate(async()=> (await chrome.storage.local.get("sidepanel_theme")).sidepanel_theme);
  const restore=button(archive,"Restore backup");
  const choose=async (value,expected)=>{
    const picker=page.waitForEvent("filechooser");
    await button(archive,"Open backup").click();
    await (await picker).setFiles({name:"example.json",mimeType:"application/json",buffer:Buffer.from(typeof value==="string"?value:JSON.stringify(value))});
    await archive.getByText(expected,{exact:true}).waitFor();
  };
  const read=async (title,text)=>{
    await rows.filter({has:page.locator(".wb-history-title").filter({hasText:title})}).locator(".wb-history-open").click();
    await reader.getByText(text,{exact:true}).waitFor();
    assert.match(await reader.innerText(),/Read-only backup/);
    assert.equal(await reader.locator("input,textarea,[contenteditable],b,a").count(),0);
    await button(reader,"Close").click();
  };
  for(const malformed of ["not JSON",{...file,version:999},{...file,chats:[...file.chats,{messages:[]}] }]){
    await choose(malformed,"Choose a valid cert-x chat backup.");
    assert.equal(await restore.count(),0);
    assert.equal(await rows.count(),0);
  }
  await choose(file,"1 new · 0 unchanged · 0 conflicting");
  assert.equal(await rows.count(),0);
  assert.ok(!await check(archive,"Replace appearance, language and zoom").isChecked());
  await restore.click();
  await archive.getByText("Restored 1 chat.",{exact:true}).waitFor();
  assert.equal(await theme(),"light");
  assert.equal(await rows.count(),1);
  await read(file.chats[0].title,answer);
  await choose(file,"0 new · 1 unchanged · 0 conflicting");
  assert.ok(await restore.isDisabled());
  await check(archive,"Replace appearance, language and zoom").check();
  await restore.click();
  await archive.getByText(/Restored 0 chats/).waitFor();
  assert.equal(await theme(),"dark");
  assert.equal(await rows.count(),1);
  const edited=structuredClone(file);
  edited.chats[0].title="Different title";
  edited.chats[0].messages[1].text="A different note.";
  await choose(edited,"0 new · 0 unchanged · 1 conflicting");
  assert.ok(await restore.isDisabled());
  await button(archive,"Cancel").click();
  await read(file.chats[0].title,answer);
  await choose(edited,"0 new · 0 unchanged · 1 conflicting");
  await check(archive,"Save conflicts as separate copies").check();
  await restore.click();
  await rows.nth(1).waitFor();
  await page.reload();
  archive=await openArchive();
  await rows.nth(1).waitFor();
  await read(file.chats[0].title,answer);
  await read(edited.chats[0].title,"A different note.");
  await choose(edited,"0 new · 1 unchanged · 0 conflicting");
  assert.ok(await restore.isDisabled());
  assert.equal(await rows.count(),2);
}
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const file=await withPanel(true,exportChat);
  await withPanel(false,(page,open)=>restoreChat(page,open,file));
  assert.deepEqual(errors,[]);
  console.log("Selected text backup, display opt-in, validation, preview, read-only restore, conflicting copies and repeat import passed.");
})().catch(e=>{console.error(e.stack.slice(0,1050));process.exitCode=1}).finally(()=>server.close());
