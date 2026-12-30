const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const context=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../../../src/adapters/ki-provider-compat.js'),'utf8'),context);
test('ordinary browser chat preserves provider batching for every model and honours explicit settings',()=>{
 const chat=vm.createContext({kiCardDefinitions:[{name:"present_table"}]});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../../../src/adapters/ki-provider-compat.js'),'utf8'),chat);
 const names=['present_table','navigate','read_page'];
 const options=(model,keys=names,override={})=>chat.kiProviderToolOptions({
   model,tools:keys.map(name=>({type:"function",function:{name}})),...override
 });
 for(const model of ['openai/gpt-4.1-mini','gpt-4.1-mini','gpt-4.1-mini-2025-04-14',
   'xiaomi/mimo-v2.6-flash','openai/gpt-4.1','openai/gpt-4.1-nano','xiaomi/mimo-v2.6-pro','another/model']) {
   assert.equal(options(model).parallel_tool_calls,undefined);
   for (const pref of [true,false]) assert.equal(options(model,names,{parallel_tool_calls:pref}).parallel_tool_calls,pref);
 }
});
test('MiMo Flash asks for feedback between tool calls without changing other models or explicit preferences',()=>{
 const adjust=context.kiProviderToolOptions;
 for(const model of ['xiaomi/mimo-v2.6-flash','mimo-v2.6-flash','xiaomi/mimo-v2.6-flash-20260921'])assert.equal(adjust({model,tools:[{}]}).parallel_tool_calls,false);
 assert.equal(adjust({model:'other/model',tools:[{}]}).parallel_tool_calls,undefined);
 assert.equal(adjust({model:'xiaomi/mimo-v2.6-flash'}).parallel_tool_calls,undefined);
 assert.equal(adjust({model:'xiaomi/mimo-v2.6-flash',tools:[{}],parallel_tool_calls:true}).parallel_tool_calls,true);
});
