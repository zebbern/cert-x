// The real chat displays the earlier writing cards. Download is intercepted in
// memory. The fixture never opens a source website or uses a real provider.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const { chromium } = require("../../playwright-module.cjs");
const root = path.resolve(__dirname, "../../.."), errors = [];
const samples = {
  create_document: { title:"Club invitation", text:"Original venue only" },
  present_table: { title:"Editions", columns:["Edition","Price"], rows:[["North edition",17],["South edition",25],["Other edition",19]] },
  present_chart: { title:"Readers by month", type:"bar", labels:["March","April"], series:[{name:"Visitors",values:[21,47]}] },
  compare_passages: { title:"Compare minutes", passages:[
    {title:"Morning minutes",url:"https://example.invalid/morning",quote:"Tea at nine."},
    {title:"Afternoon minutes",url:"https://example.invalid/afternoon",quote:"Tea at four."},
  ] },
  reading_outline: { title:"Reading plan", sections:[
    {title:"Introduction",summary:"A short warmup",quote:"Bring a notebook.",url:"https://example.invalid/intro"},
    {title:"Final meeting",summary:"Present a short poem",quote:"Poems welcome."},
  ] },
  read_aloud: { title:"Private rehearsal", text:"This optional recording must stay out" },
};
const chosen=Object.values(samples).slice(0,5).map(item=>item.title);
samples.prepare_packet={ title:"Weekend packet",items:[...chosen,"Absent booklet"] };
const otherOutline={title:"Reading plan",sections:[{title:"Private note",summary:"Older private reading notes"}]};
const equivalents = {
  present_chart:{title:"Loans",type:"line",labels:["May","June"],series:[{name:"Books",values:[2,5]}]},
  present_table:{title:"Loans",columns:["Category","Books"],rows:[["May",2],["June",5]]},
  prepare_packet:{title:"Loan summary",items:["Loans","Loans"]},
};
const schedule=[["create_document","present_table"],["present_chart","compare_passages"],["reading_outline","read_aloud","reading_outline"],[],["prepare_packet"],[],
  ["present_chart","present_table","prepare_packet"],[],["present_table","present_chart"],[]];
