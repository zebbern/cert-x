const test=require('node:test'),assert=require('node:assert/strict');
const {kiBrowserResult, createBrowserResultFormatter}=require("../../../background/browser/results.mjs");
test('CDP screenshots enter the existing image formatter for all supported formats',()=>{
 for(const [format,mime] of [['png','image/png'],['jpeg','image/jpeg'],['webp','image/webp']]){
  const raw={data:'image-bytes'},args={method:'Page.captureScreenshot',params:{format,clip:{width:80,height:60}}};
  const result=kiBrowserResult('cdp',args,raw);
  assert.equal(result.mimeType,mime);assert.equal(result.data,raw.data);assert.equal(result.format,format);assert.equal(raw.mimeType,undefined);
 }
 assert.equal(kiBrowserResult('cdp',{method:'Page.captureScreenshot'},{data:'x'}).mimeType,'image/png');
});
test('non-image CDP data and other tool contracts stay unchanged; empty captures fail explicitly',()=>{
 const raw={data:'protocol-data'};assert.equal(kiBrowserResult('cdp',{method:'IO.read'},raw),raw);assert.equal(kiBrowserResult('screenshot',{},raw),raw);
 assert.throws(()=>kiBrowserResult('cdp',{method:'Page.captureScreenshot'},{}),/no image/);
});
test('PDF results become owned Outputs metadata without embedding binary text',async()=>{
 const stored=[];const formatResult=createBrowserResultFormatter({saveOutput:async(session,item)=>{stored.push({session,item});return {id:'pdf-id',...item};}});
 const data=Buffer.from('%PDF-1.4\nfixture').toString('base64');
 const result=await formatResult('cdp',{method:'Page.printToPDF'},{data},'chat');
 assert.equal(result.outputId,'pdf-id');assert.equal(result.data,undefined);assert.equal(result.bytes,16);assert.equal(stored[0].session,'chat');assert.equal(stored[0].item.data,data);
 const stream={stream:'io-handle',data:''};assert.equal(await formatResult('cdp',{method:'Page.printToPDF'},stream,'chat'),stream);
 await assert.rejects(formatResult('cdp',{method:'Page.printToPDF'},{data:'QUFBQQ=='},'chat'),/invalid data/);assert.equal(stored.length,1);
});
test('form snapshots pass through without advertising an extra model or action',async()=>{
  const formatResult=createBrowserResultFormatter({});
  const form={url:'https://a.test/',tree_text:'- textbox "Book" [ref=e1]'};
  assert.deepEqual(await formatResult('snapshot',{},form,'chat'),form);
});
