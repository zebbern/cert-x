// Exercise the Messages-style provider with a local, scripted reading club chat.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA, "npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root = path.resolve(__dirname,"../../.."), errors = [];
const model = "claude-reading-example";
const questions = ["Which genre should we use?", "Any optional subtitle?", "Choose an option", "Add a dedication?"];
const results = ["Mystery", "skipped", "Tulip"];
let round = 0;

function messages(body,res) {
  const offer = body.tools.find(t=>t.name==="ask_user");
  assert.ok(offer, "Missing question in Messages tools");
  assert.equal(offer.input_schema.properties.question.type,"string");
  const idx = round++;
  const q = Math.floor(idx/2);
  if (idx%2) {
    const answer = body.messages.flatMap(m=>Array.isArray(m.content)?m.content:[])
      .find(p=>p.type==="tool_result" && p.tool_use_id==="question_"+q);
    assert.ok(answer,"No result received for question "+q);
    assert.ok(JSON.stringify(answer.content).includes(results[q]), "Wrong answer");
  }
  const text="Response saved "+q;
  const input = q === 2 ? {options:["Iris","Tulip"]} : {question:questions[q]};
  const block=idx%2?{type:"text",text}:{type:"tool_use",id:"question_"+q,name:"ask_user",input};
  const start={type:"message",id:"sample_"+idx,role:"assistant",model,content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:40,output_tokens:1}};
  const end={stop_reason:idx%2?"end_turn":"tool_use",stop_sequence:null};
  if (!body.stream) {
    res.setHeader("Content-Type","application/json");
    return res.end(JSON.stringify({...start,...end,content:[block]}));
  }
  res.writeHead(200,{"Content-Type":"text/event-stream"});
  const event = (type,fields) => res.write("event: "+type+"\ndata: "+JSON.stringify({type,...fields})+"\n\n");
  event("message_start",{message:start});
  event("content_block_start",{index:0,content_block:idx%2?{type:"text",text:""}:{...block,input:{}}});
  event("content_block_delta",{index:0,delta:idx%2?{type:"text_delta",text}:{type:"input_json_delta",partial_json:JSON.stringify(block.input)}});
  event("content_block_stop",{index:0});
  event("message_delta",{delta:end,usage:{output_tokens:20}});
  event("message_stop",{});
  res.end();
}
const server=http.createServer(async(req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Headers","*");
  if(req.method==="OPTIONS")return res.end();
  if(req.url.includes("/models")){
    res.setHeader("Content-Type","application/json");
    return res.end(JSON.stringify({data:[{id:model,display_name:"Reading model",type:"model",created_at:"2020-01-01T00:00:00Z"}],has_more:false}));
  }
  if(!req.url.includes("/messages"))return res.writeHead(404).end();
  const data=[];
  for await(const piece of req)data.push(piece);
  try{messages(JSON.parse(Buffer.concat(data).toString()),res);}
  catch(e){errors.push(e.message);res.writeHead(400).end("Unexpected presentation response");}
});

async function run(ctx) {
  const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
  const page=await ctx.newPage(),base="chrome-extension://"+new URL(worker.url()).host;
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(11000);
  await page.goto(base+"/pages/options.html");
  await worker.evaluate(host=>chrome.storage.local.set({
    sidepanel_language:"en",sidepanel_connections:[{id:"sample",label:"Local reader",presetId:"anthropic-custom",apiKey:"",host}],
  }),"http://127.0.0.1:"+server.address().port);
  await page.goto(base+"/pages/sidepanel.html");
  const send=async i=>{
    const editor=page.locator(".wb-editor").first();
    await editor.fill("Question "+(i+1)+" for our book club");
    await page.locator(".wb-send:enabled").click();
    const pending=page.locator(".ki-chat-card").filter({hasText:questions[i]});
    await pending.locator("form").waitFor();
    await page.getByText("Waiting for your answer",{exact:true}).waitFor();
    return pending;
  };
  const btn=(target,name)=>target.getByRole("button",{name,exact:true});
  try{
    const first=await send(0);
    await page.reload();
    await first.locator("form").waitFor();
    const field=first.getByLabel("Your answer");
    await field.fill("Mystery");
    await field.press("Enter");
    await page.getByText("Response saved 0",{exact:true}).waitFor();
    assert.match(await first.innerText(),/Your answer · Mystery/);
    const second=await send(1);
    await btn(second,"Skip").click();
    await page.getByText("Response saved 1",{exact:true}).waitFor();
    assert.match(await second.innerText(),/Skipped/);
    const choice=await send(2);
    const group=choice.getByRole("group",{name:"Choose an option"});
    await group.getByRole("radio",{name:"Tulip"}).check();
    await btn(choice,"Send answer").click();
    await page.getByText("Response saved 2",{exact:true}).waitFor();
    assert.match(await choice.innerText(),/Your answer · Tulip/);
    await send(3);
    await page.locator(".wb-stop-button").click();
    await page.locator(".ki-profile-control select:enabled").waitFor();
    await page.locator(".ki-question").waitFor({state:"detached"});
    assert.equal(round,7);
    assert.deepEqual(errors,[]);
    console.log("Messages calls, pending reload, free text, choices without a question, skip and cancellation passed.");
  }catch(e){
    console.log(round,errors.slice(0,4),(await page.locator("body").innerText()).slice(-550));
    throw e;
  }
}
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const ctx=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),
    viewport:{width:320,height:760},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try {await run(ctx);} finally{await ctx.close();}
})().catch(err=>{console.error(err.stack?.slice(0,550));process.exitCode=1;}).finally(()=>server.close());
