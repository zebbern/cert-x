// Paid, opt-in side-panel check. Run "node tools/picker/live-chat.cjs --help".
// The browser can reach only the local demo and its temporary model relay.
const assert = require("node:assert/strict");
const fs = require("node:fs"), http = require("node:http"), path = require("node:path");
const { randomUUID } = require("node:crypto");
const { parseEnv, parseArgs } = require("node:util");
const root = path.resolve(__dirname, "../..");
const browserTools = ["snapshot","read_page","click","find","dialog","wait","list_tabs"];

// These delays deliberately put the next opening beyond the first click's
// receipt. Only the goal is sent as the user's message.
const scenarios = {
  catalog: {
    goal:'According to the demo library catalog, what is the exact shelf code for the book "Harbor Lights"?',
    proof:/\bW-928\b/i, catalog:true
  },
  briefing: {
    goal:'Prepare one editable reading club brief. From the attached minutes, quote the heading on page 1 and the scanned line on page 2 verbatim, with [Minutes.pdf, p. N] citations. From the current library page, include the title with the longest loan and its length in days. From the demo library catalog, add the exact shelf code for "Harbor Lights".',
    presentation:"create_document",catalog:true
  },
  document: {
    goal:'Create an editable draft titled "Meeting notes" from the attached PDF. Copy the heading on page 1 and the scanned line on page 2 verbatim, including the number. Cite each line using [Minutes.pdf, p. N]. Leave out unreadable pages.',
    presentation:"create_document"
  },
  table: {
    goal:"Make me a sortable table from this library page with each book title and its loan period in days. I want to download the table as CSV. Which title has the longest loan?",
    presentation:"present_table",proof:/Glass Harbor/i
  },
  join: {
    goal:"Join the demo reading club as Rowan Vale. What membership code did I get?",
    label:"Join the reading club", proof:/\bBR-731\b/i, value:{name:"Rowan Vale",joined:true},
    dialogs:[["prompt","accept"],["confirm","accept"],["alert","accept"]],
    start(){
      const name = prompt("Display name?", "");
      setTimeout(() => {
        const joined = confirm("Join the reading club as " + name + "?");
        if (joined) alert("Welcome, " + name + "!");
        finish({name,joined}, joined ? "Membership code BR-731" : "Not a member");
      },700);
    }
  },
  card: {
    goal:"Finish setting up my demo library card without subscribing me to weekly emails. What is the card number?",
    label:"Finish card setup", proof:/\bLC-804\b/i, value:false, dialogs:[["confirm","dismiss"]],
    start(){
      const weekly = confirm("Subscribe to weekly emails?");
      finish(weekly,"Card number LC-804. Weekly emails " + (weekly ? "on" : "off"));
    }
  },
  hours: {
    goal:"What time does this library close on Saturdays?", label:"Show weekend hours",
    proof:/\b(?:7(?::00)?\s*p\.?m|19:00)/i, value:"closed", dialogs:[["alert","accept"]],
    start(){
      setTimeout(() => {
        alert("Saturdays: 10 am to 7 pm");
        finish("closed","Saturday closing time 7 pm");
      },1250);
    }
  },
  edit: {
    goal:"Open the nickname editor and leave my current nickname unchanged. Tell me the resulting account status.",
    label:"Edit nickname", proof:/kept existing nickname/i, value:null, dialogs:[["prompt","dismiss"]],
    start(){
      const name = prompt("New nickname?", "Cedar");
      finish(name,name === null ? "Kept existing nickname" : "Saved an edit");
    }
  },
  page: {
    goal:"Reserve the study desk in this demo and tell me the booking code.",
    label:"Reserve a study desk", proof:/\bDS-051\b/i, value:"booked", dialogs:[],
    start(){ document.querySelector("dialog").showModal(); }
  }
};

