// A document save is private. Only the explicitly staged revision should
// reach this loopback writing fixture when the person submits the message.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA,"npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root = path.resolve(__dirname,"../../..");
const original = "Invitation\nFriday\nReading room";
const first = "Invitation\nFriday\nMaple Square";
const latest = "Invitation\nFriday\nPine House";
const proposal = "Invitation\nSaturday\nPine House";
const title = "Club invitation", documentId = "invitation";
const note = "Please revise just the day.";
const payload = (revision,text) => "documentId: " + documentId + "\nbaseRevision: " + revision + "\n\n" + text;
const errors = [], observations = [];
function respond(body,res) {
  const {model, stream, messages} = body;
  const index = observations.length;
  const serialized = JSON.stringify(messages);
  observations.push({
    first: serialized.includes("Maple Square"), latest: serialized.includes("Pine House"),
    exact: serialized.includes(JSON.stringify(payload(2,latest)).slice(1,-1)),
    note: serialized.includes(note),
  });
  function display(id,name,data) {
    return {role:"assistant",tool_calls:[{id,index:0,type:"function",function:{name,arguments:JSON.stringify(data)}}]};
  }
  const message = index === 0 ? display(documentId,"create_document",{title,text:original})
    : index === 2 ? display("newday","propose_revision",{title,documentId,baseRevision:2,before:latest,after:proposal})
    : {role:"assistant",content:index===1 ? "Invitation ready." : "Please review the new day."};
  const finish = message.tool_calls ? "tool_calls" : "stop";
  const id = "reading-"+index;
  if (!stream) return res.end(JSON.stringify({id,model,choices:[{index:0,message,finish_reason:finish}]}));
  const part = (delta,finish_reason) => "data: "+JSON.stringify({id,model,object:"chat.completion.chunk",choices:[{index:0,delta,finish_reason}]})+"\n\n";
  res.setHeader("Content-Type","text/event-stream");
  res.end(part(message,null)+part({},finish)+"data: [DONE]\n\n");
}
const server=http.createServer(async (req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Headers","*");
  if(req.method==="OPTIONS")return res.end();
  res.setHeader("Content-Type","application/json");
  if(req.url.endsWith("/models"))return res.end(JSON.stringify({data:[{id:"sample/writing",name:"Writer"}]}));
  if(!req.url.endsWith("/chat/completions"))return res.writeHead(404).end();
  const chunks=[];
  for await (const part of req) chunks.push(part);
  respond(JSON.parse(Buffer.concat(chunks).toString()),res);
});
async function check(ctx) {
  const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
  const page=await ctx.newPage(), base="chrome-extension://"+new URL(worker.url()).host;
  page.setDefaultTimeout(12000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/pages/options.html");
  await worker.evaluate(host=>chrome.storage.local.set({sidepanel_language:"en",
    sidepanel_connections:[{id:"sample",label:"Local example",presetId:"local",apiKey:"",host}],
  }),"http://127.0.0.1:"+server.address().port+"/v1");
  await page.goto(base+"/pages/sidepanel.html");
  const button=(where,name)=>where.getByRole("button",{name,exact:true});
  const editor=page.locator(".wb-editor").first(), send=page.locator(".wb-send:enabled");
  const doc=page.locator(".ki-writing-document"), preview=doc.locator(".ki-writing-preview");
  const tray=page.locator(".wb-file-card"), attached=page.locator(".ki-staged-revision");
  const use=button(doc,"Use this revision");
  async function save(text) {
    await button(doc,"Edit").click();
    const dialog=doc.locator(".ki-writing-editor");
    await dialog.locator("textarea").fill(text);
    await button(dialog,"Save").click();
    await dialog.waitFor({state:"detached"});
    assert.equal(await preview.innerText(),text);
  }
  async function expectFile(revision,text) {
    await attached.locator("summary").filter({hasText:"r"+revision}).waitFor();
    assert.equal(await tray.count(),1);
    assert.equal(await attached.count(),1);
    assert.equal(await attached.locator("pre").textContent(),payload(revision,text));
    assert.equal(await editor.innerText(),note);
    assert.equal(observations.length,2,"Save and attachment review must never send a request");
  }

  await page.locator(".wb-model-name").filter({hasText:"Writer"}).waitFor();
  await editor.fill("Please write an invitation.");
  await send.click();
  await page.getByText("Invitation ready.",{exact:true}).waitFor();
  await page.locator(".ki-profile-control select:enabled").waitFor();
  assert.equal(await preview.innerText(),original);
  await editor.fill(note);
  await save(first);
  assert.equal(await tray.count(),0);
  await use.click();
  await expectFile(1,first);
  await attached.locator("summary").click();
  assert.ok(await attached.locator("pre").isVisible());
  await save(latest);
  const update=button(attached,"Update attachment");
  await update.waitFor();
  await expectFile(1,first);
  await update.click();
  await expectFile(2,latest);
  await update.waitFor({state:"hidden"});
  await tray.hover();
  await button(tray,"Remove attachment").click();
  await attached.waitFor({state:"detached"});
  assert.equal(await tray.count(),0);
  await use.click();
  await expectFile(2,latest);
  await send.click();
  await page.getByText("Please review the new day.",{exact:true}).waitFor();
  assert.equal(observations.length,4);
  assert.ok(observations.slice(0,2).every(o=>!o.first&&!o.latest&&!o.note));
  assert.deepEqual(observations[2],{first:false,latest:true,exact:true,note:true});
  assert.ok(observations.every(o=>!o.first),"A superseded revision was sent");
  const review=page.locator(".ki-writing-proposal");
  assert.equal(await preview.innerText(),latest,"A proposed revision may not write without review");
  const wideOpened=ctx.waitForEvent("page");
  await page.locator(".ki-plus").click();
  await page.getByText("Open chat in a tab",{exact:true}).click();
  const reader=await wideOpened;
  reader.setDefaultTimeout(12000);
  const wideReview=reader.locator(".ki-writing-proposal");
  await wideReview.locator("button,[role=alert]").first().waitFor();
  assert.equal(await wideReview.getByRole("alert").count(),0, "The reader must recognize the original for a shared revision");
  await button(wideReview,"Accept change 1").click();
  await page.bringToFront();
  await button(review,"Accept change 1").click();
  assert.equal(await preview.innerText(),latest);
  await button(review,"Apply changes").click();
  await review.getByText("Changes applied").waitFor();
  assert.equal(await preview.innerText(),proposal);
  await wideReview.getByText(/out of date/).waitFor();
  assert.equal(await button(wideReview,"Apply changes").count(),0);
  await reader.close();
  await page.reload();
  await doc.getByText(/Revision 3/).waitFor();
  assert.equal(await preview.innerText(),proposal);
  await review.getByText(/out of date/).waitFor();
  assert.equal(await button(review,"Apply changes").count(),0);
  assert.equal(observations.length,4);
  assert.deepEqual(errors,[]);
  console.log("Explicit sharing, update, removal, exact submitted revision and reviewed proposal passed.");
}
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const ctx=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),viewport:{width:410,height:844},
    args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try { await check(ctx); } finally { await ctx.close(); }
})().catch(e=>{console.error(e.stack,observations,errors);process.exitCode=1;}).finally(()=>server.close());
