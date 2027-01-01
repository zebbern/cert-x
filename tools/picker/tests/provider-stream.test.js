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

test("a provider can decline a retry, and Stop immediately interrupts a long cooldown",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const {requestReply}=await import("../../../background/models/retry.mjs");
  const {rateSnapshot}=await import("../../../background/models/usage.mjs");
  const now = Date.parse("2026-01-01T00:00:00Z");
  const date = new Headers({"retry-after":"Thu, 01 Jan 2026 00:00:20 GMT"});
  assert.equal(rateSnapshot(date,429,now).waitUntil,now+20000);
  const requests=[];
  let headers={"x-should-retry":"false","retry-after-ms":"1"};
  t.mock.method(globalThis,"fetch",async()=>{
    requests.push(headers);
    return Response.json({error:{message:"Busy."}},{status:503,headers});
  });
  const {llm}=createModel(connection);
  const controller=new AbortController();
  const params=ask({signal:controller.signal});
  const run=dispatchEvent=>requestReply({llm,params,dispatchEvent});
  await assert.rejects(run(()=>{}),{statusCode:503});
  assert.equal(requests.length,1);
  headers={"retry-after":"60"};
  let delay;
  await assert.rejects(run(event=>{delay=event.delayMs; controller.abort();}),{name:"AbortError"});
  assert.equal(delay,60000);
  assert.equal(requests.length,2);
});

test("three attempts means three HTTP requests for either API, and a provider delay reaches the panel",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const {requestReply}=await import("../../../background/models/retry.mjs");
  const sent=[];
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    sent.push(JSON.parse(init.body).model);
    return Response.json({error:{type:"overloaded_error",message:"Busy."}},{
      status:503,headers:{"retry-after-ms":"5","retry-after":"0.005"},
    });
  });
  for (const route of ["chat-completions","messages"]) {
    sent.length=0;
    const notices=[];
    const {llm}=createModel({...connection,route});
    await assert.rejects(requestReply({llm,params:ask({signal:new AbortController().signal}),
      dispatchEvent:notice=>notices.push([notice.nextAttempt,notice.delayMs,sent.length])}),{statusCode:503});
    assert.equal(sent.length,3,route);
    assert.deepEqual(notices,[[2,5,1],[3,5,2]]);
  }
});

test("provider accounting keeps the served model, cache writes, reasoning subset and exact reported cost", async t => {
  const {createModel} = await import("../../../background/models/client.mjs");
  const {totalTokens,mergeUsage} = await import("../../../background/models/usage.mjs");
  const usage = {prompt_tokens:1000,completion_tokens:60,cost:0.000345,
    prompt_tokens_details:{cached_tokens:300,cache_write_tokens:100},
    completion_tokens_details:{reasoning_tokens:40},cost_details:{upstream_inference_cost:99}};
  t.mock.method(globalThis,"fetch",async()=>events(
    {model:"library/edition-1",choices:[{index:0,delta:{content:"Dune."},finish_reason:"stop"}]},
    {choices:[],usage},"[DONE]"));
  const {llm}=createModel({...connection,model:"~library/latest"});
  const reply=await llm.chat(ask());
  assert.equal(reply.responseModel,"library/edition-1");
  assert.deepEqual(reply.usage,{inputOther:600,inputCacheRead:300,inputCacheCreation:100,
    output:60,reasoningTokens:40,cost:0.000345});
  assert.equal(totalTokens(reply.usage),1060,"reasoning is part of output, not a second charge");
  const two=mergeUsage(reply.usage,reply.usage);
  assert.equal(two.cost,0.00069);
  assert.equal(two.reasoningTokens,80);
});

test("Chat Completions replays opaque tool continuations only on the originating model and connection", async t => {
  const {createModel} = await import("../../../background/models/client.mjs");
  const {generateReply} = await import("../../../background/models/stream.mjs");
  const sent = [];
  const blocks = [
    {type:"reasoning.encrypted",id:"block-a",index:0,data:"fixture-A",format:"unknown"},
    {type:"reasoning.encrypted",id:"block-b",index:1,data:"fixture-B",format:"unknown"},
  ];
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    sent.push(JSON.parse(init.body));
    return sent.length === 1 ? events(
      choice({reasoning_details:[blocks[0]]}),
      choice({reasoning_details:[blocks[1]],tool_calls:[{
        index:0,id:"book",type:"function",function:{name:"lookup_book",arguments:"{}"},
      }]},"tool_calls"),"[DONE]") : events(choice({content:"Dune."},"stop"),"[DONE]");
  });
  const config = {...connection,connectionId:"reader",catalogRevision:"one"};
  const reply = await generateReply(createModel(config).provider,"",[],[question]);
  assert.deepEqual(reply.message.content,[],"metadata must not become chat text");
  const next = [question,reply.message,{role:"tool",toolCallId:"book",content:[{type:"text",text:"Dune"}],toolCalls:[]}];
  for (const override of [{},{model:"other"},{connectionId:"other"},{catalogRevision:"two"}]) {
    await generateReply(createModel({...config,...override}).provider,"",[],next);
  }
  assert.deepEqual(sent[1].messages[1].reasoning_details,blocks);
  for (const body of sent.slice(2)) assert.doesNotMatch(JSON.stringify(body),/reasoning_details|fixture-[AB]/);
});