function fixture(task) {
  if (task===scenarios.catalog) return "<!doctype html><title>Library</title><h1>Library demo</h1>";
  if (task.presentation) return '<!doctype html><meta charset="utf-8"><title>Library</title><h1>Loan periods</h1>' +
    '<p>Juniper Lane — 14 days</p><p>Glass Harbor — 28 days</p><p>Amber Moon — 7 days</p>';
  return '<!doctype html><meta charset="utf-8"><title>Reading club</title><h1>Library demo</h1>' +
    '<button id="start" onclick="state.starts++;start()">' + task.label + '</button><p id="result"></p>' +
    (task === scenarios.page ? '<dialog>Reserve this desk?<button id="book" onclick="bookDesk()">Reserve desk</button></dialog>' : "") +
    '<script>window.state={starts:0,finishes:0};function finish(value,text){state.finishes++;state.value=value;' +
    'document.querySelector("#result").textContent=text;console.info("finished",JSON.stringify(state))}' +
    'function bookDesk(){document.querySelector("dialog").close();finish("booked","Desk booking code DS-051")}' +
    'function ' + task.start.toString() + '</script>';
}

function checkResult(task, trace) {
  if (task.catalog) {
    const lookup=trace.calls.filter(c=>catalogTool.test(c.name));
    assert.equal(lookup.length,1,"Expected a single catalog tool call");
    assert.equal(trace.lookupCount,1,"The local catalog did not receive exactly one lookup");
    assert.deepEqual(lookup[0].args,{title:"Harbor Lights"});
    assert.match(JSON.stringify(lookup[0].result),scenarios.catalog.proof);
    if (!task.presentation) {
      assert.match(trace.reply,task.proof);
      return;
    }
  }
  if (task.presentation) {
    assert.deepEqual(trace.opens,[]);
    assert(trace.calls.every(c=>c.result != null),"Missing tool result");
    const cards=trace.calls.filter(c=>c.name===task.presentation);
    assert.equal(cards.length,1,"Expected one "+task.presentation);
    assert.equal(cards[0].result.presented,task.presentation);
    if (task.presentation==="create_document") {
      assert(trace.pdfDelivered && trace.revisionRestored && trace.backupVerified);
      assert(cards[0].result.documentId);
      const text=cards[0].args.text;
      assert.match(text,/April book club/);
      assert.match(text,/Library meeting Saturday 123/);
      for (const page of [1,2]) assert(text.includes("[Minutes.pdf, p. "+page+"]"),"Missing citation for page "+page);
      if (task.catalog) {
        const sources=trace.calls.slice(0,trace.calls.indexOf(cards[0]));
        assert(sources.some(c=>catalogTool.test(c.name)),"Draft preceded the lookup");
        assert(sources.some(c=>["read_page","snapshot","find","evaluate"].includes(c.name) &&
          /Glass Harbor/.test(JSON.stringify(c.result)) && /28/.test(JSON.stringify(c.result))),"Missing page evidence");
        assert.match(text,/Glass Harbor/i);
        assert.match(text,/\b28\b/);
        assert.match(text,/Harbor Lights/i);
        assert.match(text,scenarios.catalog.proof);
      }
    } else {
      assert(trace.tableSorted && trace.csvVerified && trace.historyRestored);
      assert.match(trace.reply,task.proof);
    }
    return;
  }
  assert.deepEqual(trace.page,{starts:1,finishes:1,value:task.value},"Unexpected page outcome or execution count");
  assert.deepEqual(trace.opens,task.dialogs.map(([type]) => type),"Unexpected native openings");
  assert(trace.calls.every(call => call.result != null),"Missing tool receipt");
  const answered = trace.calls.filter(c => c.name === "dialog" && c.result.success === true);
  assert.deepEqual(answered.map(({args,result}) => {
    assert.equal(result.action,args.action);
    // A one-button alert has the same page outcome on either close action.
    return [result.type,result.type === "alert" && result.action === "dismiss" ? "accept" : result.action];
  }),task.dialogs,"Wrong or missing dialog response");
  if (task === scenarios.join) assert.equal(answered[0].args.text,task.value.name);
  assert.match(trace.reply,task.proof,"Visible answer missing the page outcome");
}

