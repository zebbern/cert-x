// Model-facing integration check. The fixture uses a local catalog and
// streams native function calls through the real extension, never a paid model.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const fs = require("node:fs"), os = require("node:os");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA, "npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root = path.resolve(__dirname, "../../..");
const samples = {
  ask_user: { question: "Which day works for the reading club?", options: ["Friday", "Saturday"] },
  present_table: { title: "Books for Saturday", columns: ["Book", "Pages", "Available"],
    rows: [["North", 30, true], ["South", 4, false], ["East", 25, null]] },
  present_chart: { title: "Monthly attendance", type: "bar", labels: ["May", "Jun", "Jul"],
    series: [{ name: "Readers", values: [12, 24, 20] }], unit: "people" },
  create_document: { title: "Invitation", text: "Dear readers,\nPlease join us this Saturday at noon." },
  compare_drafts: { title: "Changes to the invitation", before: "Dear readers,\nFriday at noon.", after: "Dear readers,\nSaturday at noon." },
  show_sources: { title: "Reading list references", sources: [
    { claim: "The meeting is listed for Saturday.", title: "Club calendar", url: "https://example.org/calendar", quote:"Saturday at noon." },
    { claim: "The room opens at eleven.", title:"Minutes", url:"https://example.org/minutes", quote:"Saturday at eleven." },
  ] },
  read_aloud: { title: "Hear the invitation", text: "Please join us this Saturday at noon." },
};
const calls = [["ask_user"], ["present_table", "present_chart"], ["create_document","compare_drafts"], ["show_sources","read_aloud"]];
const errors = [], received = [];
let rounds = 0;
function respond(request, res) {
  const { model, messages, tools } = request;
  const offered = new Map(tools.map(t => [t.function.name, t.function]));
  assert.equal(offered.size, tools.length, "Every advertised name must be unique");
  assert.ok(offered.has("find") && offered.has("save_file"), "Exercise chat tools alongside page and file tools");
  const readTab = offered.get("read_page").parameters.properties.tab;
  assert.equal(readTab.type,"integer");
  assert.equal(readTab.minimum,1);
  assert.equal(readTab.maximum,2147483647);
  const click = offered.get("click").parameters;
  assert.equal(click.properties.ref.type,"string");
  assert.ok(!click.required?.includes("selector"), "A ref-only request must fit the published schema");
  assert.ok(offered.get("fill").parameters.required.includes("value"));
  assert.ok(tools.findIndex(t => t.function.name === "present_table") < tools.findIndex(t => t.function.name === "save_file"));
  const system = messages.filter(m => m.role === "system").map(m => m.content).join("\n");
  assert.match(system, /ask_user/);
  assert.match(system, /propose_revision/);
  for (const name of Object.keys(samples)) {
    const spec = offered.get(name);
    assert.ok(spec, "Missing provider tool: " + name);
    assert.equal(spec.parameters.type, "object");
    for (const key of Object.keys(samples[name])) assert.ok(spec.parameters.properties[key],name + "." + key);
  }
  const index = rounds++, expected = calls[index - 1] || [];
  for (const name of expected) {
    const result = messages.find(m => m.role === "tool" && m.tool_call_id === "demo_" + name);
    assert.ok(result, "Missing result for " + name);
    const reply = typeof result.content === "string" ? result.content : result.content.map(p => p.text).join("");
    if (name === "ask_user") assert.ok(reply.includes("Saturday"),reply.slice(0,300));
    else assert.ok(reply.includes('"presented"') && reply.includes(name),reply.slice(0,300));
    if (name === "present_table") assert.match(reply, /download CSV from this table/);
    received.push(name);
  }
  assert.ok(index <= calls.length, "Unexpected extra provider request");
  const batch = calls[index];
  const pieces = batch?.map((name,i) => ({ index:i, id:"demo_" + name, type:"function", function:{name, arguments: JSON.stringify(samples[name])} }));
  const finish = pieces ? "tool_calls" : "stop";
  const text = "The club pack is ready.";
  if (!request.stream) {
    res.setHeader("Content-Type","application/json");
    const message = pieces ? {role:"assistant",content:null,tool_calls:pieces} : {role:"assistant",content:text};
    return res.end(JSON.stringify({id:"club"+index,model,choices:[{index:0,message,finish_reason:finish}]}));
  }
  res.writeHead(200,{"Content-Type":"text/event-stream"});
  const send = (delta,finish_reason=null) => res.write("data: "+JSON.stringify({id:"club"+index,model,object:"chat.completion.chunk",
    choices:[{index:0,delta,finish_reason}]})+"\n\n");
  send({role:"assistant"});
  if (pieces) {
    send({tool_calls:pieces.map(p=>({...p,function:{...p.function,arguments:p.function.arguments.slice(0,9)}}))});
    send({tool_calls:pieces.map(p=>({index:p.index,function:{arguments:p.function.arguments.slice(9)}}))});
  } else send({content:text});
  send({},finish);
  res.end("data: [DONE]\n\n");
}
const server=http.createServer(async (req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Headers","*");
  if (req.method==="OPTIONS") return res.end();
  if (req.url.endsWith("/models")) {
    res.setHeader("Content-Type","application/json");
    return res.end(JSON.stringify({data:[{id:"local/writing",name:"Writer"}]}));
  }
  if (!req.url.endsWith("/chat/completions")) return res.writeHead(404).end();
  const chunks=[];
  for await (const chunk of req) chunks.push(chunk);
  try { respond(JSON.parse(Buffer.concat(chunks).toString()),res); }
  catch (error) { errors.push(error.message); res.writeHead(400).end("Unexpected presentation call"); }
});
async function check(ctx) {
  const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
  const page=await ctx.newPage(), base="chrome-extension://"+new URL(worker.url()).host;
  page.setDefaultTimeout(14000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/pages/options.html");
  await worker.evaluate(host=>chrome.storage.local.set({
    sidepanel_theme:"dark",sidepanel_language:"en",sidepanel_connections:[{id:"sample",label:"Sample",presetId:"local",apiKey:"",host}],
  }),"http://127.0.0.1:"+server.address().port+"/v1");
  await page.addInitScript(()=>{
    window.playback=[];
    Object.defineProperty(window,"SpeechSynthesisUtterance",{value:class { constructor(text){this.text=text;} }});
    Object.defineProperty(window,"speechSynthesis",{value:{
      getVoices:()=>[{voiceURI:"sample",name:"Sample",localService:true,default:true,lang:"en-US"}],
      speak(s){window.playback.push([s.text,s.rate]);s.onstart?.();},
      pause(){window.playback.push("paused");},resume(){window.playback.push("resumed");},cancel(){window.playback.push("cancelled");}
    }});
    const click=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if (this.download?.endsWith(".csv")) { fetch(this.href).then(r=>r.text()).then(text=>window.csv=text);return; }
      return click.call(this);
    };
  });
  const card=name=>page.locator('[data-presentation="'+name+'"]');
  const button=(where,name)=>where.getByRole("button",{name,exact:true});
  const shot=async name=>{if(process.env.CARD_SHOTS)await page.screenshot({path:path.join(process.env.CARD_SHOTS,name+".png")});};
  try {
    await page.goto(base+"/pages/sidepanel.html");
    await page.locator(".wb-model-name").filter({hasText:"Writer"}).waitFor();
    const editor=page.locator(".wb-editor").first();
    await editor.fill("Ask which day we meet, then prepare a reading club pack with a table, chart, invitation, comparison, reference and audio player.");
    await editor.press("Enter");
    const ask=card("ask_user");
    await ask.getByRole("radio",{name:"Saturday"}).waitFor();
    assert.equal(rounds,1);
    await ask.getByRole("radio",{name:"Saturday"}).check();
    assert.equal(rounds,1);
    await shot("question");
    await button(ask,"Send answer").click();
    await page.getByText("The club pack is ready.",{exact:true}).first().waitFor({timeout:25000});
    await page.locator(".ki-profile-control select:enabled").waitFor();
    assert.deepEqual(received.sort(),Object.keys(samples).sort());
    assert.equal(await page.locator(".wb-livebar.is-summary").count(),0,"Cards don't need a second activity log");
    assert.equal(await page.locator(".ki-chat-card").count(),7);
    assert.match(await ask.innerText(),/Your answer · Saturday/);
    for (const name of Object.keys(samples)) {
      await card(name).evaluate(el=>el.scrollIntoView({block:"center"}));
      await shot(name);
    }
    const table = card("present_table"), chart=card("present_chart");
    await table.locator("th").nth(1).getByRole("button").click();
    assert.equal(await table.locator("tbody tr").first().locator("td").first().innerText(),"South");
    await table.getByLabel("Search table").fill("north");
    assert.equal(await table.locator("tbody tr").count(),1);
    await button(table,"Download CSV").click();
    await page.waitForFunction(()=>window.csv);
    const csv=await page.evaluate(()=>window.csv);
    assert.match(csv,/North/);assert.doesNotMatch(csv,/South/);
    await button(chart,"Next data point").click();
    await chart.locator("summary").click();
    assert.ok((await chart.locator("table").innerText()).includes("24"));
    const doc=card("create_document"), diff=card("compare_drafts");
    await button(doc,"Edit").click();
    const modal=page.locator("dialog.ki-writing-editor");
    await modal.locator("textarea").fill("Edited invitation · Saturday");
    await button(modal,"Save").click();
    await modal.waitFor({state:"hidden"});
    assert.match(await doc.innerText(),/Edited invitation/);
    await doc.getByText("Compare with original",{exact:true}).click();
    assert.match(await doc.locator("del").innerText(),/Dear readers/);
    assert.match(await doc.locator("ins").innerText(),/Edited invitation/);
    await doc.getByText("Compare with original",{exact:true}).click();
    assert.match(await diff.locator("del").innerText(),/Friday/);
    assert.match(await diff.locator("ins").innerText(),/Saturday/);
    const sources=card("show_sources");
    assert.deepEqual(await sources.locator("a.ki-passage-link").evaluateAll(links=>links.map(a=>a.href)), samples.show_sources.sources.map(s=>s.url));
    assert.match(await sources.innerText(),/listed for Saturday/);
    const audio=card("read_aloud");
    assert.deepEqual(await page.evaluate(()=>window.playback),[]);
    await button(audio,"Play").click();
    await button(audio,"Pause").click();
    await button(audio,"Resume").click();
    await button(audio,"Stop").click();
    assert.deepEqual(await page.evaluate(()=>window.playback),[[samples.read_aloud.text,1],"paused","resumed","cancelled"]);
    await editor.fill("Keep this draft.");
    const readerOpened=page.context().waitForEvent("page");
    await page.locator(".ki-plus").click();
    await page.getByText("Open chat in a tab",{exact:true}).click();
    const reader=await readerOpened;
    reader.setDefaultTimeout(12000);
    await reader.setViewportSize({width:1120,height:800});
    await reader.locator(".ki-chat-reader").getByText("Edited invitation · Saturday",{exact:true}).waitFor();
    assert.equal(await reader.locator(".ki-chat-card").count(),7);
    assert.equal(await reader.locator(".ki-question,.wb-editor").count(),0);
    assert.equal(await reader.getByRole("button",{name:"Use this revision"}).count(),0);
    await reader.locator('[data-presentation="present_table"] tbody').getByText("North",{exact:true}).waitFor();
    assert.equal(await reader.locator('[data-presentation="present_table"] tbody tr').count(),1);
    const readerSources=reader.locator('[data-presentation="show_sources"]');
    await button(readerSources,"Compare").first().click();
    await button(readerSources,"Compare").last().click();
    assert.equal(await button(reader,"Compare passages").count(),1,"Wide reader must expose the selected passages");
    await button(reader,"Compare passages").click();
    const comparison=reader.getByRole("dialog",{name:"Compare passages"});
    assert.deepEqual(await comparison.locator("blockquote").allTextContents(),samples.show_sources.sources.map(s=>s.quote));
    await button(comparison,"Close").click();
    await button(reader,"Clear").click();
    await button(readerSources,"Insert into draft").first().click();
    await readerSources.getByText("Inserted into draft",{exact:true}).waitFor();
    const wideTable=reader.locator('[data-presentation="present_table"]');
    await wideTable.getByLabel("Search table").fill("south");
    await wideTable.locator("tbody").getByText("South",{exact:true}).waitFor();
    await wideTable.getByRole("checkbox",{name:"Select row 1",exact:true}).check();
    await table.locator("tbody").getByText("South",{exact:true}).waitFor();
    await table.locator('tbody input[type="checkbox"]:checked').waitFor();
    assert.equal(await table.getByLabel("Search table").inputValue(),"south");
    await button(reader.locator('[data-presentation="present_chart"]'),"Next data point").click();
    await chart.locator(".ki-data-nav strong").filter({hasText:"Jul"}).waitFor();
    if (process.env.CARD_SHOTS) await reader.screenshot({path:path.join(process.env.CARD_SHOTS,"wide.png")});
    await button(reader,"Close").click();
    await page.bringToFront();
    assert.equal(await editor.innerText(),"Keep this draft.\n\nSaturday at noon.\nClub calendar · https://example.org/calendar");
    await editor.fill("");
    await doc.getByText("Edited invitation · Saturday",{exact:true}).waitFor();
    for(const width of [320,700]){
      await page.setViewportSize({width,height:850});
      await page.evaluate(() => {
        document.documentElement.style.setProperty("--wb-zoom",1.5);
        document.documentElement.style.zoom=1.5;
      });
      if (width === 320) await shot("compact");
      const wide=await page.locator(".ki-chat-card").evaluateAll(cards=>cards.filter(c=>c.scrollWidth>c.clientWidth+1).map(c=>c.dataset.presentation));
      assert.deepEqual(wide,[]);
    }
    await page.reload();
    await doc.getByText("Edited invitation · Saturday",{exact:true}).waitFor();
    assert.equal(await page.locator(".ki-chat-card").count(),7);
    assert.equal(await ask.locator("form").count(),0);
    assert.equal(rounds,5);
    assert.deepEqual(errors,[]);
    console.log("All seven streamed calls completed, including a user answer, local edit, CSV, chart and playback controls. Reload preserved the results.");
  } catch(error) {
    console.error({rounds,received,errors:errors.slice(0,4),panel:(await page.locator("body").innerText()).slice(-650)});
    await shot("failure");throw error;
  }
}
async function checkReopen(ctx) {
  const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
  const page=await ctx.newPage(),base="chrome-extension://"+new URL(worker.url()).host;
  page.setDefaultTimeout(12000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/pages/sidepanel.html");
  const history = page.getByRole("button",{name:"Chat history",exact:true});
  await history.click();
  await page.locator(".wb-history-open").first().click();
  await page.getByText("Edited invitation · Saturday",{exact:true}).waitFor();
  assert.equal(await page.locator(".ki-chat-card").count(),7);
  assert.equal(await page.locator(".ki-question").count(),0);
  assert.equal(rounds,5,"A saved card should never invoke the model on open");
  const keys = () => worker.evaluate(async()=> (await chrome.storage.local.getKeys()).filter(k=>k.startsWith("ki_writing:")));
  assert.equal((await keys()).length,1);
  await page.getByRole("button",{name:"New task",exact:true}).click();
  const confirm=page.getByRole("button",{name:"Start new task",exact:true});
  await page.locator(".wb-welcome-prompt").first().or(confirm).first().waitFor();
  if (await confirm.isVisible()) await confirm.click();
  await page.locator(".wb-welcome-prompt").first().waitFor();
  await history.click();
  await page.locator(".wb-history-row").first().hover();
  await page.locator(".wb-history-action.is-danger").first().click();
  await page.getByText(/1 saved document including versions/).waitFor();
  await page.getByRole("button",{name:"Delete chat and documents"}).click();
  assert.equal((await keys()).length,1,"Keep user edits through the Undo window");
  await page.getByRole("button",{name:"Delete now"}).click();
  await page.locator(".wb-history-empty").waitFor();
  assert.deepEqual(await keys(),[]);
  assert.deepEqual(errors,[]);
  console.log("Full browser restart retained all seven cards. Confirmed deletion cleared the local revision.");
}
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const temp=fs.realpathSync(os.tmpdir());
  const profile=fs.mkdtempSync(path.join(temp,"cert-x-present-"));
  try {
    for(const run of [check,checkReopen]) {
      const ctx=await chromium.launchPersistentContext(profile,{headless:true,executablePath:require("../../chromium-path.cjs"),viewport:{width:410,height:844},
        args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
      try {await run(ctx);} finally{await ctx.close();}
    }
  } finally {
    assert.equal(path.dirname(profile),temp);
    assert.equal(fs.realpathSync(profile),profile);
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5});
  }
})().catch(error=>{console.error(error.stack?.slice(0,600));process.exitCode=1;}).finally(()=>server.close());