test("Messages honors advertised effort on aliased models without clamping or forcing manual thinking",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const sent=[];
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    sent.push(JSON.parse(init.body));
    const events=[
      {type:"message_start",message:{id:"reply",model:"alias",usage:{input_tokens:1}}},
      {type:"content_block_start",index:0,content_block:{type:"text",text:"Done."}},
      {type:"content_block_stop",index:0},
      {type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:1}},
      {type:"message_stop"},
    ];
    return new Response(events.map(e=>"event: "+e.type+"\ndata: "+JSON.stringify(e)+"\n\n").join(""),
      {headers:{"content-type":"text/event-stream"}});
  });
  for (const [reasoningFormat,thinkingLevel,type,effort] of [
    ["adaptive","xhigh","adaptive","xhigh"],
    ["adaptive","off","disabled",undefined],
    ["adaptive","on","adaptive",undefined],
    ["effort","high",undefined,"high"],
  ]) {
    const {llm}=createModel({...connection,route:"messages",model:"alias",reasoningFormat,thinkingLevel});
    assert.equal((await llm.chat(ask())).providerFinishReason,"completed");
    const body=sent.pop();
    assert.equal(body.thinking?.type,type);
    assert.equal(body.thinking?.budget_tokens,undefined);
    assert.deepEqual(body.output_config,effort ? {effort} : undefined);
    assert.equal(body.reasoning_effort,undefined);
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

// Z.ai's answers of 2026-12-31 (tools/security/evidence/zai-api): an unknown
// model is a 400, and a model the plan excludes and an empty balance are 429s
// that no retry can change.
test("an unusable model or an empty balance is named as that and is never retried",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const {httpError,isRetryableError}=await import("../../../background/models/errors.mjs");
  let calls=0,reply;
  t.mock.method(globalThis,"fetch",async()=>{
    calls++;
    return Response.json({error:reply.error},{status:reply.status,headers:{"x-request-id":"zai-7"}});
  });
  for (const [model,status,error,expected] of [
    ["glm-nope",400,{code:"1211",message:"Unknown Model, please check the model code."},
      {name:"APIModelUnavailableError",statusCode:400,kiModel:"glm-nope"}],
    ["glm-5.3-flashx",429,{code:"1311",message:"Your current subscription plan does not yet include access to GLM-5.3-FlashX"},
      {name:"APIModelUnavailableError",statusCode:429,kiModel:"glm-5.3-flashx"}],
    ["glm-5.3-flashx-legal",429,{code:"1113",message:"Insufficient balance or no resource package. Please recharge."},
      {name:"APIQuotaExhaustedError",statusCode:429}],
  ]) {
    reply={status,error}; calls=0;
    const {llm}=createModel({...connection,model});
    await assert.rejects(llm.chat(ask()),{...expected,requestId:"zai-7"});
    assert.equal(calls,1,model+" is not retried");
  }
  for (const [status,message,name,retryable] of [
    [429,"Requests rate limit exceeded","APIProviderRateLimitError",true],
    [429,"Insufficient balance or no resource package. Please recharge.","APIQuotaExhaustedError",false],
    [429,"You exceeded your current quota, please check your plan and billing details.","APIQuotaExhaustedError",false],
    [400,"messages.content.type is invalid, allowed values: ['text']","APIStatusError",false],
  ]) {
    const error=httpError(status,message);
    assert.equal(error.name,name,message);
    assert.equal(isRetryableError(error),retryable,message);
  }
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

test("Chat Completions sends only the selected provider's reasoning controls",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const bodies=[];
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    bodies.push(JSON.parse(init.body));
    return events(choice({content:"Done."},"stop"),"[DONE]");
  });
  for (const [reasoningFormat,thinkingLevel,expected] of [
    ["openrouter",undefined,{}],
    ["openrouter","on",{reasoning:{enabled:true}}],
    ["openrouter","off",{reasoning:{enabled:false}}],
    ["openrouter","xhigh",{reasoning:{effort:"xhigh"}}],
    ["openrouter","minimal",{reasoning:{effort:"minimal"}}],
    ["thinking","on",{thinking:{type:"enabled"}}],
    ["thinking","off",{thinking:{type:"disabled"}}],
    ["thinking","max",{thinking:{type:"enabled"},reasoning_effort:"max"}],
    [undefined,"medium",{reasoning_effort:"medium"}],
    [undefined,"off",{reasoning_effort:"none"}],
  ]) {
    const {llm}=createModel({...connection,reasoningFormat,thinkingLevel});
    assert.equal((await llm.chat(ask())).providerFinishReason,"completed");
    const {model,messages,stream,stream_options,...controls}=bodies.pop();
    assert.deepEqual(controls,expected,`${reasoningFormat} ${thinkingLevel}`);
  }
});