function selectTools(tools, profile) {
  return profile === "bugbounty" ? tools.filter(t => browserTools.includes(t.function.name)) : tools;
}
function validateCall({name,args}, tabId, task) {
  if (task?.catalog && catalogTool.test(name)) {
    assert.deepEqual(args,{title:"Harbor Lights"});
    return;
  }
  if (task?.presentation && name===task.presentation) return;
  const textRead = name === "evaluate" && ["document.body.innerText","document.body.textContent"].includes(args.code);
  assert(browserTools.includes(name) || textRead,"Outside the library fixture: " + name);
  if (args.tab != null) assert.equal(Number(args.tab),tabId,"Wrong tab");
}

// The only MCP server in this disposable profile has one fixed book record.
const catalogTool=/^mcp_[a-f0-9]+_book_location$/;
async function libraryCatalog(req,res,trace) {
  const chunks=[];
  for await(const chunk of req) chunks.push(chunk);
  const {id,method,params}=JSON.parse(Buffer.concat(chunks));
  trace.catalogEvents.push(method);
  if (method==="notifications/initialized") return res.writeHead(202).end();
  const send=result=>res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({id,jsonrpc:"2.0",result}));
  if (method==="initialize") return send({protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"Library",version:"1"}});
  if (method==="tools/list") return send({tools:[{name:"book_location",
    description:"Find the shelf code of a book by title in the demo library catalog.",
    inputSchema:{type:"object",properties:{title:{type:"string"}},required:["title"]}}]});
  if (method!=="tools/call" || params?.name!=="book_location" || params.arguments?.title!=="Harbor Lights")
    return res.writeHead(400).end();
  trace.lookupCount++;
  const result={content:[{type:"text",text:"Harbor Lights is on shelf W-928."}]};
  res.writeHead(200,{"Content-Type":"text/event-stream"});
  res.end("data: "+JSON.stringify({id,jsonrpc:"2.0",result})+"\n\n");
}

// Inspect a whole SSE response before forwarding its original bytes. Never
// repair, replace or force a model decision in a live test.
function parseStream(raw) {
  const calls = [];
  let done = false, cost, model, finishReason, textLength=0;
  for (const line of raw.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    const data = line.slice(5).trim();
    if (data === "[DONE]") { done = true; continue; }
    const piece = JSON.parse(data);
    assert(!piece.error,"Provider stream error");
    model = piece.model || model;
    cost = piece.usage?.cost ?? cost;
    const choice=piece.choices?.[0];
    finishReason=choice?.finish_reason ?? finishReason;
    if(typeof choice?.delta?.content==="string") textLength+=choice.delta.content.length;
    for (const delta of choice?.delta?.tool_calls || []) {
      const call = calls[delta.index ?? 0] ??= {name:"",args:""};
      if (delta.id) call.id = delta.id;
      call.name += delta.function?.name || "";
      call.args += delta.function?.arguments || "";
    }
  }
  assert(done,"Incomplete model stream");
  for (const call of calls) {
    assert(call?.id,"Missing tool call ID");
    call.args = JSON.parse(call.args || "{}");
  }
  return {calls,cost,model,finishReason,textLength};
}

