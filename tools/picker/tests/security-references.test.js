// References in the security tools: runId "latest" is the chat's newest run, the
// source run of an evidence package or a candidate action, left out, is the chat's
// only run, a run-reference error lists the chat's runs, and a start refused because
// an engine is busy names the chat's running scan instead of saying only "stop it or wait".
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
async function fixture(runs,startError,executeError){
 const calls=[],service={operationSchemas:{},describe:async()=>({version:'10.0.0'}),handle:async(op,args,context)=>{calls.push({op,args:JSON.parse(JSON.stringify(args||{}))});if(op==='runs')return{runs:runs.filter(run=>run.owner===context.owner).map(({owner,...run})=>run)};if(op==='start'&&startError)throw startError;if(op==='execute'&&executeError)throw executeError;return{op,runId:args?.runId}}};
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
 assert.deepEqual(f.calls,[{op:'runs',args:{limit:2}},{op:'status',args:{runId:'run-2'}}],'the service is asked once for the newest runs, then called with the newest id');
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

test('an evidence package with no source run takes the chat’s only run; with several, the service names the choice',async()=>{
 const f=await fixture([{runId:'run-1',owner:'chat',state:'cancelled',engines:['DAST']}]);
 await f.context.kiSecurityOperate('execute',{capability:'evidencePackage',arguments:{action:'create',replayRunIds:['r1']}},'chat');
 assert.deepEqual(f.calls,[{op:'runs',args:{limit:2}},{op:'execute',args:{capability:'evidencePackage',arguments:{action:'create',replayRunIds:['r1'],runId:'run-1'}}}]);
 const g=await fixture(runs);
 await g.context.kiSecurityOperate('execute',{capability:'evidencePackage',arguments:{action:'create',replayRunIds:['r1']}},'chat');
 assert.equal(Object.hasOwn(g.calls.at(-1).args.arguments,'runId'),false,'two runs are a choice, left to the service');
 const h=await fixture(runs);
 await h.context.kiSecurityOperate('execute',{capability:'candidate',arguments:{action:'get',runId:'latest'}},'chat');
 assert.equal(h.calls.at(-1).args.arguments.runId,'run-2');
 const named=await fixture(runs);
 await named.context.kiSecurityOperate('execute',{capability:'candidate',arguments:{action:'get',runId:'run-1'}},'chat');
 assert.deepEqual(named.calls.map(c=>c.op),['execute'],'a runId given outright is not looked up');
});

test('a run-reference error carries this chat’s runs as the service knows them',async()=>{
 const f=await fixture(runs,null,Object.assign(Error('This security run does not belong to this chat. Use the public runId returned by security_start_scan.'),{code:'run_reference_unavailable'}));
 const tool=f.context.kiSecurityToolDefs('chat').find(tool=>tool.name==='security_evidence_package');
 const result=await tool.resolveExecution({arguments:{action:'create',runId:'missing'}}).execute({signal:new AbortController().signal,toolCallId:'call'});
 assert.equal(result.isError,true);
 assert.deepEqual(JSON.parse(result.output).runs.map(run=>run.runId),['run-2','run-1']);
});

test('an error that only mentions replayRunIds is no run reference and carries no list of runs',async()=>{
 const f=await fixture(runs,null,Error('A finding package needs this field before it can be created:\n- replayRunIds: the runIds returned by security_replay_request, in the order that proves the finding.\nNo package was created.'));
 const tool=f.context.kiSecurityToolDefs('chat').find(tool=>tool.name==='security_evidence_package');
 const result=await tool.resolveExecution({arguments:{action:'create',runId:'run-1'}}).execute({signal:new AbortController().signal,toolCallId:'call'});
 assert.equal(result.isError,true);assert.equal(Object.hasOwn(JSON.parse(result.output),'runs'),false);
 assert.equal(f.calls.some(c=>c.op==='runs'),false);
});
