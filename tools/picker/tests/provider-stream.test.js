const {test} = require("node:test");
const assert = require("node:assert/strict");

const connection={route:"chat-completions",baseUrl:"https://library.invalid/v1",
  model:"library/fiction",apiKey:"local-test",omitOutputCap:true};
const question = {role:"user",content:[{type:"text",text:"What time does the library open?"}],toolCalls:[]};
const ask = overrides => ({messages:[question],tools:[],...overrides});
function events(...parts) {
  return new Response(parts.map(p=>"data: "+(typeof p==="string"?p:JSON.stringify(p))+"\n\n").join(""),
    {headers:{"content-type":"text/event-stream"}});
}

test("Chat Completions streams text, thought and usage using only the saved endpoint",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const calls=[];
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    calls.push({url:String(url),body:JSON.parse(init.body)});
    return events(
      {id:"demo",model:"fiction",choices:[{index:0,delta:{reasoning_content:"Checking hours."},finish_reason:null}]},
      {id:"demo",choices:[{index:0,delta:{content:"Nine "},finish_reason:null}]},
      {id:"demo",choices:[{index:0,delta:{content:"o'clock"},finish_reason:"stop"}]},
      {id:"demo",choices:[],usage:{prompt_tokens:9,completion_tokens:6,total_tokens:15}},
      "[DONE]");
  });
  const {llm}=createModel({...connection,systemPrompt:"Answer briefly."});
  const visible=[],thought=[];
  const result=await llm.chat(ask({onTextDelta:v=>visible.push(v),onThinkDelta:v=>thought.push(v)}));
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,connection.baseUrl+"/chat/completions");
  assert.deepEqual(calls[0].body.messages,[{role:"system",content:"Answer briefly."},{role:"user",content:question.content[0].text}]);
  assert.equal(calls[0].body.model,connection.model);
  assert.equal(calls[0].body.max_completion_tokens,undefined);
  assert.deepEqual(visible,["Nine ","o'clock"]);
  assert.deepEqual(thought,["Checking hours."]);
  assert.equal(result.providerFinishReason,"completed");
  assert.equal(result.rawFinishReason,"stop");
  assert.equal(result.usage.output,6);
  assert.equal(result.responseModel,"fiction");
  assert.deepEqual(result.toolCalls,[]);
});

test("no provider can fall back to a built-in model gateway", async()=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  assert.throws(()=>createModel({...connection,baseUrl:undefined}),/baseUrl/);
  assert.throws(()=>createModel({...connection,apiKey:""}),/apiKey/);
  assert.throws(()=>createModel({...connection,route:"unsupported"}),/route/);
});

function choice(delta, reason = null) {
  return {id:"fiction", choices:[{index:0,delta,finish_reason:reason}]};
}

test("interleaved book lookups retain their own identity and arguments", async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const call=(index,id,name,args)=>({index,id,type:"function",function:{name,arguments:args}});
  t.mock.method(globalThis,"fetch",async()=>events(
    choice({tool_calls:[call(0,"a","lookup",'{"book":"'),call(1,"b","lookup",'{"book":"')]}),
    choice({tool_calls:[call(1,undefined,undefined,'Dune"}')]}),
    choice({tool_calls:[call(0,undefined,undefined,'Emma"}')]},"tool_calls"), "[DONE]"));
  const deltas=[];
  const {llm}=createModel(connection);
  const result=await llm.chat(ask({onToolCallDelta:d=>deltas.push(d)}));
  assert.equal(result.providerFinishReason,"tool_calls");
  assert.deepEqual(result.toolCalls.map(c=>[c.id,c.name,JSON.parse(c.arguments)]),
    [["a","lookup",{book:"Emma"}],["b","lookup",{book:"Dune"}]]);
  for(const {id,arguments:args} of result.toolCalls) {
    assert.equal(deltas.filter(d=>d.toolCallId===id).map(d=>d.argumentsPart).join(""),args);
  }
});

