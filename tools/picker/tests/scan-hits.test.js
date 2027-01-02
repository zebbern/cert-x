// A scan's status and stop answers lead with what the scan found, and say what a waiting scan
// waits for. The counts by module never said whether a scan was worth reading: of sixteen
// benchmark hunts that started one, nine stopped it without reading its findings.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const plain=value=>JSON.parse(JSON.stringify(value));
const base='http://127.0.0.1:8080';
const finding=(n,classification)=>({id:'run-1::DAST::xss::xss_'+n,engine:'DAST',moduleId:'xss',title:'XSS - Probe '+n,severity:'high',confidence:78,classification,location:{url:base+'/search?q=hello%3Cscript%3Ealert('+n+')%3C%2Fscript%3E',method:'GET',param:'q',kind:'http'}});
// count candidate groups; status finds `count` candidates and three header notes.
async function fixture({count=7,withoutFindings=false}={}){
 const calls=[];
 const tiers={observed:[finding(0,'execution_observed')],candidates:[],informational:{'DAST:headers':3},counts:{}};
 for(let n=1;n<=count;n++)tiers.candidates.push({engine:'DAST',moduleId:'xss',ruleId:'xss_'+n,title:'XSS - Probe '+n,severity:'high',confidence:78,findings:[finding(n,'candidate')]});
 tiers.counts={observed:withoutFindings?0:1,candidates:withoutFindings?0:count,informational:withoutFindings?0:3};
 const found=withoutFindings?{observed:[],candidates:[],informational:{},counts:{observed:0,candidates:0,informational:0}}:tiers;
 const total=withoutFindings?0:count+4;
 const service={operationSchemas:{},describe:async()=>({version:'10.0.0'}),handle:async(op,args)=>{calls.push({op,args:plain(args||{})});
  if(op==='status')return{op,runId:'run-1',state:'running',engines:['DAST'],summary:{findingsCount:total,byModule:total?{xss:count}:{},countsBasis:'retained_findings'},coverage:{dast:{phase:withoutFindings?'scanning':'watching_for_activity'}}};
  if(op==='stop')return{op,runId:'run-1',state:'incomplete',engines:['DAST'],summary:{status:'completed',releaseStatus:'clean',stats:{findingsCount:total},findings:total,byModule:total?{xss:count}:{}} ,coverage:{dast:{phase:'done'}}};
  if(op==='findings')return{op,runId:'run-1',findings:[],total,tiers:found};
  return{op,runId:'run-1'};}};
 const event={addListener(){}},context=vm.createContext({console,URL,TextEncoder,AbortController,setTimeout,clearTimeout,KI_POLICY_CONTEXT:Symbol('policy'),kiWorkspaceOwner:x=>x,certXSecurity:service,chrome:{runtime:{onMessage:event,id:'fixture',getURL:x=>'chrome-extension://fixture/'+x},storage:{onChanged:event,local:{get:async()=>({})},session:{get:async()=>({})}}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../../../src/adapters/ki-security.js'),'utf8'),context);
 context.kiSecurityContext=async()=>({owner:'chat',scope:{origins:[base]}});
 const status=args=>context.kiSecurityOperate('status',args||{runId:'run-1'},'chat'),stop=()=>context.kiSecurityOperate('stop',{runId:'run-1'},'chat');
 return {context,calls,status,stop};
}

test('a status answer leads with the scan\'s hits and says what a waiting scan waits for',async()=>{
 const f=await fixture(),result=await f.status();
 assert.deepEqual(f.calls,[{op:'status',args:{runId:'run-1'}},{op:'findings',args:{runId:'run-1'}}],'the findings are read once, for this run');
 const shown=plain(f.context.kiSecurityAgentResult('status',{},result));
 assert.deepEqual(Object.keys(shown).slice(0,4),['runId','kind','state','hits'],'the hits come before the counts');
 assert.deepEqual(shown.hits.counts,{observed:1,candidates:7,informational:3});
 assert.deepEqual(shown.hits.observed,[{id:'run-1::DAST::xss::xss_0',engine:'DAST',moduleId:'xss',title:'XSS - Probe 0',severity:'high',location:{url:base+'/search',method:'GET',param:'q'}}],'the route without its payload: the id carries the exact request');
 assert.equal(shown.hits.candidates.length,5);
 assert.deepEqual(plain(shown.hits.candidates[0]),{engine:'DAST',moduleId:'xss',title:'XSS - Probe 1',severity:'high',confidence:78,count:1,location:{url:base+'/search',method:'GET',param:'q'},id:'run-1::DAST::xss::xss_1'});
 assert.deepEqual(plain(shown.hits.otherCandidates),{'DAST:xss:xss_6':1,'DAST:xss:xss_7':1},'the rest are counted, by group');
 assert.deepEqual(plain(shown.hits.informational),{'DAST:headers':3});
 assert.match(shown.detailHint,/hits are what the scan found so far.*security_candidates reproduces one\./);
 assert.match(shown.detailHint,/It is waiting for that now\./);
 assert.match(shown.detailHint,/Each replay is handed to the running scan\./);
});

test('a stop answer leads with them too: a stopped scan keeps its count under stats',async()=>{
 const f=await fixture(),result=await f.stop();
 assert.deepEqual(f.calls.map(call=>call.op),['stop','findings']);
 const shown=plain(f.context.kiSecurityAgentResult('stop',{},result));
 assert.deepEqual([shown.state,Object.keys(shown)[3],shown.hits.counts],['incomplete','hits',{observed:1,candidates:7,informational:3}]);
 assert.doesNotMatch(shown.detailHint,/waiting for that now/,'a stopped scan waits for nothing');
});

test('a scan that found nothing costs no findings read, and a start says where replays go',async()=>{
 const f=await fixture({withoutFindings:true});
 const result=await f.status();
 assert.deepEqual(f.calls.map(call=>call.op),['status']);
 const shown=plain(f.context.kiSecurityAgentResult('status',{},result));
 assert.equal('hits' in shown,false);assert.doesNotMatch(shown.detailHint,/hits are what the scan found/);
 assert.doesNotMatch(shown.detailHint,/Each replay is handed/,'said at the start and again when the scan waits, not on every read while it scans');
 const start=plain(f.context.kiSecurityAgentResult('start',{},{runId:'run-2',state:'starting',engines:['DAST'],coverage:{dast:{}}}));
 assert.match(start.detailHint,/Each replay is handed to the running scan\./);
 assert.doesNotMatch(start.detailHint,/waiting for that now/);
});