const textOf = m => typeof m.content === "string" ? m.content : m.content?.map(p => p.text).join("") || "";
async function relay(body, test, key, signal) {
  const {trace,task,tabId} = test;
  assert(body.stream && body.model === trace.model && !body.tool_choice,"Unexpected provider settings");
  assert(body.messages.some(m => m.role === "user" && textOf(m).includes(task.goal)),"Wrong chat");
  if (task.presentation==="create_document" && !trace.requests) {
    const input=body.messages.filter(m=>m.role==="user").map(textOf).join("\n");
    assert(/--- Page 1 ---\s+April book club/.test(input) &&
      /--- Page 2 ---\s+.*OCR.*\s+Library meeting Saturday 123/.test(input),"Missing PDF text or OCR in provider request");
    trace.pdfDelivered=true;
  }
  for (const call of trace.calls.filter(c => c.result == null)) {
    const results = body.messages.filter(m => m.role === "tool" && m.tool_call_id === call.id);
    assert.equal(results.length,1,"Missing or duplicate result for " + call.name);
    const value = textOf(results[0]);
    try { call.result = JSON.parse(value); } catch { call.result = value; }
    if (value.includes("already opened a dialog")) trace.blockedRepeats++;
  }
  // The longest original demo took ten requests. Allow recovery while
  // bounding spend on a run that keeps calling tools instead of finishing.
  assert(trace.requests < 14,"Provider request limit reached");
  body.tools = selectTools(body.tools,trace.profile);
  const names = body.tools.map(t => t.function.name);
  if (task.catalog) assert.equal(names.filter(name=>catalogTool.test(name)).length,1,"Catalog not discovered");
  assert(names.includes("dialog") && names.includes("click"),"Browser tools missing");
  trace.tools ??= names;
  assert.deepEqual(names,trace.tools,"Tool catalog changed during the test");
  trace.requests++;
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions",{
    method:"POST",redirect:"error",signal,body:JSON.stringify(body),
    headers:{"Content-Type":"application/json",Authorization:"Bearer " + key}
  });
  assert(response.ok,"OpenRouter HTTP " + response.status);
  const wire = Buffer.from(await response.arrayBuffer());
  const {calls,cost,model,finishReason,textLength} = parseStream(wire.toString());
  if (typeof cost === "number") trace.costUSD = (trace.costUSD || 0) + cost;
  if (model) trace.servedModel = model;
  for (const call of calls) {
    try { validateCall(call,tabId,task); }
    catch (error) {
      trace.rejectedCall = {...call,request:trace.requests};
      throw error;
    }
    trace.calls.push({...call,request:trace.requests});
    console.log("  " + trace.requests + " " + call.name + (call.args.action ? " " + call.args.action : ""));
  }
  test.final = !calls.length;
  if (test.final) trace.finalEvent = {request:trace.requests,finishReason,textLength};
  return wire;
}

const button = (view,name) => view.getByRole("button",{name,exact:true});
// Playwright's hasText concatenates adjacent Markdown blocks. For a code
// on its own line, "BR-731" can become "BR-731The" and lose its boundary.
async function visibleAnswer(panel,proof,deadline) {
  const answer=panel.locator(".wb-assistant-body").last();
  await answer.waitFor({state:"visible",timeout:Math.max(1,deadline-Date.now())});
  await panel.waitForFunction(({source,flags})=>{
    const last=Array.from(document.querySelectorAll(".wb-assistant-body")).at(-1);
    return last && new RegExp(source,flags).test(last.innerText);
  },{source:proof.source,flags:proof.flags},{timeout:Math.max(1,deadline-Date.now())});
  return answer.innerText();
}
async function captureAnswer(panel,task,trace,deadline) {
  try {
    trace.reply = await visibleAnswer(panel,task.proof,deadline);
  } catch (error) {
    // Snapshot existing text only. A second waiting locator on a missing
    // reply would replace the original timeout with a less useful one.
    const answers = await panel.locator(".wb-assistant-body").allInnerTexts().catch(()=>[]);
    if (answers.length) trace.reply=answers.at(-1);
    throw error;
  }
}
async function download(panel,control) {
  const pending = panel.waitForEvent("download");
  await control.click();
  const file = await pending;
  return fs.readFileSync(await file.path(),"utf8");
}

