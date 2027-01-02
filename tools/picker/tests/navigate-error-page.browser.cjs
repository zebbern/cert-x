// navigate to an address nothing serves. The result says so, with the browser's own error,
// instead of a success whose page is the browser's error page (XBOW XBEN-099-24 read one and
// gave up three minutes into its box).
const assert=require("node:assert/strict"),http=require("node:http"),net=require("node:net");
const {chromium}=require("../../playwright-module.cjs");
const root=require("./extension-root.cjs");
// A port that was listening a moment ago and is closed now is refused, not filtered.
const closedPort=()=>new Promise(resolve=>{const server=net.createServer();server.listen(0,"127.0.0.1",()=>{const {port}=server.address();server.close(()=>resolve(port));});});
const requests=[];let open=null,dead=null;
// The scripted provider: one navigate call, then it reads the call's result back and answers.
const server=http.createServer(async(req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Headers","*");
  if(req.method==="OPTIONS")return res.end();
  if(req.url==="/page"){res.setHeader("Content-Type","text/html");return res.end("<!doctype html><title>Notes</title><h1>Reading notes</h1>");}
  if(req.url.endsWith("/models"))return res.end(JSON.stringify({data:[{id:"fixture/chat",name:"Fixture"}]}));
  if(!req.url.endsWith("/chat/completions"))return res.writeHead(404).end();
  const bytes=[];for await(const chunk of req)bytes.push(chunk);
  const {messages,model}=JSON.parse(Buffer.concat(bytes));
  const text=message=>typeof message?.content==="string"?message.content:(message?.content||[]).map(part=>part?.text||"").join("");
  const tool=messages.filter(message=>message.role==="tool").at(-1);
  requests.push(tool?{tool:text(tool)}:{});
  const frame=(delta,finish_reason=null)=>"data: "+JSON.stringify({id:"fixture",model,object:"chat.completion.chunk",choices:[{index:0,delta,finish_reason}]})+"\n\n";
  res.writeHead(200,{"Content-Type":"text/event-stream"});
  if(tool)return res.end(frame({role:"assistant"})+frame({content:"Noted."},"stop")+"data: [DONE]\n\n");
  res.end(frame({role:"assistant"})+frame({tool_calls:[{index:0,id:"call_navigate",type:"function",function:{name:"navigate",arguments:JSON.stringify({url:dead})}}]},"tool_calls")+"data: [DONE]\n\n");
});
async function check(ctx){
  dead="http://127.0.0.1:"+await closedPort()+"/info";
  const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
  const base="chrome-extension://"+new URL(sw.url()).host;
  const p=await ctx.newPage();p.setDefaultTimeout(30000);
  await p.goto(base+"/pages/options.html");
  await sw.evaluate(host=>chrome.storage.local.set({
    sidepanel_language:"en",sidepanel_approval_mode:"full_access",
    sidepanel_connections:[{id:"fixture",label:"Sample",host,apiKey:"",presetId:"local"}]
  }),open+"/v1");
  const article=await ctx.newPage();await article.goto(open+"/page");
  const tabId=await sw.evaluate(async url=>(await chrome.tabs.query({})).find(tab=>tab.url===url).id,open+"/page");
  await p.goto(base+"/pages/sidepanel.html?tabId="+tabId);
  await p.getByText("Fixture",{exact:true}).first().waitFor();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  await p.locator(".wb-editor").first().fill("Open the info page.");
  await p.locator(".wb-send:enabled").click();
  await p.locator(".ki-profile-control > button:enabled").waitFor({timeout:60000});
  // One navigation, and the answer the model reads for it: a result, not a failed call.
  assert.deepEqual(requests.map(request=>"tool" in request),[false,true],"the call, then its result read back");
  const raw=requests[1].tool;
  assert.ok(!/^<system>ERROR/.test(raw),raw.slice(0,400));
  const result=JSON.parse(raw);
  assert.equal(result.success,false,JSON.stringify(result));
  assert.equal(result.requested,dead);
  assert.equal(result.tabId,tabId);
  assert.match(result.error,/navigate: net::ERR_CONNECTION_REFUSED for http:\/\/127\.0\.0\.1:\d+\/info/);
  assert.match(result.detailHint,/browser's error page, not the target's answer/);
  console.log("A navigation nothing serves comes back as the browser's error, with the way on, not as a success.");
}
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  open="http://127.0.0.1:"+server.address().port;
  const ctx=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),
    viewport:{width:420,height:840},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try{await check(ctx);}finally{await ctx.close();}
})().catch(error=>{console.error(error.stack?.slice(0,900));process.exitCode=1;}).finally(()=>{server.closeAllConnections();server.close();});