test("Messages sends the selected model and restores the signed reasoning and cache usage",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const calls=[];
  const blocks=[
    {type:"message_start",message:{id:"reply",model:"fiction",usage:{input_tokens:7,cache_read_input_tokens:3,output_tokens:0}}},
    {type:"content_block_start",index:0,content_block:{type:"thinking",thinking:""}},
    {type:"content_block_delta",index:0,delta:{type:"thinking_delta",thinking:"Check."}},
    {type:"content_block_delta",index:0,delta:{type:"signature_delta",signature:"sample"}},
    {type:"content_block_stop",index:0},
    {type:"content_block_start",index:1,content_block:{type:"text",text:""}},
    {type:"content_block_delta",index:1,delta:{type:"text_delta",text:"At nine."}},
    {type:"content_block_stop",index:1},
    {type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:4}},
    {type:"message_stop"},
  ];
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    calls.push({url:String(url), body:JSON.parse(init.body)});
    return new Response(blocks.map(b=>"event: "+b.type+"\ndata: "+JSON.stringify(b)+"\n\n").join(""),
      {headers:{"content-type":"text/event-stream"}});
  });
  const {llm}=createModel({...connection,route:"messages",baseUrl:"https://library.invalid",
    systemPrompt:"Answer briefly.",thinkingLevel:"high",omitOutputCap:false});
  const parts=[];
  const result=await llm.chat(ask({onTextPart:p=>parts.push(p),onThinkPart:p=>parts.push(p)}));
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,"https://library.invalid/v1/messages");
  assert.equal(calls[0].body.model,connection.model);
  assert.equal(calls[0].body.system[0].text,"Answer briefly.");
  assert.equal(calls[0].body.thinking.type,"enabled");
  assert.deepEqual(parts,[{type:"think",think:"Check.",encrypted:"sample"},{type:"text",text:"At nine."}]);
  assert.equal(result.providerFinishReason,"completed");
  assert.equal(result.rawFinishReason,"end_turn");
  assert.deepEqual(result.usage,{inputOther:7,inputCacheRead:3,inputCacheCreation:0,output:4});
});

test("a dropped stream or a thinking-only answer cannot be committed as complete",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const responses=[events(choice({content:"A partial"})),events(choice({reasoning_content:"Still checking"},"stop"))];
  t.mock.method(globalThis,"fetch",async()=>responses.shift());
  const {llm}=createModel(connection);
  const committed=[];
  for(const name of ["APIIncompleteResponseError","APIEmptyResponseError"]){
    await assert.rejects(llm.chat(ask({onTextPart:part=>committed.push(part)})),
      error=>error.name===name && llm.isRetryableError(error));
  }
  assert.deepEqual(committed,[]);
});

test("Stop during a response releases the reader, with no retry or completed answer",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const controller=new AbortController();
  const committed=[];
  let requests=0;
  t.mock.method(globalThis,"fetch",async()=>{
    requests++;
    return events(choice({content:"First"}),choice({content:" second"},"stop"));
  });
  const {llm}=createModel(connection);
  await assert.rejects(llm.chat(ask({signal:controller.signal,
    onTextDelta:()=>controller.abort(),onTextPart:part=>committed.push(part)})),
    error=>error.name==="AbortError" && !llm.isRetryableError(error));
  assert.equal(requests,1);
  assert.deepEqual(committed,[]);
  await assert.rejects(llm.chat(ask({signal:controller.signal})),{name:"AbortError"});
  assert.equal(requests,1);
});

test("404 identifies the missing model and preserves the provider request ID",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  t.mock.method(globalThis,"fetch",async()=>Response.json({error:{message:"model unavailable"}},
    {status:404,headers:{"x-request-id":"library-12"}}));
  const {llm}=createModel(connection);
  await assert.rejects(llm.chat(ask()),{name:"APIModelUnavailableError",statusCode:404,
    kiModel:connection.model,requestId:"library-12"});
});

test("a finish-only event has no delta, and a following usage event still counts", async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  t.mock.method(globalThis,"fetch",async()=>events(
    choice({content:"Nine."}),
    {choices:[{index:0,finish_reason:"stop"}]},
    {choices:[],usage:{prompt_tokens:8,completion_tokens:2,prompt_tokens_details:{cached_tokens:3}}},
    "[DONE]"
  ));
  const {llm}=createModel(connection);
  const parts=[];
  const result=await llm.chat(ask({onTextPart:part=>parts.push(part.text)}));
  assert.equal(result.providerFinishReason,"completed");
  assert.deepEqual(parts,["Nine."]);
  assert.deepEqual(result.usage,{inputOther:5,inputCacheRead:3,inputCacheCreation:0,output:2});
});

test("a silent Messages response aborts the SDK fetch before retry",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  let wire, close;
  t.mock.method(globalThis,"fetch",async (url, init)=>{
    wire=init.signal;
    const body = new ReadableStream({
      start(controller) {
        close=()=>controller.close();
        controller.enqueue(new TextEncoder().encode('event: message_start\ndata: {"type":"message_start","message":{"id":"waiting","usage":{}}}\n\n'));
      }
    });
    return new Response(body,{headers:{"content-type":"text/event-stream"}});
  });
  t.after(()=>close?.());
  const {llm}=createModel({...connection,route:"messages",baseUrl:"https://library.invalid",streamIdleTimeoutMs:30});
  await assert.rejects(llm.chat(ask()),error=>error.name==="APITimeoutError" && llm.isRetryableError(error));
  assert.equal(wire.aborted,true,"the timed-out HTTP request must not remain open");
});
