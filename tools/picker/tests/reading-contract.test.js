const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=path.resolve(__dirname,"../src/ki-reading-contract.js");
function fixture() {
  const scope=vm.createContext({URL});
  if(fs.existsSync(source))vm.runInContext(fs.readFileSync(source,"utf8"),scope);
  return scope;
}

test("the reported numeric tab IDs survive validation, but quoted, null and fractional IDs are distinct",()=>{
  const {kiTabIssue}=fixture();
  for(const id of [1,699994314,699994311,2147483647])assert.equal(kiTabIssue(id),null);
  for(const [id,type] of [["699994314","string"],[null,"null"],[-1,"number"],[2.1,"number"],[0,"number"],[2147483648,"number"],[false,"boolean"]]){
    const reason=kiTabIssue(id);
    assert.ok(reason.includes(type),reason);
    assert.ok(reason.includes(JSON.stringify(id)),reason);
  }
  assert.match(kiTabIssue("699994314"),/"tab":699994314/);
});

test("the advertised tab input matches the validator and does not mutate the underlying schema",()=>{
  const {kiChatReaderContract}=fixture();
  const tab={type:"number",description:"Use the returned ID."};
  const def={name:"read_page",parameters:{properties:{tab}}};
  const typed=kiChatReaderContract(def);
  assert.deepEqual({...typed.parameters.properties.tab},{...tab,type:"integer",minimum:1,maximum:2147483647});
  assert.deepEqual(tab,{type:"number",description:"Use the returned ID."});
});

test("only a literal snapshot reference can stand in for a selector, with no guessing between conflicting targets",async()=>{
  const {kiChatReaderContract}=fixture();
  const calls=[];
  function fake(name,properties={selector:{type:"string"}}){
    return {name,parameters:{properties,required:["selector"]},resolveExecution(args){
      calls.push(args);
      return {approvalRule:"allow",async execute(){return {output:JSON.stringify(args)}}};
    }};
  }
  for(const name of ["click","mouse_click","hover","fill","select_option","scroll"]){
    const raw=fake(name),tool=kiChatReaderContract(raw);
    const args={tab:699994311,ref:"@e31000034"};
    const ok=await tool.resolveExecution(args).execute();
    assert.deepEqual(JSON.parse(ok.output),{tab:699994311,selector:args.ref});
    assert.ok(!("selector" in args));
    assert.equal(raw.parameters.properties.ref,undefined);
    const count=calls.length;
    for(const bad of [{ref:"x"},{ref:17},{ref:"@e31",selector:"@e32"},{ref:"@e31",target:"button"},{ref:"@e31",selector:""}]){
      const result=await tool.resolveExecution(bad).execute();
      assert.equal(result.isError,true);
      assert.match(result.output,/selector/);
    }
    assert.equal(calls.length,count);
    await tool.resolveExecution({selector:"#info"}).execute();
    assert.equal(calls.at(-1).selector,"#info");
  }
  for(const name of ["snapshot","wait","other"]){
    const raw=fake(name);
    assert.equal(kiChatReaderContract(raw),raw);
  }
});

test("plain text can include a visible button label without revealing its role",async()=>{
  const {kiCheckPageRead}=fixture();
  const button={innerText:"Join the reading club",checkVisibility:()=>true};
  const env=vm.createContext({URL,location:{href:"https://example.org/library"},
    performance:{getEntriesByType:()=>[]},document:{querySelector:sel=>sel.startsWith("button")?button:null}});
  const read=vm.runInContext("("+kiCheckPageRead.toString()+")",env);
  const value={text:"Library demo\nJoin the reading club",complete:true};
  const result=await read(()=>value);
  assert.equal(result.text,value.text);
  assert.equal(result.buttonLabel,button.innerText);
  assert.equal((await read(()=>({text:"Library demo"}))).buttonLabel,undefined);
  button.checkVisibility=()=>false;
  assert.equal((await read(()=>value)).buttonLabel,undefined);
});

test("current URL and collected text can progress independently",async()=>{
  const {kiCheckPageRead,kiReadingStatus}=fixture();
  const url="https://example.org/docs/";
  let heading="Introduction",busy=false,href=url;
  const env=vm.createContext({URL,location:{get href(){return href;}},
    performance:{getEntriesByType:()=>[{name:url}]},
    document:{get title(){return heading;},querySelector:sel=>sel.includes("aria-busy")?busy?{}:null:{textContent:heading}}});
  const read=vm.runInContext("("+kiCheckPageRead.toString()+")",env);
  const normal=async()=>({text:"A short article",complete:true});
  assert.deepEqual({...await read(normal)},await normal());
  href=url+"#references";
  assert.deepEqual({...await read(normal)},await normal());
  href=url+"chapters/reading";
  const changed=await read(normal);
  assert.equal(changed.freshness,"unverified");
  assert.match(kiReadingStatus(changed).note,/same document/);
  const swapped=await read(async()=>{heading="Reading";return normal();});
  assert.equal(swapped.freshness,"changing");
  assert.equal(kiReadingStatus(swapped).complete,false);
  assert.match(kiReadingStatus({...swapped,note:"More pages remain"}).note,/More pages remain/);
  busy=true;
  assert.equal((await read(normal)).freshness,"changing");
  busy=false;
  href=url;
  const mid=await read(async()=>{href=url+"another";return normal();});
  assert.equal(mid.freshness,"changing");
});
