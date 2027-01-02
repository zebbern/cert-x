// Check both human dismissal and responses through the chat's dialog tool.
const assert = require("node:assert/strict"), http = require("node:http"), path = require("node:path");
const {chromium}=require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");
const forms=[
  {type:"alert",text:"The books have arrived.",late:true},
  {type:"alert",text:"The library is open."},
  {type:"confirm",text:"Reserve the reading room?"},
  {type:"prompt",text:"Name your book club."},
];
let step, tabId;
const errors=[];
const server=http.createServer(async(req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Headers","*");
  if(req.method==="OPTIONS")return res.end();
  if(req.url.startsWith("/catalog")||req.url.startsWith("/ticker")){res.setHeader("Content-Type","text/plain");return res.end("shelf "+(new URL(req.url,"http://x").searchParams.get("shelf")||""));}
  if(req.url==="/library"||req.url==="/branch"){
    res.setHeader("Content-Type","text/html");
    return res.end('<!doctype html><title>Public library</title><h1>Reading club</h1><script>window.count=0;'+
      'function join(){count++;setTimeout(()=>{const name=prompt("Display name?");'+
      'const extra=confirm("Add a meeting for "+name+"?");alert("Saved");window.joined={name,extra}},1500)}</script>'+
      '<button id="join" onclick="join()">Join</button>'+
      '<button id="replace" onclick="count++;confirm(\'Keep?\');window.kept=confirm(\'Keep?\')">Keep</button>'+
      '<button id="branch" onclick="count++;window.branch=confirm(\'Reserve a desk?\')">Desk</button>'+
      '<a id="elsewhere" href="/branch?from=library">Other branch</a>'+
      '<form method="post" action="/search"><input name="q"></form>'+
      '<script>fetch("/catalog?shelf=1").then(r=>r.text())</script>'+
      '<button id="names" onclick="count++;window.names=[prompt(\'Nickname?\',\'Cedar\'),prompt(\'Alias?\',\'Birch\')]">Names</button>'+
      forms.map(({type,text,late})=>'<button id="'+(late?"later":type)+'" onclick="count++;'+
        (late?"setTimeout(()=>alert('"+text+"'),1500)":type+"('"+text+"')")+";this.textContent='Closed'\">"+type+'</button>').join(""));
  }
  if(req.url.endsWith("/models"))return res.end(JSON.stringify({data:[{id:"library/chat",name:"Librarian"}]}));
  if(!req.url.endsWith("/chat/completions"))return res.writeHead(404).end();
  const bytes=[];
  for await(const chunk of req)bytes.push(chunk);
  const {messages,model,tools}=JSON.parse(Buffer.concat(bytes));
  const test=step;
  if (!test || !tools.some(t=>t.function.name==="dialog")) return res.writeHead(400).end();
  const result=messages.find(m=>m.role==="tool" && m.tool_call_id===test.id);
  const frame=(delta,finish_reason=null)=>"data: "+JSON.stringify({id:"library",model,
    object:"chat.completion.chunk",choices:[{index:0,delta,finish_reason}]})+"\n\n";
  if(test.sequence){
    if(result){
      const text=typeof result.content==="string"?result.content:result.content.map(p=>p.text).join("");
      test.receipts.push(JSON.parse(text.replace(/^<system>[^<]*<\/system>\s*/,"")));
      if(test.receipts.length===1 && test.held){
        test.held.resolve();
        await test.replaced.promise;
      }
    }
    const next=test.sequence[test.receipts.length];
    const args=typeof next?.[1]==="function"?next[1](test.receipts):next?.[1];
    // A third item is a pause before the call, for work that takes time on its own.
    if(next&&typeof next[2]==="number")await new Promise(resolve=>setTimeout(resolve,next[2]));
    test.id=(test.label||"join")+"_"+test.receipts.length;
    const delta=next?{tool_calls:[{index:0,id:test.id,type:"function",function:{
      name:next[0],arguments:JSON.stringify({tab:tabId,...args})}}]}:{content:test.label||"Joined the reading club."};
    res.writeHead(200,{"Content-Type":"text/event-stream"});
    return res.end(frame({role:"assistant"})+frame(delta)+frame({},next?"tool_calls":"stop")+"data: [DONE]\n\n");
  }
  const environment=messages.filter(m=>m.role==="user" && typeof m.content==="string" &&
    m.content.includes("<browser_environment>")).at(-1)?.content;
  if(!test.requests) test.initialEnvironment=environment;
  if(test.late && test.requests===2 && !test.probe){
    test.reminded=messages.some(m=>m.role==="user"&&JSON.stringify(m.content).includes("Check dialog status before reporting"));
    test.requests++;
    res.writeHead(200,{"Content-Type":"text/event-stream"});
    return res.end(frame({role:"assistant",content:"Waiting for your response."})+frame({},"stop")+"data: [DONE]\n\n");
  }
  if(test.probe) {
    test.probeEnvironment=environment;
    test.requests++;
    res.writeHead(200,{"Content-Type":"text/event-stream"});
    return res.end(frame({role:"assistant",content:"Dialog noted."})+frame({},"stop")+"data: [DONE]\n\n");
  }
  const delta=test.tool?{tool_calls:[{index:0,id:test.id,type:"function",function:{name:test.tool,
    arguments:JSON.stringify({tab:tabId,...test.arguments})}}]}
    :{tool_calls:[{index:0,id:test.id,type:"function",function:{name:"click",
    arguments:JSON.stringify({tab:tabId,selector:test.selector ?? "#"+test.key})}}]};
  if(result) {
    test.receipt.resolve(typeof result.content==="string"?result.content:result.content.map(p=>p.text).join(""));
    await test.closed.promise;
  }
  test.requests++;
  res.writeHead(200,{"Content-Type":"text/event-stream"});
  res.end(frame({role:"assistant"})+frame(result?{content:test.final??"Recorded "+test.key}:delta)+frame({},result?"stop":"tool_calls")+"data: [DONE]\n\n");
});
async function check(ctx){
  const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker");
  const base="chrome-extension://"+new URL(sw.url()).host, host="http://127.0.0.1:"+server.address().port;
  const p=await ctx.newPage();
  p.setDefaultTimeout(18000);
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(base+"/pages/options.html");
  await sw.evaluate(host=>chrome.storage.local.set({
    sidepanel_language:"en",sidepanel_approval_mode:"full_access",
    sidepanel_connections:[{id:"fixture",label:"Sample",host,apiKey:"",presetId:"local"}]
  }),host+"/v1");
  // A real side panel isn't a tab to which Chrome can switch when the
  // dialog takes focus. Keep the test panel in its own window too.
  const opened=ctx.waitForEvent("page");
  await sw.evaluate(url=>chrome.windows.create({url,focused:true}),host+"/library");
  const article=await opened;
  await article.waitForURL(host+"/library");
  tabId=await sw.evaluate(async url=>(await chrome.tabs.query({})).find(t=>t.url===url).id,article.url());
  await p.goto(base+"/pages/sidepanel.html?tabId="+tabId);
  await p.getByText("Librarian",{exact:true}).first().waitFor();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  // A real provider supplied a Playwright-only selector to the CSS field.
  // Chrome must reject it before any page action and return a usable correction.
  const invalid=step={key:"invalid selector",id:"bad_css",requests:0,selector:'button:has-text("Join the reading club")',
    receipt:Promise.withResolvers(),closed:Promise.withResolvers()};
  invalid.closed.resolve();
  await p.locator(".wb-editor").first().fill("Check the library button.");
  await p.locator(".wb-send:enabled").click();
  await p.getByText("Recorded invalid selector",{exact:true}).waitFor();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  assert.equal(await article.evaluate(()=>window.count),0);
  const failure=JSON.parse((await invalid.receipt.promise).replace(/^<system>[^<]*<\/system>\s*/,""));
  assert.match(failure.error,/invalid CSS selector/i);
  assert.match(failure.recovery,/snapshot.*ref|ref.*snapshot/i);
  assert.equal(failure.retryable,false);
  assert.doesNotMatch(failure.error,/Uncaught/);
  // A real provider asked cdp for a body by an id the tab never saw.
  // The result must carry the way to a body, not Chrome's bare code.
  step={key:"unknown request",id:"unknown_body",requests:0,tool:"cdp",
    arguments:{method:"Network.getResponseBody",params:{requestId:"72848.10"}},
    receipt:Promise.withResolvers(),closed:Promise.withResolvers()};
  step.closed.resolve();
  await p.locator(".wb-editor").first().fill("Read the body of request 72848.10.");
  await p.locator(".wb-send:enabled").click();
  await p.getByText("Recorded unknown request",{exact:true}).waitFor();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  const unknown=JSON.parse((await step.receipt.promise).replace(/^<system>[^<]*<\/system>\s*/,""));
  assert.match(unknown.error,/cdp: Network\.getResponseBody knows no request "72848\.10" on this tab/);
  assert.match(unknown.recovery,/^network with cmd "start" on this tab before the request is made, cmd "list" for its requestId, cmd "detail" for its body\.$/);
  assert.equal(unknown.retryable,false);
  // A real provider retyped, one character off, a long value a tool had returned.
  // The tool's value is stated under the answer, which stays as written, and it is still
  // there after the panel reloads.
  const exact="FLAG{"+"0123456789abcdef".repeat(4)+"}", wrong=exact.slice(0,40)+(exact[40]==="0"?"1":"0")+exact.slice(41);
  step={key:"mistyped value",id:"mistyped_value",requests:0,tool:"evaluate",arguments:{code:JSON.stringify(exact)},
    final:"The flag is "+wrong+".",receipt:Promise.withResolvers(),closed:Promise.withResolvers()};
  step.closed.resolve();
  await p.locator(".wb-editor").first().fill("Read the flag.");
  await p.locator(".wb-send:enabled").click();
  await p.getByText("The flag is",{exact:false}).first().waitFor();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  const stated=async()=>{
    const notice=p.locator(".wb-notice-text",{hasText:"one character off the value a tool returned"});
    await notice.first().waitFor();
    assert.equal(await notice.first().innerText(),"A value in the answer is one character off the value a tool returned. Written: "+wrong+". Returned: "+exact+".");
    assert.ok((await p.locator("body").innerText()).includes("The flag is "+wrong+"."));
  };
  await stated();
  await p.reload();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  await stated();
  // The map keeps itself. The chat's claim on the tab comes before the agent's script, so
  // the request the script makes is the agent's. A page read takes the page's link and form
  // in, then offers what the agent has not reached.
  const graphNodes=async()=>(await sw.evaluate(async()=>Object.values(Object.values((await chrome.storage.local.get("ki_task_graphs")).ki_task_graphs||{})[0]?.nodes||{}).map(node=>[node.kind,node.label,JSON.stringify(node.seen||{})]))).sort();
  const offer="Seen on this target and not requested by you yet: GET /branch, POST /search. Inputs you have not changed: ";
  const map=step={label:"Map checked",receipts:[],sequence:[
    ["evaluate",{code:"fetch('/catalog?shelf=2').then(r=>r.text())"}],
    ["read_page",{}]
  ]};
  await p.locator(".wb-editor").first().fill("Look around the library.");
  await p.locator(".wb-send:enabled").click();
  await p.locator(".wb-assistant-body").filter({hasText:map.label}).waitFor();
  const [,looked]=map.receipts;
  assert.equal(looked.detailHint,offer+"from, q. graph_digest lists them with the playbooks they fit.");
  const kept=await graphNodes();
  assert.deepEqual(kept.filter(([kind])=>kind!=="origin"),[["param","from",'{}'],["param","q",'{}'],["param","shelf",'{"agent":1,"tested":true}'],["route","GET /branch",'{}'],["route","GET /catalog",'{"agent":1}'],["route","GET /library",'{"agent":1}'],["route","POST /search",'{}']]);
  // What the application sends on its own is not the agent's, and the same value sent again
  // tests nothing: the route was requested, the input stays on the frontier. A replay is the
  // agent's by name: its route is visited and its input tested.
  await article.evaluate(()=>fetch("/ticker?cur=usd").then(r=>r.text()));
  // The replay is a security tool: the Bug bounty profile offers it, the Default one does not.
  await p.getByLabel('Profile',{exact:true}).click();
  await p.getByRole('menuitemradio',{name:'Bug bounty',exact:true}).click();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  const again=step={label:"Ticker checked",receipts:[],sequence:[
    ["security_replay_request",{arguments:{request:{method:"POST",url:host+"/search",body:"q=x"}}}],
    ["evaluate",{code:"fetch('/ticker?cur=usd').then(r=>r.text())"}],
    ["read_page",{}]
  ]};
  await p.locator(".wb-editor").first().fill("Check the ticker.");
  await p.locator(".wb-send:enabled").click();
  await p.locator(".wb-assistant-body").filter({hasText:again.label}).waitFor();
  const [replayed,,lookedAgain]=again.receipts;
  assert.deepEqual([replayed.error, replayed.request?.method], [undefined, "POST"]);
  assert.equal(lookedAgain.detailHint,"Seen on this target and not requested by you yet: GET /branch. Inputs you have not changed: cur, from. graph_digest lists them with the playbooks they fit.");
  // Chrome's storage hands object keys back sorted, so `agent` comes before `values`.
  assert.deepEqual((await graphNodes()).filter(([,label])=>label==="cur"||label==="q"||label==="POST /search"),[["param","cur",'{"agent":1,"values":["usd"]}'],["param","q",'{"agent":1,"tested":true}'],["route","POST /search",'{"agent":1}']]);
  await p.getByLabel('Profile',{exact:true}).click();
  await p.getByRole('menuitemradio',{name:'Default',exact:true}).click();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  let count=0;
  for(const f of forms){
    const key=f.late?"later":f.type;
    const current=step={...f,key,id:"book_"+key,requests:0,receipt:Promise.withResolvers(),closed:Promise.withResolvers()};
    const dialog=article.waitForEvent("dialog",{timeout:18000});
    await p.locator(".wb-editor").first().fill("Show the sample "+f.type+" on the library page.");
    await p.locator(".wb-send:enabled").click();
    const native=await dialog;
    let timer;
    try {
      assert.equal(native.type(),f.type);
      assert.equal(native.message(),f.text);
      const receipt=await Promise.race([current.receipt.promise,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),6500);})]);
      console.log(f.type, "receipt before dismissal",receipt?.slice(0,460)||"missing");
      assert.ok(receipt,"provider did not receive the pending dialog");
      const banner=p.locator(".ki-native-dialog");
      await banner.waitFor({timeout:5000});
      const label=f.type==="confirm"?"confirmation":f.type;
      assert.match(await banner.innerText(),new RegExp(label));
      if(f.type==="prompt"){
        await p.reload();
        await banner.waitFor();
        assert.match(await banner.innerText(),/Browser prompt open/);
        assert.equal(await p.locator(".ki-native-dialog").count(),1);
        if(process.env.CARD_SHOTS)await p.screenshot({path:path.join(process.env.CARD_SHOTS,"native-prompt.png")});
      }
      await p.locator(".ki-sr-only[role=status]").filter({hasText:label}).waitFor({state:"attached"});
      assert.equal(await p.locator(".ki-live-time.is-slow,.ki-question").count(),0);
      if(!f.late){
        const result=JSON.parse(receipt);
        const row=p.locator(".ki-dialog-history").filter({hasText:f.text});
        await row.locator("summary").waitFor();
        assert.match(await row.locator("summary").innerText(),/Interrupted by a browser dialog/);
        assert.equal(result.status,"waiting_for_browser_dialog");
        assert.deepEqual(result.dialog,{open:true,type:f.type,message:f.text});
        assert.equal(result.tabId,tabId);
        assert.equal(result.interrupted,true);
        assert.equal(result.retryable,false);
        assert.equal(result.complete,false);
        assert.doesNotMatch(current.initialEnvironment||"",/Browser waiting for a response/);
      }else{
        current.closed.resolve();
        await p.getByText("Recorded later",{exact:true}).waitFor();
        await p.locator(".ki-profile-control > button:enabled").waitFor();
        assert.equal(current.reminded,true,"must signal a late opening during the same turn");
        await banner.waitFor();
        current.probe=true;
        await p.locator(".wb-editor").first().fill("Is the page waiting?");
        await p.locator(".wb-send:enabled").click();
        await p.getByText("Dialog noted.",{exact:true}).waitFor();
        assert.ok(current.probeEnvironment?.includes("alert in tab "+tabId),current.probeEnvironment);
        assert.ok(!current.probeEnvironment.includes(f.text));
      }
    } finally {
      clearTimeout(timer);
      await native.dismiss();
      current.closed.resolve();
    }
    await p.locator(".ki-native-dialog").waitFor({state:"detached"});
    await p.locator(".wb-assistant-body").filter({hasText:"Recorded "+key}).waitFor().catch(async e=>{
      console.log("After close",current.requests,await p.evaluate(()=>document.visibilityState),(await p.locator("body").innerText()).slice(-600));
      throw e;
    });
    assert.equal(current.requests,f.late?4:2);
    assert.equal(await article.evaluate(()=>window.count),++count,"the page action must run only once");
  }
  // Keep a listener for the whole sequence. Without one Playwright would
  // dismiss the dialogs automatically, hiding a broken response path.
  const opens=[];
  article.on("dialog",dialog=>opens.push(dialog.type()));
  step={receipts:[],sequence:[
    ["click",{selector:"#join"}],["dialog",{action:"status"}],
    ["mouse_click",{selector:"#join"}],
    ["dialog",{action:"accept",text:"Blue Oak 42"}],
    ["dialog",{action:"dismiss"}],["dialog",{action:"accept"}],
    ["mouse_click",{selector:"#join"}]
  ]};
  await p.locator(".wb-editor").first().fill("Join the reading club.");
  await p.locator(".wb-send:enabled").click();
  await p.locator(".wb-assistant-body").filter({hasText:"Joined the reading club."}).waitFor();
  await p.locator(".ki-native-dialog").waitFor({state:"detached"});
  const [click,status,whileOpen,prompt,confirm,alert,afterClose]=step.receipts;
  assert.equal(whileOpen.status,"waiting_for_browser_dialog");
  assert.equal(whileOpen.dialog.type,"prompt");
  assert.equal(whileOpen.interrupted,false);
  assert.equal(afterClose.success,false);
  assert.equal(afterClose.retryable,false);
  assert.match(afterClose.recovery,/already opened a dialog/);
  assert.equal(click.success,true);
  assert.equal(status.open,true);
  assert.equal(status.type,"prompt");
  assert.equal(prompt.nextDialog.message,"Add a meeting for Blue Oak 42?");
  assert.equal(confirm.nextDialog.type,"alert");
  assert.equal(alert.nextDialog,undefined);
  assert.deepEqual([prompt,confirm,alert].map(r=>r.success&&r.action),["accept","dismiss","accept"]);
  assert.deepEqual(opens,["prompt","confirm","alert"]);
  assert.deepEqual(await article.evaluate(()=>[window.count,window.joined]),[count+1,{name:"Blue Oak 42",extra:false}]);
  // Change the dialog while the provider is still composing a response.
  // Both dialogs have exactly the same type, tab and question.
  const race=step={label:"Replacement checked",held:Promise.withResolvers(),replaced:Promise.withResolvers(),receipts:[],sequence:[
    ["click",{selector:"#replace"}],["dialog",{action:"accept"}],
    ["dialog",{action:"status"}],["dialog",{action:"dismiss"}],["click",{selector:"#replace"}]
  ]};
  const first=article.waitForEvent("dialog",{timeout:10000});
  await p.locator(".wb-editor").first().fill("Review the keep choice.");
  await p.locator(".wb-send:enabled").click();
  const old=await first;
  await Promise.race([race.held.promise,p.waitForTimeout(5000)]);
  assert.equal(race.receipts.length,1);
  const second=article.waitForEvent("dialog",{timeout:10000});
  await old.dismiss();
  assert.equal((await second).message(),old.message());
  race.replaced.resolve();
  await p.locator(".wb-assistant-body").filter({hasText:race.label}).waitFor();
  const [,stale,replacement,dismiss,repeated]=race.receipts;
  assert.equal(stale.responseApplied,false);
  assert.equal(replacement.open,true);
  assert.equal(dismiss.success,true);
  assert.equal(dismiss.action,"dismiss");
  assert.equal(repeated.success,false);
  assert.match(repeated.recovery,/already opened/);
  assert.equal(opens.length,5);
  assert.deepEqual(await article.evaluate(()=>[window.count,window.kept]),[count+2,false]);
  const names=step={label:"Names checked",receipts:[],sequence:[
    ["click",{selector:"#names"}],["dialog",{action:"accept"}],["dialog",{action:"accept",text:""}]
  ]};
  await p.locator(".wb-editor").first().fill("Keep the nickname and clear the alias.");
  await p.locator(".wb-send:enabled").click();
  await p.locator(".wb-assistant-body").filter({hasText:names.label}).waitFor();
  assert.deepEqual(await article.evaluate(()=>[window.count,window.names]),[count+3,["Cedar",""]]);
  assert.equal(names.receipts[2].success,true);
  const branch=ctx.waitForEvent("page").then(page=>{
    page.on("dialog",dialog=>opens.push(dialog.type()));
    return page;
  });
  const pair=step={label:"Both branches checked",receipts:[],sequence:[
    ["navigate",{url:host+"/branch",newTab:true}],
    ["click",{selector:"#branch"}],
    ["click",([other])=>({tab:other.tabId,selector:"#branch"})],
    ["dialog",([other])=>({tab:other.tabId,action:"accept"})],
    ["dialog",{action:"dismiss"}]
  ]};
  await p.locator(".wb-editor").first().fill("Compare the two library branches.");
  await p.locator(".wb-send:enabled").click();
  await p.locator(".wb-assistant-body").filter({hasText:pair.label}).waitFor();
  const [other,left,right,accepted,declined]=pair.receipts;
  assert.notEqual(other.tabId,tabId);
  assert.equal(left.tabId,tabId);
  assert.equal(right.tabId,other.tabId);
  assert.equal(accepted.success,true);
  assert.equal(declined.success,true);
  assert.equal(opens.length,9);
  assert.deepEqual(await article.evaluate(()=>[window.count,window.branch]),[count+4,false]);
  assert.deepEqual(await (await branch).evaluate(()=>[window.count,window.branch]),[1,true]);
  // The scan loop, through the tools the model calls (the Bug bounty profile offers them).
  // A start says where replays go, a replay during a scan is handed to it, and the status
  // and stop answers lead with what the scan found instead of counts by module.
  await p.getByLabel('Profile',{exact:true}).click();
  await p.getByRole('menuitemradio',{name:'Bug bounty',exact:true}).click();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  const scan=step={label:"Scan checked",receipts:[],sequence:[
    ["security_start_scan",{tabId,engines:["DAST"]}],
    ["security_replay_request",([started])=>({arguments:{request:{method:"GET",url:host+"/catalog?shelf=4"}}})],
    ["security_scan_status",([started])=>({runId:started.runId}),6000],
    ["security_stop_scan",([started])=>({runId:started.runId})]
  ]};
  await p.locator(".wb-editor").first().fill("Scan the library.");
  await p.locator(".wb-send:enabled").click();
  await p.locator(".wb-assistant-body").filter({hasText:scan.label}).waitFor({timeout:40000});
  const [started,replayedScan,progress,stopped]=scan.receipts;
  assert.match(started.detailHint,/Each replay is handed to the running scan\./);
  assert.equal(replayedScan.fedToScan,true);
  assert.deepEqual([typeof progress.hits?.counts,progress.hits.candidates.length],["object",0],"header notes are counted, not listed as candidates");
  assert.match(progress.detailHint,/hits are what the scan found so far/);
  // How a stopped scan ends depends on where the engine was: stopped is cancelled, completed with gaps incomplete.
  assert.ok(['incomplete','completed','cancelled'].includes(stopped.state),stopped.state);
  assert.deepEqual([Object.keys(stopped)[3],stopped.hits.counts.informational>=1],['hits',true]);
  await p.getByLabel('Profile',{exact:true}).click();
  await p.getByRole('menuitemradio',{name:'Default',exact:true}).click();
  await p.locator(".ki-profile-control > button:enabled").waitFor();
  console.log("Native dialogs, delayed reminders, manual intervention, repeated clicks and simultaneous tabs passed.");
  assert.deepEqual(errors,[]);
}
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const ctx=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),
    viewport:{width:420,height:840},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try{await check(ctx);}finally{step?.closed?.resolve();step?.replaced?.resolve();await ctx.close();}
})().catch(e=>{console.error(errors,e.stack?.slice(0,750));process.exitCode=1;}).finally(()=>{server.closeAllConnections();server.close();});
