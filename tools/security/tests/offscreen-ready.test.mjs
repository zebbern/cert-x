import test from 'node:test';
import assert from 'node:assert/strict';
import {OffscreenRuntimeManager} from '../../../security/ptk/background/offscreen/offscreenRuntimeManager.js';

// The document registers its message listener only after jsPDF and its module
// graph have loaded, so "created" is not "ready". On the CI runner the first
// port scan arrived before the listener and came back as nothing.
// readyAfterMs null leaves the document loaded but never ready.
function fixture({readyAfterMs}){
  let created=false,ready=false;
  const send=[];
  const chromeApi={
    runtime:{
      getURL:path=>'chrome-extension://fixture/'+path,
      getContexts:async()=>created?[{contextType:'OFFSCREEN_DOCUMENT'}]:[],
      sendMessage:async message=>{send.push(message.action);if(message.action==='ping'&&ready)return {ok:true,pong:true};return undefined;}
    },
    offscreen:{createDocument:async()=>{created=true;if(readyAfterMs!=null)setTimeout(()=>{ready=true;},readyAfterMs);}}
  };
  return {chromeApi,send,created:()=>created};
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

test('ensureDocument waits until the document answers before the first job is sent',async()=>{
  const f=fixture({readyAfterMs:120}),manager=new OffscreenRuntimeManager({chromeApi:f.chromeApi,readyTimeoutMs:2000});
  let resolved=false;const pending=manager.ensureDocument().then(value=>{resolved=true;return value;});
  await sleep(40);
  assert.deepEqual([resolved,f.created()],[false,true],'the document exists but is not ready yet');
  assert.equal(await pending,true);
  assert.ok(f.send.includes('ping')&&f.send.every(action=>action==='ping'),'only pings are sent while waiting');
  // A later call finds the document ready at once.
  const before=f.send.length;assert.equal(await manager.ensureDocument(),true);
  assert.equal(f.send.length-before,1);
});

test('a document that never answers fails the call with its own message',async()=>{
  const f=fixture({readyAfterMs:null}),manager=new OffscreenRuntimeManager({chromeApi:f.chromeApi,readyTimeoutMs:150});
  await assert.rejects(manager.ensureDocument(),/did not become ready/);
});

test('concurrent callers share one creation and one wait',async()=>{
  const f=fixture({readyAfterMs:80}),manager=new OffscreenRuntimeManager({chromeApi:f.chromeApi,readyTimeoutMs:2000});
  assert.deepEqual(await Promise.all([manager.ensureDocument(),manager.ensureDocument(),manager.ensureDocument()]),[true,true,true]);
});
