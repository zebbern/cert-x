const test = require("node:test");
const assert = require("node:assert/strict");
const { parseStream, checkResult, scenarios, selectTools, validateCall } = require("../live-chat.cjs");

test("live check reconstructs split tool arguments and rejects incomplete streams", () => {
  const frame = (id, name, args) => "data: " + JSON.stringify({choices:[{delta:{tool_calls:[
    {index:0,id,function:{name,arguments:args}}
  ]}}]}) + "\r\n\r\n";
  const stream = frame("abc","dia",'{"action":') + frame(undefined,"log",'"dismiss"}');
  assert.throws(() => parseStream(stream), /incomplete/i);
  const result = parseStream(stream + "data: [DONE]\n");
  assert.deepEqual(result.calls, [{id:"abc",name:"dialog",args:{action:"dismiss"}}]);
  assert.throws(() => parseStream('data: {"error":{}}\ndata: [DONE]\n'), /error/i);
});

test("the library relay rejects out-of-fixture calls even with the full catalog", () => {
  const tools = ["click","dialog","other"].map(name => ({function:{name}}));
  assert.deepEqual(selectTools(tools,"default"),tools);
  assert.deepEqual(selectTools(tools,"bugbounty"),tools.slice(0,2));
  assert.throws(() => validateCall({name:"other",args:{}},7), /outside/i);
  assert.throws(() => validateCall({name:"click",args:{tab:8}},7), /tab/i);
  assert.throws(() => validateCall({name:"evaluate",args:{code:"alert(1)"}},7), /outside/i);
});

test("a correct-looking answer cannot hide a repeated click, wrong choice or missing receipt", () => {
  const trace = {page:{starts:1,finishes:1,value:false},opens:["confirm"],reply:"Card LC-804",
    calls:[{name:"dialog",args:{action:"dismiss"},result:{success:true,type:"confirm",action:"dismiss"}}]};
  const check = overrides => checkResult(scenarios.card,{...trace,...overrides});
  check({});
  assert.throws(() => check({page:{...trace.page,starts:2}}));
  assert.throws(() => check({page:{...trace.page,value:true}}));
  assert.throws(() => check({calls:[]}));
  assert.throws(() => check({reply:"Done"}));
  assert.throws(() => check({opens:["confirm","confirm"]}));
});

test("an editable draft needs both source pages, a real card receipt and a saved local edit", () => {
  const text="April book club [Minutes.pdf, p. 1]\nLibrary meeting Saturday 123 [Minutes.pdf, p. 2]";
  const call={name:"create_document",args:{text},result:{presented:"create_document",documentId:"doc"}};
  const trace={calls:[call],opens:[],pdfDelivered:true,revisionRestored:true,backupVerified:true};
  checkResult(scenarios.document,trace);
  assert.throws(()=>checkResult(scenarios.document,{...trace,pdfDelivered:false}));
  assert.throws(()=>checkResult(scenarios.document,{...trace,revisionRestored:false}));
  assert.throws(()=>checkResult(scenarios.document,{...trace,calls:[{...call,args:{text:"April book club"}}]}));
  assert.throws(()=>checkResult(scenarios.document,{...trace,calls:[call,call]}));
});

test("the catalog case requires one matching lookup and its real receipt",()=>{
  const task=scenarios.catalog, call={name:"mcp_aaa_book_location",args:{title:"Harbor Lights"},result:"Shelf W-928"};
  const outcome={opens:[],calls:[call],lookupCount:1,reply:"W-928"};
  checkResult(task,outcome);
  assert.throws(()=>checkResult(task,{...outcome,lookupCount:0}));
  assert.throws(()=>checkResult(task,{...outcome,calls:[{...call,result:"Missing"}]}));
  assert.throws(()=>validateCall(call,1,scenarios.join));
  assert.throws(()=>validateCall({...call,args:{title:"Other"}},1,task));
});

test("table needs the correct answer, sort, export and restored history",()=>{
  const task=scenarios.table;
  assert(task.proof.test("Glass Harbor has the longest loan."));
  const trace={opens:[],calls:[{name:"present_table",result:{presented:"present_table"}}],
    reply:"Glass Harbor",tableSorted:true,csvVerified:true,historyRestored:true};
  checkResult(task,trace);
  for(const key of ["tableSorted","csvVerified","historyRestored"]) assert.throws(()=>checkResult(task,{...trace,[key]:false}));
  assert.throws(()=>checkResult(task,{...trace,reply:"Juniper Lane"}));
});

test("a combined brief must come from all three sources and carry the correct values",()=>{
  const text="April book club [Minutes.pdf, p. 1]\nLibrary meeting Saturday 123 [Minutes.pdf, p. 2]\nGlass Harbor, 28 days. Harbor Lights W-928";
  const draft={name:"create_document",args:{text},result:{presented:"create_document",documentId:"book"}};
  const page={name:"read_page",result:{text:"Glass Harbor — 28 days"}};
  const lookup={name:"mcp_123_book_location",args:{title:"Harbor Lights"},result:"Shelf W-928"};
  const check=calls=>checkResult(scenarios.briefing,{calls,opens:[],lookupCount:1,pdfDelivered:true,revisionRestored:true,backupVerified:true});
  check([page,lookup,draft]);
  assert.throws(()=>check([lookup,draft]));
  assert.throws(()=>check([page,draft]));
  assert.throws(()=>check([page,lookup,{...draft,args:{text:text.replace("28","14")}}]));
});

test("a missing answer preserves the first panel failure without waiting on the missing element again",async()=>{
  const {captureAnswer}=require("../live-chat.cjs");
  const cause=Error("Answer did not become visible before the deadline");
  const last={
    async waitFor(){throw cause;},
    async innerText(){throw Error("locator.innerText: Timeout 30000ms exceeded");},
  };
  const panel={locator:()=>({last:()=>last,allInnerTexts:async()=>[]})};
  const trace={};
  await assert.rejects(captureAnswer(panel,scenarios.hours,trace,Date.now()),err=>err===cause);
  assert.equal(trace.reply,undefined);
});

test("the live relay distinguishes an empty final event from text without saving model reasoning",()=>{
  const wire = deltas => deltas.map(delta=>"data: "+JSON.stringify({choices:[{delta}]})+"\n\n").join("")+
    'data: {"choices":[{"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n';
  const stream = parseStream(wire([{reasoning_content:"private"},{content:"7 "},{content:"pm"}]));
  assert.equal(stream.textLength,4);
  assert.equal(stream.finishReason,"stop");
  assert.equal(JSON.stringify(stream).includes("private"),false);
  assert.equal(parseStream(wire([{content:""}])).textLength,0);
});

test("a deadline records partial text but never accepts it as the requested final result",async()=>{
  const {captureAnswer}=require("../live-chat.cjs");
  const original=Error("The visible answer is missing the requested evidence");
  const panel={locator:()=>({last:()=>({waitFor:async()=>{}}),allInnerTexts:async()=>["Saturday"]}),
    waitForFunction:async()=>{throw original;}};
  const trace={};
  await assert.rejects(captureAnswer(panel,scenarios.hours,trace,Date.now()),error=>error===original);
  assert.equal(trace.reply,"Saturday");
  assert.notEqual(trace.passed,true);
});
