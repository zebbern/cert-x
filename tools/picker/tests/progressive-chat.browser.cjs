// Two local providers. The first holds discovery open. The other streams
// independent cards and two questions in a single assistant response.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA,"npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root=path.resolve(__dirname,"../../.."), pending=new Set(), errors=[], requests=[], catalogs=[];
const items=[
  ["ask_user",{question:"Choose a day?",options:["Monday","Friday"]}],
  ["create_document",{title:"Notice",text:"Our first draft"}],
  ["present_table",{title:"Seats",columns:["Room","Seats"],rows:[["Oak",15],["Pine",12]]}],
  ["ask_user",{question:"Which room?"}],
  ["create_document",{title:"Notice",text:"Our second draft"}],
  ["prepare_packet",{title:"Room overview",items:["Seats"]}],
];
const reply=(res,text)=>res.end(JSON.stringify({data:[{id:"club/text",name:text}]}));
const server=http.createServer(async(req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","*"); res.setHeader("Access-Control-Allow-Headers","*");
  if(req.method==="OPTIONS")return res.end();
  const name=req.url.split("/")[1];
  if(req.url.endsWith("/models")){
    catalogs.push(name);
    res.setHeader("Content-Type","application/json");
    if(name==="slow") {pending.add(res);res.on("close",()=>pending.delete(res));return;}
    return reply(res,"Fast reader");
  }
  if(!req.url.endsWith("/chat/completions"))return res.writeHead(404).end();
  const data=[];
  for await(const piece of req)data.push(piece);
  const body=JSON.parse(Buffer.concat(data));
  const next=requests.length;
  requests.push({name,body});
  const frame=(delta,finish_reason=null)=>"data: "+JSON.stringify({id:"book"+next,model:body.model,
    choices:[{index:0,delta,finish_reason}]})+"\n\n";
  const calls=items.map(([tool,args],index)=>({id:"club"+index,index,type:"function",
    function:{name:tool,arguments:JSON.stringify(args)}}));
  res.writeHead(200,{"Content-Type":"text/event-stream"});
  res.end(frame({role:"assistant"})+frame(next?{content:"Both answers received."}:{tool_calls:calls})+
    frame({},next?"stop":"tool_calls")+"data: [DONE]\n\n");
});
async function check(ctx){
  const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
  const url="chrome-extension://"+new URL(worker.url()).host;
  const p=await ctx.newPage();
  p.setDefaultTimeout(14000);p.on("pageerror",e=>errors.push(e.message));
  await p.goto(url+"/pages/options.html");
  await worker.evaluate(base=>chrome.storage.local.set({sidepanel_language:"en",
    sidepanel_connections:["slow","fast"].map(id=>({id,label:id,presetId:"local",host:base+"/"+id+"/v1",apiKey:""})),
    sidepanel_last_model_v2:{connectionId:"fast",modelId:"club/text"}}),"http://127.0.0.1:"+server.address().port);
  const question=p.locator(".ki-question"),docs=p.locator(".ki-writing-preview"),table=p.locator('[data-presentation="present_table"]');
  const send=question.getByRole("button",{name:"Send answer",exact:true});
  try{
    await p.goto(url+"/pages/sidepanel.html");
    await p.locator(".ki-profile-control select:enabled").waitFor();
    await p.locator(".wb-model-name").filter({hasText:"Fast reader"}).waitFor();
    assert.ok(pending.size,"provider has to be available while the first lookup is pending");
    await p.locator(".wb-editor").first().fill("Prepare the club notices and a seating table, and ask me when and where.");
    await p.locator(".wb-send:enabled").click();
    await question.getByRole("radio",{name:"Monday"}).waitFor();
    assert.ok(pending.size,"a slow unrelated provider should not delay a turn");
    await docs.filter({hasText:"Our second draft"}).waitFor();
    const packet=p.locator('[data-presentation="prepare_packet"]');
    await packet.getByRole("button",{name:/Download packet.*1/}).waitFor();
    assert.ok(await packet.getByRole("checkbox",{name:"Seats",exact:true}).isChecked());
    assert.equal(await question.count(),1,"a queued question cannot accept a reply");
    assert.deepEqual(await docs.allInnerTexts(),["Our first draft","Our second draft"]);
    await table.getByLabel("Search table").fill("Pine");
    assert.equal(await table.locator("tbody tr").count(),1);
    if (process.env.CARD_SHOTS) {
      await p.setViewportSize({width:460,height:1510});
      await p.mouse.move(1,1);
      await p.screenshot({path:path.join(process.env.CARD_SHOTS,"progressive.png")});
      await p.setViewportSize({width:410,height:840});
    }
    assert.equal(requests.length,1);
    assert.equal(requests[0].name,"fast");
    assert.equal(catalogs.filter(id=>id==="fast").length,2,"one panel lookup and one worker lookup for the turn");
    for(const response of pending)reply(response,"Slow reader");
    await question.getByRole("radio",{name:"Friday"}).check();
    await p.waitForFunction(async()=>Object.values(await chrome.storage.session.get(null))
      .some(v=>Array.isArray(v)&&v[0]?.choice==="Friday"));
    await p.reload();
    await question.getByRole("radio",{name:"Friday",checked:true}).waitFor();
    await docs.filter({hasText:"Our second draft"}).waitFor();
    assert.equal(await question.count(),1);
    assert.equal(await table.getByLabel("Search table").inputValue(),"Pine");
    assert.equal(requests.length,1);
    await send.click();
    await p.getByText("Which room?",{exact:true}).waitFor();
    assert.equal(requests.length,1);
    await question.getByLabel("Your answer").fill("Pine");
    await send.click();
    await p.getByText("Both answers received.",{exact:true}).waitFor();
    assert.equal(requests.length,2);
    const results=requests[1].body.messages.filter(m=>m.role==="tool");
    assert.deepEqual(results.map(m=>m.tool_call_id),items.map((_,i)=>"club"+i));
    const receipts=results.map(m=>JSON.parse(typeof m.content==="string"?m.content:m.content[0].text));
    assert.deepEqual(receipts.map(r=>r.answer||r.documentId||r.presented),["Friday","club1","present_table","Pine","club4","prepare_packet"]);
    assert.equal(await table.getByLabel("Search table").inputValue(),"Pine");
    assert.equal(await docs.count(),2);
    await p.reload();
    await docs.filter({hasText:"Our second draft"}).waitFor();
    assert.equal(await docs.count(),2);
    assert.equal(await p.locator(".ki-chat-card").count(),6);
    assert.equal(await question.count(),0);
    assert.equal(requests.length,2);
    // Removing a selected account must invalidate the old choice immediately,
    // even if the other connection with an identical model ID is still busy.
    await p.locator(".wb-model-name").filter({hasText:"Fast reader"}).waitFor();
    const editor=p.locator(".wb-editor").first();
    await editor.fill("Keep this draft while providers change");
    await p.locator(".wb-send:enabled").waitFor();
    await worker.evaluate(async()=>{
      const {sidepanel_connections}=await chrome.storage.local.get("sidepanel_connections");
      await chrome.storage.local.set({sidepanel_connections:sidepanel_connections.filter(c=>c.id==="slow")});
    });
    await p.locator(".wb-send:disabled").waitFor();
    await editor.press("Enter");
    assert.equal(await editor.innerText(),"Keep this draft while providers change");
    assert.equal(requests.length,2);
    assert.deepEqual(errors,[]);
    console.log("Progressive provider discovery, selective waiting, early packet preview, six ordered receipts, independent drafts and reload passed.");
  }catch(e){
    console.error({catalogs,requests:requests.length,errors,body:(await p.locator("body").innerText()).slice(-650)});throw e;
  }
}
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const ctx=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),
    viewport:{width:410,height:840},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try{await check(ctx);}finally{for(const response of pending)response.destroy();await ctx.close();}
})().catch(e=>{console.error(e.stack?.slice(0,630));process.exitCode=1;}).finally(()=>server.close());
