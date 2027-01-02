// A response nobody can click Continue on. The provider streams a response that repeats
// itself, one the output limit cuts, one that repeats itself again after the follow-up, and one
// whose stream breaks after its text began. The worker stops a repetition while it streams,
// follows up once per message with the prompt that breaks it, continues a cut or interrupted
// answer once, and ends the run the second time.
const assert=require("node:assert/strict"),http=require("node:http"),path=require("node:path");
const {chromium}=require("../../playwright-module.cjs");
const root=require("./extension-root.cjs");
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const hunt="Go.\n\nCall.\n\nGo.\n\nExecute.\n\nNow.\n\n";
const afterRepetition="Your last response repeated the same few words until it was stopped.";
const continuePrompt="Continue the interrupted reply from where it stopped.";
const requests=[];let mode=null;
const server=http.createServer(async(req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Headers","*");
  if(req.method==="OPTIONS")return res.end();
  if(req.url==="/page"){res.setHeader("Content-Type","text/html");return res.end("<!doctype html><title>Notes</title><h1>Reading notes</h1>");}
  if(req.url.endsWith("/models"))return res.end(JSON.stringify({data:[{id:"fixture/chat",name:"Fixture"}]}));
  if(!req.url.endsWith("/chat/completions"))return res.writeHead(404).end();
  const bytes=[];for await(const chunk of req)bytes.push(chunk);
  const {messages,model}=JSON.parse(Buffer.concat(bytes));
  const text=message=>typeof message?.content==="string"?message.content:(message?.content||[]).map(part=>part?.text||"").join("");
  // The panel sends its environment block as the last user message, so a scenario is named by
  // the newest marker anywhere in the user text; what follows it is this scenario's own.
  const all=messages.filter(message=>message.role==="user").map(text).join("\n");
  let at=-1;
  for(const [marker,next] of [["LOOP1","loop"],["CUT2","cut"],["LOOP3","loop-again"],["DROP4","drop"]]){const found=all.lastIndexOf(marker);if(found>at){at=found;mode=next;}}
  const last=all.slice(at);
  const record={mode,last,answered:false,cut:false};requests.push(record);
  const frame=(delta,finish_reason=null)=>"data: "+JSON.stringify({id:"fixture",model,object:"chat.completion.chunk",choices:[{index:0,delta,finish_reason}]})+"\n\n";
  const stream=async(pieces,finish)=>{
    res.writeHead(200,{"Content-Type":"text/event-stream"});
    res.write(frame({role:"assistant"}));
    for(const piece of pieces){if(res.destroyed){record.cut=true;return;}res.write(frame({content:piece}));await sleep(12);}
    if(res.destroyed){record.cut=true;return;}
    res.write(frame({},finish));res.end("data: [DONE]\n\n");
  };
  const reply=async content=>{record.answered=true;await stream([content],"stop");};
  if(mode==="loop"&&!last.includes(afterRepetition))return stream(["I will start now.\n\n",...Array.from({length:90},()=>hunt)],"stop");
  if(mode==="loop-again")return stream([hunt,hunt,...Array.from({length:90},()=>hunt)],"stop");
  if(mode==="cut"&&last.includes(continuePrompt))return reply("Finished the answer: the note is filed under Reading.");
  if(mode==="cut")return stream(["Part one of the answer, and then the text goes on ","past the point where the provider stops it."],"length");
  // The wire goes after the first words: no finish frame, the socket closed.
  if(mode==="drop"&&last.includes(continuePrompt))return reply("Finished after the drop: the note is filed.");
  if(mode==="drop"){res.writeHead(200,{"Content-Type":"text/event-stream"});res.write(frame({role:"assistant"}));res.write(frame({content:"Part one of the answer, and then the wire "}));await sleep(12);record.dropped=true;res.socket.destroy();return;}
  if(last.includes(afterRepetition))return reply("Moved on to the next step: one request, then the answer.");
  return reply("Nothing to do.");
});
async function check(ctx){
  const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
  const base="chrome-extension://"+new URL(sw.url()).host,host="http://127.0.0.1:"+server.address().port;
  const p=await ctx.newPage();
  p.setDefaultTimeout(30000);
  await p.goto(base+"/pages/options.html");
  await sw.evaluate(host=>chrome.storage.local.set({
    sidepanel_language:"en",sidepanel_approval_mode:"full_access",
    sidepanel_connections:[{id:"fixture",label:"Sample",host,apiKey:"",presetId:"local"}]
  }),host+"/v1");
  const opened=ctx.waitForEvent("page");
  await sw.evaluate(url=>chrome.windows.create({url,focused:true}),host+"/page");
  const article=await opened;
  await article.waitForURL(host+"/page");
  const tabId=await sw.evaluate(async url=>(await chrome.tabs.query({})).find(tab=>tab.url===url).id,article.url());
  await p.goto(base+"/pages/sidepanel.html?tabId="+tabId);
  await p.getByText("Fixture",{exact:true}).first().waitFor();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  const send=async prompt=>{
    const before=requests.length;
    await p.locator(".wb-editor").first().fill(prompt);
    await p.locator(".wb-send:enabled").click();
    // The picker unlocks when the run ends; a follow-up keeps the same run, so this waits for the last reply.
    await p.locator(".ki-profile-control > button:enabled").waitFor({timeout:60000});
    return requests.slice(before);
  };
  const body=async()=>(await p.locator("body").innerText());
  // 1. A repetition is stopped while it streams, and followed up once with the prompt that breaks it.
  let seen=await send("LOOP1: look around.");
  assert.equal(seen.length,2,"the looping response, then one follow-up");
  assert.deepEqual([seen[0].mode,seen[0].cut,seen[0].answered],[ "loop",true,false],"the stream was cut before its end");
  assert.ok(seen[1].last.includes(afterRepetition),seen[1].last.slice(0,200));
  assert.ok(seen[1].answered);
  let text=await body();
  for(const expected of ["I will start now.","The response was repeating itself, so it was stopped.","Continue without repeating","Moved on to the next step: one request, then the answer."])assert.ok(text.includes(expected),expected);
  // 2. An answer the output limit cuts is continued once.
  seen=await send("CUT2: write it up.");
  assert.equal(seen.length,2,"the cut response, then one continuation");
  assert.deepEqual([seen[0].mode,seen[0].cut],[ "cut",false]);
  assert.ok(seen[1].last.includes(continuePrompt),seen[1].last.slice(0,200));
  text=await body();
  for(const expected of ["The response hit the output length limit and was cut off","Finished the answer: the note is filed under Reading."])assert.ok(text.includes(expected),expected);
  // 3. A repetition in the follow-up is stopped again, and the run then ends with what there is.
  seen=await send("LOOP3: once more.");
  assert.equal(seen.length,2,"the looping response and its follow-up, and nothing after it");
  assert.deepEqual(seen.map(request=>[request.cut,request.answered]),[[true,false],[true,false]]);
  text=await body();
  assert.equal(text.split("The response was repeating itself, so it was stopped.").length-1,3,"stopped each time it repeated");
  // 4. A stream that breaks after its text began is continued once, like a cut answer.
  seen=await send("DROP4: pick up where it broke.");
  assert.equal(seen.length,2,"the broken stream, then one continuation");
  assert.deepEqual([seen[0].dropped,seen[0].answered],[true,false]);
  assert.ok(seen[1].last.includes(continuePrompt),seen[1].last.slice(0,200));
  text=await body();
  for(const expected of ["Part one of the answer","Reply interrupted","Finished after the drop: the note is filed."])assert.ok(text.includes(expected),expected);
  console.log("A repetition is stopped and followed up once; a cut answer is continued once; a second repetition ends the run; a broken stream is continued once.");
}
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const ctx=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),
    viewport:{width:420,height:840},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try{await check(ctx);}finally{await ctx.close();}
})().catch(error=>{console.error(error.stack?.slice(0,900));process.exitCode=1;}).finally(()=>{server.closeAllConnections();server.close();});