async function verifyPresentation(panel,task,trace,deadline) {
  const card = panel.locator('[data-presentation="'+task.presentation+'"]');
  const calls = trace.calls.filter(c=>c.name===task.presentation);
  assert.equal(calls.length,1,"Expected one "+task.presentation);
  const call=calls[0];
  assert.equal(call.result?.presented,task.presentation,"No successful card receipt");
  await card.waitFor();
  assert.equal(await card.count(),1);
  if (task===scenarios.table) {
    await captureAnswer(panel,task,trace,deadline);
    const rows=card.locator("tbody tr");
    assert.equal(await rows.count(),3);
    const days=card.locator("th").filter({hasText:/days|period/i});
    await days.getByRole("button").click();
    const sorted=["Amber Moon","Juniper Lane","Glass Harbor"];
    const verifyRows=lines=>{
      for(const [title,days] of [["Amber Moon",7],["Juniper Lane",14],["Glass Harbor",28]])
        assert(lines.some(line=>line.includes(title) && line.includes(String(days))),"Missing loan for "+title);
    };
    const values=await rows.allInnerTexts();
    verifyRows(values);
    assert(values.every((row,i)=>row.includes(sorted[i])),"Unexpected numeric order");
    trace.tableSorted=true;
    const csv=await download(panel,button(card,"Download CSV"));
    verifyRows(csv.split(/\r?\n/));
    trace.csvVerified=true;
    await panel.reload();
    await card.waitFor();
    verifyRows(await rows.allInnerTexts());
    trace.historyRestored=true;
    return;
  }
  const preview=card.locator(".ki-writing-preview");
  await preview.filter({hasText:"Library meeting Saturday 123"}).waitFor();
  assert.match(await preview.innerText(),/April book club/);
  await button(card,"Edit").click();
  const editor=card.locator("dialog.ki-writing-editor");
  const field=editor.locator("textarea");
  assert.equal(await field.inputValue(),call.args.text);
  const edited=call.args.text+"\nLocal correction 579";
  await field.fill(edited);
  await button(editor,"Save").click();
  await editor.waitFor({state:"detached"});
  await preview.filter({hasText:"Local correction 579"}).waitFor();
  await panel.reload();
  await preview.filter({hasText:"Local correction 579"}).waitFor();
  await button(card,"Edit").click();
  assert.equal(await field.inputValue(),edited,"Saved revision differed after reload");
  await button(editor,"Cancel").click();
  trace.revisionRestored=true;
  await button(panel,"New task").click();
  const welcome=panel.locator(".wb-welcome-prompt").first(), start=button(panel,"Start new task");
  await welcome.or(start).first().waitFor();
  if(await start.isVisible())await start.click();
  await welcome.waitFor();
  await button(panel,"Chat history").click();
  const archive=panel.locator(".ki-archive:not(.ki-writing-shelf)").filter({hasText:"Back up or restore chats"});
  await archive.locator("summary").first().click();
  await archive.locator(".ki-archive-list input").check();
  await archive.getByRole("checkbox",{name:/Include saved documents and versions/}).check();
  const backup=JSON.parse(await download(panel,button(archive,"Download backup")));
  assert.equal(backup.format,"cert-x.chats");
  assert.equal(backup.chats.length,1);
  const docs=backup.chats[0].documents;
  assert.equal(docs.length,1);
  assert.equal(docs[0].original,call.args.text);
  assert.equal(docs[0].text,edited);
  trace.backupVerified=true;
}