let turn=0;
const server=http.createServer(async(req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Headers","*");
  if(req.method==="OPTIONS")return res.end();
  if(req.url.endsWith("/models"))return res.end(JSON.stringify({data:[{id:"local/book",name:"Book"}]}));
  if(!req.url.endsWith("/chat/completions"))return res.writeHead(404).end();
  const chunks=[];for await(const c of req) chunks.push(c);
  const {model,tools}=JSON.parse(Buffer.concat(chunks).toString());
  try {
    for(const name of [...Object.keys(samples),"propose_revision"]){
      const offered=tools.find(t=>t.function.name===name)?.function;
      assert.ok(offered,"Missing "+name);
      for(const key of Object.keys(samples[name]||{documentId:"",baseRevision:0,before:"",after:""}))assert.ok(offered.parameters.properties[key],name+"."+key);
    }
    const n=turn++, sequence=schedule[n];
    assert.ok(sequence,"Unexpected interaction");
    const frame=(delta,finish_reason)=>"data: "+JSON.stringify({model,id:"paper"+n,object:"chat.completion.chunk",choices:[{index:0,delta,finish_reason}]})+"\n\n";
    const args=(name,index)=>n>=6?equivalents[name]:index===2?otherOutline:samples[name];
    const delta=sequence.length?{tool_calls:sequence.map((name,index)=>({index,id:"club_"+n+"_"+name+index,type:"function",function:{name,arguments:JSON.stringify(args(name,index))}}))}
      :{content:({3:"Materials ready",5:"Packet ready",7:"Loan summary ready",9:"Both views ready"})[n]};
    res.writeHead(200,{"Content-Type":"text/event-stream"});
    res.end(frame({role:"assistant"},null)+frame(delta,null)+frame({},sequence.length?"tool_calls":"stop")+"data: [DONE]\n\n");
  }catch(e){errors.push(e.message);res.writeHead(400).end("Unexpected interaction");}
});
async function check(ctx){
  const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
  const page=await ctx.newPage(),base="chrome-extension://"+new URL(worker.url()).host;
  page.setDefaultTimeout(13000); page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/pages/options.html");
  await worker.evaluate(host=>chrome.storage.local.set({sidepanel_language:"en",sidepanel_connections:[{id:"local",label:"Local",presetId:"local",host,apiKey:""}]}),"http://127.0.0.1:"+server.address().port);
  await page.addInitScript(()=>{
    window.packets=[];
    const click=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if(this.download?.endsWith(".csv")){
        fetch(this.href).then(r=>r.text()).then(text=>window.loanCsv=text);return;
      }
      if(this.download?.endsWith(".html")){
        fetch(this.href).then(r=>r.text()).then(text=>window.packets.push(text));return;
      }
      return click.call(this);
    };
  });
  await page.goto(base+"/pages/sidepanel.html");
  const card=name=>page.locator('[data-presentation="'+name+'"]');
  const button=(container,name)=>container.getByRole("button",{name,exact:true});
  async function send(text,done){
    await page.locator(".wb-editor").first().fill(text);
    await page.locator(".wb-send:enabled").click();
    await page.getByText(done,{exact:true}).waitFor({timeout:22000});
    await page.locator(".ki-profile-control > button:enabled").waitFor();
  }
  await send("Show the reading club materials","Materials ready");
  const doc=card("create_document");
  await button(doc,"Edit").click();
  const modal=page.locator("dialog.ki-writing-editor");
  const edited="New venue <b>Willow</b> · 诗歌";
  await modal.getByRole("textbox",{name:"Document text",exact:true}).fill(edited);
  await button(modal,"Save").click();await modal.waitFor({state:"hidden"});
  // The closing editor keeps its hidden textarea for a moment; only the visible document counts.
  await doc.getByText(edited,{exact:true}).filter({visible:true}).waitFor();
  const table=card("present_table"),search=table.getByLabel("Search table");
  await search.fill("North");
  await table.locator(".ki-card-fold").click();
  await send("Prepare my weekend packet","Packet ready");
  const packet=card("prepare_packet");
  const option=name=>packet.getByRole("checkbox",{name,exact:true});
  for(const title of chosen.slice(0,-1))assert.ok(await option(title).isChecked());
  const first=option("Reading plan · 1/2"),second=option("Reading plan · 2/2");
  assert.ok(!await first.isChecked() && !await second.isChecked(),"A shared title cannot identify a single card");
  assert.deepEqual(await packet.locator(".ki-packet-excerpt").allTextContents(),["A short warmup","Older private reading notes"]);
  await first.check();
  const transcript = option("Include earlier chat text");
  assert.ok(!await transcript.isChecked(),"The transcript is opt-in");
  assert.ok(await option("Absent booklet").isDisabled());
  assert.ok(await packet.getByText("Missing from this chat",{exact:true}).isVisible());
  assert.equal(await option("Private rehearsal").isChecked(),false);
  const rows=packet.getByLabel("Rows for Editions");
  assert.equal(await rows.inputValue(),"view");
  assert.match(await rows.locator("option:checked").innerText(),/1/);
  const download=packet.getByRole("button",{name:/Download packet.*5/});
  assert.equal(await page.evaluate(()=>window.packets.length),0);
  // A later filter must invalidate the original selection before a download.
  await first.uncheck();
  await second.check();
  await rows.selectOption("all");
  await packet.locator(".ki-card-fold").click();
  await packet.locator(".ki-card-fold").click();
  assert.ok(!await first.isChecked() && await second.isChecked(),"Folding must preserve each choice");
  assert.equal(await rows.inputValue(),"all");
  await rows.selectOption("view");
  await table.locator(".ki-card-fold").click();await search.fill("South");
  await download.click();await packet.getByText(/A table changed/).waitFor();
  assert.equal(await page.evaluate(()=>window.packets.length),0);
  await button(packet,"Refresh preview").click();
  await second.waitFor();
  assert.ok(!await first.isChecked() && await second.isChecked(), "Refresh keeps each card’s selection independently");
  await second.uncheck();
  await first.check();await download.waitFor();
  await download.click();await page.waitForFunction(()=>window.packets.length===1);
  const result=await page.evaluate(()=>{
    const html=window.packets[0], tree=new DOMParser().parseFromString(html,"text/html");
    return {html,text:tree.body.textContent,title:tree.title,remote:tree.querySelectorAll("script,iframe,img,link[rel=stylesheet]").length};
  });
  assert.equal(result.title,samples.prepare_packet.title);
  for(const title of chosen)assert.ok(result.text.includes(title),title);
  for(const phrase of [edited,"South edition","March","April","Visitors","21","47","Tea at nine.","Tea at four.","A short warmup","Present a short poem"])assert.ok(result.text.includes(phrase),phrase);
  assert.doesNotMatch(result.html,/North edition|Other edition|Private rehearsal|optional recording|Absent booklet|Original venue only|<b>Willow<\/b>/);
  assert.equal(result.remote,0);
  assert.doesNotMatch(result.html,/Show the reading club materials|Materials ready|Older private reading notes/);
  await transcript.check();
  await packet.locator(".ki-packet-messages summary").click();
  await packet.getByText("Materials ready",{exact:false}).waitFor();
  await packet.locator(".ki-card-fold").click();
  await packet.locator(".ki-card-fold").click();
  assert.ok(await transcript.isChecked());
  await packet.getByRole("button",{name:/Download packet.*6/}).click();
  await page.waitForFunction(()=>window.packets.length===2);
  const withText=await page.evaluate(()=>window.packets[1]);
  assert.match(withText,/Show the reading club materials/);
  assert.match(withText,/Materials ready/);
  assert.match(withText,/Prepare my weekend packet/);
  assert.doesNotMatch(withText,/Packet ready|Older private reading notes|optional recording|Original venue only|North edition/);
  await transcript.uncheck();
  await search.fill("");
  const chosenRow=table.getByRole("checkbox",{name:"Select row 3"});
  await chosenRow.check();
  await button(packet,"Refresh preview").click();
  await rows.selectOption("selected");
  assert.equal(await rows.locator("option:checked").innerText(),"Selected rows · 1");
  await chosenRow.uncheck();
  await download.click();await packet.getByText(/A table changed/).waitFor();
  await button(packet,"Refresh preview").click();
  await download.click();await packet.getByText(/Select rows or choose another/).waitFor();
  assert.equal(await page.evaluate(()=>window.packets.length),2);
  await chosenRow.check();
  await button(packet,"Refresh preview").click();
  await download.click();await page.waitForFunction(()=>window.packets.length===3);
  const selectedOnly=await page.evaluate(()=>window.packets[2]);
  assert.match(selectedOnly,/Other edition/);
  assert.doesNotMatch(selectedOnly,/North edition|South edition/);
  // Leave the panel completely. Reopening the chat must use the saved
  // revision and restored table view, without another provider request.
  await page.goto("about:blank");
  await page.goto(base+"/pages/sidepanel.html");
  await doc.getByText(edited,{exact:true}).waitFor();
  await table.getByRole("button",{name:/Download selected CSV · 1/}).waitFor();
  await button(packet,"Refresh preview").click();
  await first.check();
  assert.equal(await rows.inputValue(),"selected");
  await download.click();
  await page.waitForFunction(()=>window.packets.length===1);
  const reopened=await page.evaluate(()=>new DOMParser().parseFromString(window.packets[0],"text/html").body.textContent);
  for (const phrase of [edited,"Other edition","Visitors","Tea at nine.","A short warmup"]) assert.ok(reopened.includes(phrase),phrase);
  assert.doesNotMatch(reopened,/North edition|South edition|Older private reading notes|Original venue only/);
  // Filtering the only checked row out of sight must not silently substitute
  // the matching but unchecked North edition after refreshing the preview.
  await search.fill("North");
  await button(packet,"Refresh preview").click();
  assert.equal(await rows.locator("option:checked").innerText(),"Selected rows · 0");
  await download.click();
  await packet.getByText(/Select rows or choose another/).waitFor();
  assert.equal(await page.evaluate(()=>window.packets.length),1);
  await rows.selectOption("view");
  await download.click();
  await page.waitForFunction(()=>window.packets.length===2);
  const matchingOnly=await page.evaluate(()=>window.packets[1]);
  assert.match(matchingOnly,/North edition/);
  assert.doesNotMatch(matchingOnly,/Other edition|South edition/);
  // A new selection can change the intended subset while leaving the sort,
  // filter and total matching-row count exactly the same as before.
  await search.fill("");
  await button(table,"Clear selection").click();
  await button(packet,"Refresh preview").click();
  await rows.waitFor();
  await chosenRow.check();
  await download.click();
  await packet.getByText(/A table changed/).waitFor();
  assert.equal(await page.evaluate(()=>window.packets.length),2);
  // The two views have the same title and data. Their controls, CSV, packet
  // selections and history still belong to separate call IDs.
  await send("Plot the monthly loans and prepare my packet","Loan summary ready");
  const grid=card("present_table").nth(1), plot=card("present_chart").nth(1), summary=card("prepare_packet").nth(1);
  await grid.getByText(/Same data as chart/).waitFor();
  assert.equal(await grid.locator("tbody").count(),0);
  assert.notEqual(await grid.getAttribute("data-reading-id"),await plot.getAttribute("data-reading-id"));
  await grid.locator(".ki-card-fold").click();
  await grid.getByLabel("Search table").fill("May");
  await button(grid,"Download CSV").click();
  await page.waitForFunction(()=>!!window.loanCsv);
  assert.equal((await page.evaluate(()=>window.loanCsv)).trim(),'"Category","Books"\r\n"May",2');
  await plot.locator("summary").click();
  // The table mounts from the native toggle event, which the browser queues; wait for the rows rather than count at once.
  await plot.locator("tbody tr").nth(1).waitFor(); assert.equal(await plot.locator("tbody tr").count(),2);
  await button(summary,"Refresh preview").click();
  await summary.getByRole("button",{name:/Download packet.*2/}).click();
  await page.waitForFunction(()=>window.packets.length===3);
  assert.deepEqual(await page.evaluate(()=>Array.from(new DOMParser().parseFromString(window.packets[2],"text/html")
    .querySelectorAll("table"),t=>Array.from(t.querySelectorAll("tbody tr"),r=>r.cells[0].textContent))),
    [["May","June"],["May"]]);
  await send("Show both a chart and a separate table for loans","Both views ready");
  await card("present_table").nth(2).getByLabel("Search table").waitFor();
  await page.reload();
  await grid.getByText(/Same data as chart/).waitFor();
  await card("present_table").nth(2).getByLabel("Search table").waitFor();
  assert.equal(turn,schedule.length);assert.deepEqual(errors,[]);
  console.log("Packet selections, duplicate titles, folded equivalent data, independent CSV, explicit views and replay passed.");
}
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const context=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),
    viewport:{width:390,height:812},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try {await check(context);} finally {await context.close();}
})().catch(e=>{console.error({errors,turn},e.stack.slice(0,900));process.exitCode=1;}).finally(()=>server.close());
