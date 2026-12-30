// Two references in the security tools: runId "latest" is the chat's newest
// run, and a start refused because an engine is busy names the chat's running
// scan instead of saying only "stop it or wait".
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
async function fixture(runs,startError){
 const calls=[],service={operationSchemas:{},describe:async()=>({version:'10.0.0'}),handle:async(op,args,context)=>{calls.push({op,args:JSON.parse(JSON.stringify(args||{}))});if(op==='runs')return{runs:runs.filter(run=>run.owner===context.owner).map(({owner,...run})=>run)};if(op==='start'&&startError)throw startError;return{op,runId:args?.runId}}};
 const event={addListener(){}},context=vm.createContext({console,URL,TextEncoder,AbortController,setTimeout,clearTimeout,KI_POLICY_CONTEXT:Symbol('policy'),kiWorkspaceOwner:x=>x,certXSecurity:service,chrome:{runtime:{onMessage:event,id:'fixture',getURL:x=>'chrome-extension://fixture/'+x},storage:{onChanged:event,local:{get:async()=>({})},session:{get:async()=>({})}}}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../../../src/adapters/ki-security.js'),'utf8'),context);
 // The start path's browser work is stubbed; what matters here is what reaches the service.
 context.kiSecurityContext=async()=>({owner:'chat',scope:{origins:['https://target.test']}});
 context.kiSecurityTargetArgs=args=>({...args});context.kiSecurityTargetTab=async()=>({id:7,url:'https://target.test/app'});context.kiSecurityScopeAllows=()=>true;context.kiSecuritySurfaceMap=async()=>({routes:[]});
 return {context,calls};
}
// As the service lists them: this chat's runs newest first.
const runs=[{runId:'run-2',owner:'chat',state:'running',engines:['DAST']},{runId:'run-1',owner:'chat',state:'completed',engines:['SAST']},{runId:'other',owner:'another-chat',state:'running',engines:['DAST']}];

test('runId "latest" is the chat’s newest run, for the operations that read or stop one',async()=>{
 const f=await fixture(runs);
 const status=await f.context.kiSecurityOperate('status',{runId:'latest'},'chat');
 assert.equal(status.runId,'run-2');
 assert.deepEqual(f.calls,[{op:'runs',args:{limit:1}},{op:'status',args:{runId:'run-2'}}],'the service is asked for the newest run once, then called with its id');
 const stop=await f.context.kiSecurityOperate('stop',{runId:'latest'},'chat');assert.equal(stop.runId,'run-2');
 const named=await f.context.kiSecurityOperate('findings',{runId:'run-1'},'chat');assert.equal(named.runId,'run-1');assert.equal(f.calls.filter(c=>c.op==='runs').length,2,'a runId given outright is not looked up');
});

test('without a run, "latest" says so and names the way forward',async()=>{
 const f=await fixture([]);
 await assert.rejects(f.context.kiSecurityOperate('status',{runId:'latest'},'chat'),error=>error.code==='no_security_run'&&/security_start_scan/.test(error.recovery));
});

test('a start refused on a busy engine names the chat’s running scan and points at waiting',async()=>{
 const f=await fixture(runs,Error('A selected engine is already running; stop it or wait for it to complete.'));
 await assert.rejects(f.context.kiSecurityOperate('start',{tabId:7,expectedOrigin:'https://target.test'},'chat'),error=>error.code==='engine_busy'&&error.retryable===true&&/runId run-2 \(running, DAST\)/.test(error.message)&&/security_scan_status and waitForIdle:true/.test(error.message)&&!/run-1|other/.test(error.message),'only this chat\'s running scans are named');
});

test('any other refused start is reported as the engine reported it',async()=>{
 const f=await fixture(runs,Error('Target is outside run scope.'));
 await assert.rejects(f.context.kiSecurityOperate('start',{tabId:7,expectedOrigin:'https://target.test'},'chat'),/^Error: Target is outside run scope\.$/);
 assert.equal(f.calls.some(c=>c.op==='runs'),false);
});