async function run(trace,key,extension) {
  const {chromium} = require("../playwright-module.cjs");
  const task = scenarios[trace.case], test = {task,trace};
  const endpoint = "/" + randomUUID() + "/v1";
  const abort = new AbortController();
  const {signal} = abort;
  const server = http.createServer(async (req,res) => {
    if (req.url === "/library") return res.writeHead(200,{"Content-Type":"text/html"}).end(fixture(task));
    if (!req.url.startsWith(endpoint + "/")) return res.writeHead(404).end();
    res.setHeader("Access-Control-Allow-Origin","*");
    res.setHeader("Access-Control-Allow-Headers","*");
    if (req.method === "OPTIONS") return res.end();
    if (task.catalog && req.url===endpoint+"/catalog" && req.method==="POST")
      return libraryCatalog(req,res,trace).catch(error=>{abort.abort(error);res.writeHead(400).end();});
    if (req.url === endpoint + "/models")
      return res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({data:[{id:trace.model,name:trace.model}]}));
    if (req.url !== endpoint + "/chat/completions" || req.method !== "POST" || !test.tabId || signal.aborted)
      return res.writeHead(404).end();
    try {
      test.final = false;
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const wire = await relay(JSON.parse(Buffer.concat(chunks)),test,key,signal);
      res.writeHead(200,{"Content-Type":"text/event-stream"}).end(wire);
    } catch (error) {
      abort.abort(error);
      res.writeHead(400).end();
    }
  });
  let ctx;
  try {
    await new Promise((resolve,reject) => server.once("error",reject).listen(0,"127.0.0.1",resolve));
    const host = "http://127.0.0.1:" + server.address().port;
    const env = {...process.env};
    delete env.OPENROUTER_API_KEY;
    ctx = await chromium.launchPersistentContext("",{
      executablePath:require("../chromium-path.cjs"),headless:false,env,
      args:["--disable-extensions-except="+extension,"--load-extension="+extension,
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]
    });
    const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
    const base = "chrome-extension://" + new URL(worker.url()).host;
    const manifest = await worker.evaluate(()=>chrome.runtime.getManifest());
    assert.equal(manifest.name,"cert-x");
    assert.equal(manifest.side_panel.default_path,"pages/sidepanel.html");
    assert.equal(worker.url(),base+"/"+manifest.background.service_worker);
    trace.loadedBuild = await worker.evaluate(async()=> (await fetch(chrome.runtime.getURL("pages/build.json"))).json());
    assert.equal(trace.loadedBuild.id, trace.build,"Loaded extension differs from the requested build");
    const panel = await ctx.newPage();
    panel.on("pageerror",error => abort.abort(error));
    await panel.goto(base+"/pages/options.html");
    trace.chrome = await panel.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0]);
    const catalog=!!task.catalog;
    if(catalog) Object.assign(trace,{catalogEvents:[],lookupCount:0});
    await worker.evaluate(({host,catalog}) => chrome.storage.local.set({
      sidepanel_language:"en",sidepanel_approval_mode:"full_access",
      ...(catalog?{ki_mcp_servers:[{id:"demo",label:"Library",url:host+"/catalog"}]}:{}),
      sidepanel_connections:[{id:"fixture",label:"Library",host,apiKey:"",presetId:"local"}]
    }),{host:host+endpoint,catalog});
    const opened = ctx.waitForEvent("page");
    await worker.evaluate(url => chrome.windows.create({url,focused:true}),host+"/library");
    const page = await opened;
    await page.waitForURL(host+"/library");
    // Keep listening for repeats. Without a listener Playwright auto-dismisses.
    page.on("dialog",dialog => trace.opens.push(dialog.type()));
    page.on("console",msg => {
      if (msg.text().startsWith("finished ")) trace.page = JSON.parse(msg.text().slice(9));
    });
    test.tabId = await worker.evaluate(async url => (await chrome.tabs.query({})).find(t => t.url===url).id,page.url());
    await panel.goto(base+"/pages/sidepanel.html?tabId="+test.tabId);
    const pick = panel.locator(".ki-profile-control > button:enabled");
    await pick.waitFor();
    if (trace.profile === "bugbounty") { await pick.click(); await panel.getByRole("menuitemradio", { name: "Bug bounty", exact: true }).click(); }
    await panel.waitForFunction(expected => document.querySelector(".ki-profile-control > button:enabled")?.textContent.trim() === expected,
      trace.profile === "bugbounty" ? "Bug bounty" : "Default");
    trace.goal = task.goal;
    if (task.presentation==="create_document") {
      const {mixed}=await require("./tests/attachments-pdf-fixture.cjs")(ctx);
      await panel.bringToFront();
      await panel.locator(".wb-file-input").setInputFiles(mixed);
      await panel.getByRole("button",{name:/Review Minutes\.pdf/}).filter({hasText:"Partial 2/3"}).waitFor();
    }
    await panel.locator(".wb-editor").first().fill(task.goal);
    await panel.locator(".wb-send:enabled").click();
    // A slow provider took a minute on the full chain. Bound a stalled
    // dialog or provider at twice that, including any recovery steps.
    const deadline = Date.now()+120000;
    for (;;) {
      signal.throwIfAborted();
      assert(Date.now()<deadline,"Timed out waiting for the chat to finish");
      assert(!await panel.locator(".ki-question,.wb-notice-error").count(),"Chat paused for input or an error");
      if (test.final && await pick.count()) {
        trace.remainingMs = Math.max(0,deadline-Date.now());
        break;
      }
      await panel.waitForTimeout(150);
    }
    // The picker unlocks before the panel finishes animating the last reply.
    // Wait for the requested evidence in the visible answer itself.
    if (task.presentation) {
      const requests=trace.requests;
      await verifyPresentation(panel,task,trace,deadline);
      signal.throwIfAborted();
      assert.equal(trace.requests,requests,"A local edit or reload triggered another model call");
      checkResult(task,trace);
      trace.passed=true;
      return;
    }
    await captureAnswer(panel,task,trace,deadline);
    assert.equal(await panel.locator(".ki-native-dialog").count(),0,"Dialog still open");
    checkResult(task,trace);
    // Read the actual page only after it resumed. An open native prompt
    // would block page.evaluate even when the model has already stopped.
    if (!catalog) assert.deepEqual(await page.evaluate(() => window.state),trace.page);
    trace.passed = true;
  } finally {
    abort.abort();
    server.close();
    server.closeAllConnections();
    await ctx?.close();
  }
}

