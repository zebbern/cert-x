// Run the actual generated batch loop against controlled, local reading
// fixtures. Holding a promise open proves overlap without a timing threshold.
const {test}=require("node:test"), assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const worker=fs.readFileSync(path.resolve(__dirname,"../../../background/background.js"),"utf8");
function part(first,last){
  const i=worker.indexOf(first), j=worker.indexOf(last,i+1);
  assert.ok(i>=0&&j>i,first);
  return worker.slice(i,j);
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const urlA="https://library.invalid/spring",urlB="https://library.invalid/autumn";
const ok=value=>({output:JSON.stringify(value)});
function run(specs,handlers={},ordinary=true){
  const events=[],calls=[],abort=new AbortController(),started=[];
  const ctx=vm.createContext({URL,AbortController,AbortSignal,setTimeout,clearTimeout,GI:new Map(),kiSkips:new Map(),
    kiMark:async name=>{started.push(name);},kiGate:async()=>{},Mj:()=>false,jE:()=>false,ME:e=>e.message,
    kiContextFor:()=>({profile:{id:"default"},tools:{groups:{}}})});
  vm.runInContext([
    ...["ki-card-contract","ki-presentation-tools"].map(name=>
      fs.readFileSync(path.resolve(__dirname,"../src/"+name+".js"),"utf8")),
    part("function Oj()","function kj()"),
    part("var wM={","function kM("),
    part("function PM(e){return()=>null}","var uN="),
    part("function kiTabIssue(","function kP("),
  ].join("\n"),ctx);
  const tools=Object.keys(handlers).map(name=>{
    const tool={name,parameters:{properties:{tab:{type:"number"}}},resolveExecution(args){
      return {approvalRule:"allow",execute({toolCallId}){
        calls.push([name,args.tab??args.url,toolCallId]);
        return handlers[name](args,toolCallId);
      }};
    }};
    return ordinary?ctx.kiChatReaderContract(tool):tool;
  });
  if(ordinary) tools.push(...ctx.kiPresentationTools("main","trial"));
  const toolCalls=specs.map(([name,args],i)=>({id:"item"+i,name,arguments:JSON.stringify(args)}));
  const done=ctx.UM({tools,signal:abort.signal,dispatchEvent:async e=>{events.push(e);}},{toolCalls});
  const results=()=>events.filter(e=>e.type==="tool.result");
  return {calls,done,results,abort,started,answer:ctx.kiAnswerInChat};
}
test("independent cards start during a question and duplicate titles keep their distinct receipts",async()=>{
  const b=run([["ask_user",{question:"Which day?"}],["create_document",{title:"Club",text:"Morning"}],
    ["present_table",{title:"Prices",columns:["Price"],rows:[[8]]}],["create_document",{title:"Club",text:"Evening"}]]);
  await tick();
  assert.deepEqual(b.started,["ask_user","create_document","present_table","create_document"]);
  assert.equal(b.results().length,0,"No out-of-order provider feedback");
  assert.equal(b.answer({chat:"trial",call:"item0",answer:"Saturday"}).success,true);
  await b.done;
  const results=b.results();
  assert.deepEqual(results.map(r=>r.toolCallId),["item0","item1","item2","item3"]);
  const receipts=results.map(r=>JSON.parse(r.result.output));
  assert.equal(receipts[0].answer,"Saturday");
  assert.equal(receipts[2].presented,"present_table");
  assert.deepEqual([receipts[1].documentId,receipts[3].documentId],["item1","item3"]);
});
test("a dependent read waits for its own navigation while an independent explicit tab can finish",async()=>{
  const gate=Promise.withResolvers(), read=[];
  const batch=run([["navigate",{url:urlA,newTab:true}],["read_page",{}],["read_page",{tab:42}]],{
    navigate:()=>gate.promise,read_page:a=>{read.push(a.tab);return ok({text:a.tab===42?"Intro":"Spring"});}
  });
  await tick();
  const early=read.slice();
  gate.resolve(ok({success:true,tabId:87}));
  await batch.done;
  assert.deepEqual(early,[42]);
  assert.deepEqual(read,[42,87]);
  assert.deepEqual(batch.results().map(e=>e.toolCallId),["item0","item1","item2"]);
  assert.deepEqual(batch.results().slice(1).map(e=>JSON.parse(e.result.output).text),["Spring","Intro"]);
});
test("two articles resolve by URL in reverse completion order, once per original call",async()=>{
  const a=Promise.withResolvers(),b=Promise.withResolvers();
  const batch=run([["navigate",{url:urlA,newTab:true}],["navigate",{url:urlB,newTab:true}],
    ["read_page",{afterUrl:urlA}],["read_page",{afterUrl:urlB}]],{
    navigate:x=>x.url===urlA?a.promise:b.promise,read_page:x=>ok({tab:x.tab})
  });
  b.resolve(ok({success:true,tabId:66}));
  await tick();
  const early=batch.calls.slice();
  a.resolve(ok({success:true,tabId:75}));
  await batch.done;
  assert.deepEqual(early,[["navigate",urlA,"item0"],["navigate",urlB,"item1"],["read_page",66,"item3"]]);
  assert.deepEqual(batch.calls.at(-1),["read_page",75,"item2"]);
  assert.equal(batch.results().length,4);
});
test("interleaved open/read pairs require no URL hints and keep their own returned IDs",async()=>{
  const b=run([["navigate",{url:urlA,newTab:true}],["read_page",{}],
    ["navigate",{url:urlB,newTab:true}],["read_page",{}]],{
    navigate:x=>ok({success:true,tabId:x.url===urlA?13:19}),read_page:x=>ok({tab:x.tab})
  });
  await b.done;
  assert.deepEqual(b.results().filter(r=>r.toolCallId==="item1"||r.toolCallId==="item3")
    .map(r=>JSON.parse(r.result.output).tab),[13,19]);
});
test("a later navigation in the same tab invalidates a reference to its previous article",async()=>{
  const b=run([["navigate",{url:urlA,tab:9}],["navigate",{url:urlB,tab:9}],
    ["read_page",{afterUrl:urlA}],["read_page",{afterUrl:urlB}]],{
    navigate:()=>ok({success:true,tabId:9}),read_page:()=>ok("Autumn")
  });
  await b.done;
  assert.equal(b.results()[2].result.isError,true);
  assert.equal(JSON.parse(b.results()[3].result.output),"Autumn");
  assert.equal(b.calls.filter(x=>x[0]==="read_page").length,1);
});
test("an invalid, missing or failed navigation result never falls back to the previous page",async()=>{
  for(const bad of [{output:"not available",isError:true},ok({success:false,tabId:12}),ok({success:true}),ok({success:true,tabId:"12"})]){
    const b=run([["navigate",{url:urlA,newTab:true}],["read_page",{}]],{navigate:()=>bad,read_page:()=>ok("old")});
    await b.done;
    assert.equal(b.calls.length,1);
    assert.equal(b.results()[1].result.isError,true);
    assert.ok(JSON.parse(b.results()[1].result.output).recovery);
  }
});
test("an explicit tab stays explicit and its in-place navigation must finish first",async()=>{
  const gate=Promise.withResolvers();
  const b=run([["navigate",{url:urlA,tab:31}],["read_page",{tab:31}],["read_page",{tab:52}]],{
    navigate:()=>gate.promise,read_page:a=>ok(a.tab)
  });
  await tick();
  const early=b.calls.slice();
  gate.resolve(ok({success:true,tabId:31}));
  await b.done;
  assert.deepEqual(early,[["navigate",31,"item0"],["read_page",52,"item2"]]);
  assert.deepEqual(b.calls.at(-1),["read_page",31,"item1"]);
});
test("a different named tab is never silently redirected or reported as the newly opened article",async()=>{
  const b=run([["navigate",{url:urlA,newTab:true}],["read_page",{tab:43}],["read_page",{tab:99}]],{
    navigate:()=>ok({success:true,tabId:57}),read_page:a=>a.tab===43?ok({text:"Introduction",complete:true,note:"Old note"}):
      {isError:true,output:"Tab 99 is unavailable."}
  });
  await b.done;
  assert.deepEqual(b.calls.slice(1).map(x=>x[1]),[43,99]);
  const read=JSON.parse(b.results()[1].result.output);
  assert.equal(read.tabId,43);
  assert.equal(read.text,"Introduction");
  assert.match(read.note,/Old note/);
  assert.match(read.note,/new tab/);
  assert.equal(b.results()[2].result.isError,true);
  assert.match(b.results()[2].result.output,/unavailable.*tabId/);
});
test("ambiguous opens, missing matches or conflicting references fail without a speculative read",async()=>{
  for(const args of [{},{afterUrl:urlA},{afterUrl:urlB},{tab:21,afterUrl:urlA}]){
    const b=run([["navigate",{url:urlA,newTab:true}],["navigate",{url:urlA,newTab:true}],["read_page",args]],{
      navigate:(_,id)=>ok({success:true,tabId:id==="item0"?21:22}),read_page:()=>ok("wrong")
    });
    await b.done;
    assert.equal(b.calls.length,2);
    assert.equal(b.results().at(-1).result.isError,true);
  }
});
test("same-document reads serialize, different tabs overlap, and cancellation stops a waiting read",async()=>{
  const gate=Promise.withResolvers();
  const b=run([["read_page",{tab:11}],["read_page",{tab:11}],["read_page",{tab:22}]],{
    read_page:(_,id)=>id==="item0"?gate.promise:ok("done")
  });
  await tick();
  const early=b.calls.slice();
  b.abort.abort();
  gate.resolve(ok("done"));
  await b.done;
  assert.deepEqual(early,[["read_page",11,"item0"],["read_page",22,"item2"]]);
  assert.equal(b.calls.length,2);
  assert.equal(b.results()[1].result.isError,true);
});
test("unmarked tools retain the original execution ordering",async()=>{
  const gate=Promise.withResolvers();
  const b=run([["read_page",{tab:11}],["read_page",{tab:22}]],{
    read_page:(_,id)=>id==="item0"?gate.promise:ok("done")
  },false);
  await tick(); const count=b.calls.length;
  gate.resolve(ok("done"));await b.done;
  assert.equal(count,1);
  assert.equal(b.calls.length,2);
});
