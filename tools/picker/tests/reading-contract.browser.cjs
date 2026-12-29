// Local documentation fixture. Run the built reader and registry using only
// a synthetic document and tab records. No live tabs, controller or providers.
const assert = require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA,"npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const worker=fs.readFileSync(path.join(__dirname,"../../../background/background.js"),"utf8");
function part(start,end) {
  const from=worker.indexOf(start),to=worker.indexOf(end,from+start.length);
  assert.ok(from>=0&&to>from,start);
  return worker.slice(from,to);
}
async function check(page) {
  const origin="https://manual.invalid/";
  await page.route("**/*",r=>r.request().url()===origin? r.fulfill({contentType:"text/html",body:
    "<!doctype html><title>Welcome</title><article><h1>Introduction</h1><p>Welcome to the reading club.</p></article>"}):r.abort());
  await page.goto(origin);
  const id=699994314, other=699994311;
  const binding={sessionName:"book",primaryTabId:other};
  const open=new Set([id,other]);
  const target = n=>open.has(n)?{id:n,url:page.url()}:null;
  let clicks=0,lookups=0;
  const pP = {
    read_page:{parameters:{properties:{tab:{type:"number"}}}},
    click:{parameters:{properties:{selector:{type:"string"},tab:{type:"number"}},required:["selector"]}},
    navigate:{parameters:{properties:{tab:{type:"number"}}}}
  };
  const mP={
    navigate:{execute:async()=>({success:true,tabId:id})},
    click:{execute:async args=>{
      assert.equal(args.selector,"@e31000034");
      assert.equal(args._tabId,other);
      clicks++;
      return {success:true};
    }},
  };
  const empty=()=>[], noop=()=>{};
  const sandbox=vm.createContext({
    URL, pP,mP,kiPresentationTools:()=>[{}],kiPolicyTools:t=>t,kiMcpToolDefs:empty,
    kiNativeToolDefs:empty,kiProductTools:empty,kiGraphToolDefs:empty,kiSecurityToolDefs:empty,
    iP:60000,KI_POLICY_CONTEXT:Symbol(),kiPolicyRecheck:noop,TP:noop,EP:noop,
    Tt:()=>{lookups++;return binding;},Lt:async()=>[other],gP:new Map(),_P:new Map(),
    hP:async()=>target(other),chrome:{tabs:{get:async n=>target(n)}},wP:noop,HN:()=>false,
    T:noop,Da:noop,SP:()=>false,zt:noop,CP:new Set(),Et:(_,n)=>{binding.primaryTabId=n;},
    kiBrowserAgentResult:async(name,args,value)=>value,DP:async value=>({output:JSON.stringify(value)}),
    D:async n=>target(n),wbExpandClosed:noop,
    E:async(n,method,{expression})=>{
      assert.equal(n,id);
      assert.equal(method,"Runtime.evaluate");
      return {result:{value:await page.evaluate(expression)}};
    }
  });
  vm.runInContext([
    part("function kiDialogError(","function g(e){return u.get(e)}"),
    part("function kiTabIssue(","function kP("),
    part("function kP(","function AP("),part("function BP(","function VP("),
    part("var Pr={maxChars:","async function Rr("),
    part("var zr=class","async readPdfFrame")+"}",
  ].join("\n"),sandbox);
  // Use the reader's default document scroller on this one-screen page.
  sandbox.kr = function(){return document.documentElement;};
  mP.read_page=new sandbox.zr();
  const tools=sandbox.BP("book");
  const run=(name,input)=>tools.find(t=>t.name===name).resolveExecution(input).execute({signal:new AbortController().signal});
  for(const bad of ["699994314",0,1.5,2147483648]){
    const result=await run("read_page",{tab:bad});
    assert.equal(result.isError,true);
    assert.ok(result.output.includes(JSON.stringify(bad))&&result.output.includes(typeof bad));
  }
  assert.equal(lookups,0);
  const ok=async(name,input)=>{
    const r=await run(name,input);assert.ok(!r.isError,r.output);return JSON.parse(r.output);
  };
  assert.equal((await ok("click",{ref:"@e31000034",tab:other})).success,true);
  assert.equal((await run("click",{ref:"@e31000034",selector:"button",tab:other})).isError,true);
  assert.equal(clicks,1);
  const next=await ok("navigate",{url:origin,newTab:true});
  const read=()=>ok("read_page",{tab:next.tabId});
  const first=await read();
  assert.match(first.text,/Introduction/);
  assert.equal(first.complete,true);
  assert.equal(first.freshness,undefined);
  await page.evaluate(()=>{
    history.pushState({},"","/club/");
    document.title="Club times";
  });
  const prior=await read();
  assert.match(prior.text,/Introduction/);
  assert.equal(prior.freshness,"unverified");
  assert.match(prior.note,/same document/);
  await page.evaluate(()=>{
    document.querySelector("article").setAttribute("aria-busy","true");
    setTimeout(()=>{
      document.querySelector("article").innerHTML="<h1>Meetings</h1><p>Saturday at noon</p>";
      document.querySelector("article").removeAttribute("aria-busy");
    },250);
  });
  const moving=await read();
  assert.equal(moving.freshness,"changing");
  assert.equal(moving.complete,false);
  await page.getByText("Meetings").waitFor();
  const stable=await read();
  assert.match(stable.text,/Saturday at noon/);
  assert.doesNotMatch(stable.text,/Introduction/);
  assert.equal(stable.complete,true);
  open.delete(id);
  const closed=await run("read_page",{tab:id});
  assert.equal(closed.isError,true);
  assert.match(closed.output,/no longer available.*list_tabs/);
  assert.doesNotMatch(closed.output,/integer/);
  binding.primaryTabId=other;
  assert.match((await run("read_page",{tab:id})).output,/not part of this session.*list_tabs/);
  console.log("Numeric IDs, simulated immediate navigation, closed tabs, single explicit reference and old/changing/current article states passed.");
}
(async()=>{
  const b=await chromium.launch({executablePath:require("../../chromium-path.cjs"),headless:true,args:["--host-resolver-rules=MAP * ~NOTFOUND"]});
  try{await check(await b.newPage());}finally{await b.close();}
})().catch(e=>{console.error(e.stack?.slice(-860));process.exitCode=1;});