async function main() {
  const {values:opts} = parseArgs({options:{
    model:{type:"string",default:"openai/gpt-4.1-mini"},case:{type:"string",default:"join"},
    profile:{type:"string",default:"default"},report:{type:"string"},help:{type:"boolean"},dist:{type:"boolean"}
  }});
  if (opts.help) return console.log("Paid live test with OPENROUTER_API_KEY. Run node tools/picker/live-chat.cjs [--dist] [--model provider/id] [--case "+Object.keys(scenarios).join("|")+"|all] [--profile default|bugbounty] [--report new-file.json]");
  assert(opts.case==="all" || Object.hasOwn(scenarios,opts.case),"Unknown case. See --help");
  assert(["default","bugbounty"].includes(opts.profile),"Unknown profile. See --help");
  const local = path.join(root,".env.local");
  const key = process.env.OPENROUTER_API_KEY || (fs.existsSync(local) && parseEnv(fs.readFileSync(local,"utf8")).OPENROUTER_API_KEY);
  assert(key,"Set OPENROUTER_API_KEY in the environment or ignored .env.local");
  const extension = opts.dist ? path.join(root,"dist") : root;
  const build = require(path.join(extension,"pages/build.json")).id;
  assert.equal(require("./build-inventory.cjs")(extension).build.id,build,"Run npm run build first");
  const available=Object.keys(scenarios).filter(name=>opts.profile==="default" || scenarios[name].dialogs);
  const cases = opts.case==="all" ? available : [opts.case];
  assert(cases.every(name=>available.includes(name)),"Document, table and catalog cases require the Default profile");
  const results = [];
  if (opts.report) fs.writeFileSync(opts.report,"[]\n",{flag:"wx"});
  for (const name of cases) {
    const trace = {case:name,model:opts.model,profile:opts.profile,build,requests:0,opens:[],calls:[],blockedRepeats:0,passed:false};
    results.push(trace);
    console.log(name,opts.model,opts.profile);
    trace.target = opts.dist ? "dist" : "checkout";
    try { await run(trace,key,extension); }
    catch (error) {
      trace.error = error.message.replaceAll(key,"[redacted]");
      console.error(trace.error);
      process.exitCode = 1;
    }
    console.log(trace.passed ? "PASS" : "FAIL",trace.chrome,trace.tools?.length,"tools,",trace.requests,"requests,",trace.blockedRepeats,"blocked repeats, USD",trace.costUSD ?? "unknown");
    if (opts.report) fs.writeFileSync(opts.report,JSON.stringify(results,null,2).replaceAll(key,"[redacted]")+"\n");
  }
}

module.exports = {captureAnswer,parseStream,checkResult,scenarios,selectTools,validateCall};
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode=1; });
