import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../../../security/ptk/offscreen/runtime_offscreen.js',import.meta.url),'utf8').replace(/^import .*\r?\n/gm,'');
function listener(){let onConnect;const context=vm.createContext({chrome:{runtime:{id:'extension',getURL:p=>'chrome-extension://extension/'+p,onConnect:{addListener:fn=>onConnect=fn},onMessage:{addListener(){}},sendMessage(){}}},Worker:class {postMessage(){}},sanitizeOneTimeDastProgressMessage:x=>x,DAST_RUNTIME_MESSAGE:{}});vm.runInContext(source,context);return onConnect;}
test('offscreen DAST listener ignores unrelated sidepanel/model/tool ports',()=>{const connect=listener();for(const name of ['sidepanel-mirror','cert-x-model-stream','mcp','']){let closed=false;connect({name,disconnect(){closed=true;}});assert.equal(closed,false,name);}});
test('offscreen DAST listener rejects an untrusted DAST controller only',()=>{const connect=listener();let closed=false;connect({name:'ptk_dast_runtime_v1',sender:{id:'foreign'},disconnect(){closed=true;}});assert.equal(closed,true);});

// Chrome ignores a Promise returned to onMessage before 148, so the utility answers through the callback.
const utility=fs.readFileSync(new URL('../../../security/ptk/offscreen/utility_runtime.js',import.meta.url),'utf8').replace(/^import .*\r?\n/gm,'');
function utilityListener(){let onMessage;vm.runInContext(utility,vm.createContext({chrome:{runtime:{id:'extension',getURL:p=>'chrome-extension://extension/'+p,onMessage:{addListener:fn=>onMessage=fn},sendMessage(){}}},AbortController,renderSecurityReport:()=> 'report',ptk_portscanner:{prototype:{}}}));return onMessage;}
test('offscreen utility answers the background through the callback',async()=>{
  const onMessage=utilityListener(),replies=[],background={id:'extension',url:'chrome-extension://extension/background/entry.js'};
  assert.equal(onMessage({channel:'CERT_X_SECURITY_DOM',action:'ping'},background,value=>replies.push(value)),true);
  assert.equal(onMessage({channel:'CERT_X_SECURITY_DOM',action:'ping'},{...background,id:'foreign'},value=>replies.push(value)),true);
  assert.equal(onMessage({channel:'KI_SECURITY'},background,()=>assert.fail('unrelated channels are not answered')),undefined);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(JSON.stringify(replies),JSON.stringify([{ok:true,pong:true},{ok:false,error:'untrusted_dom_controller'}]));
});
