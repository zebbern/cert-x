const {test} = require("node:test");
const assert = require("node:assert/strict");

test("compaction inserts the optional instruction once, with no template evaluation", async()=>{
  const {compactionPrompt}=await import("../../../background/chat/compaction.mjs");
  const base=compactionPrompt();
  assert.match(base,/^You are about to run out of context/);
  assert.doesNotMatch(base,/Optional user instruction|{%|{{/);
  assert.equal(compactionPrompt("  \n"),base);
  const note="Keep <notes> & {{literal}}\n继续";
  assert.equal(compactionPrompt(" "+note+" \n"),base+"\n\n\nOptional user instruction:\n"+note);
});

test("compaction error codes and retry advice survive the worker boundary", async()=>{
  const {chatError,ChatError,ErrorCode}=await import("../../../background/chat/errors.mjs");
  const {APIStatusError,APIConnectionError}=await import("../../../background/models/errors.mjs");
  const busy=chatError(new APIStatusError(429,"<title>Busy</title>","req-1"));
  assert.deepEqual(busy,{code:"provider.rate_limit",name:"APIStatusError",message:"Busy",
    details:{statusCode:429,requestId:"req-1"},retryable:true});
  assert.equal(chatError(new APIStatusError(401,"invalid key")).retryable,false);
  assert.equal(chatError(new APIConnectionError("offline")).retryable,true);
  const context=chatError(new ChatError(ErrorCode.CONTEXT_OVERFLOW,"full",{details:{tokens:80}}));
  assert.equal(context.code,"context.overflow");
  assert.equal(context.retryable,true);
  assert.deepEqual(context.details,{tokens:80});
  assert.equal(chatError("failed").code,"internal");
});

function textMessage(role,text) {
  return {role,content:[{type:"text",text}],toolCalls:[]};
}
test("a provider receipt includes instructions and tools exactly once, plus any pending input",async()=>{
  const {ChatCompactor}=await import("../../../background/chat/compaction.mjs");
  const {Transcript}=await import("../../../background/chat/transcript.mjs");
  const transcript=new Transcript([textMessage("user","Suggest a title.")]);
  transcript.appendLoopEvent({type:"step.begin",uuid:"r"});
  transcript.appendLoopEvent({type:"content.part",stepUuid:"r",part:{type:"text",text:"Emma."}});
  transcript.appendLoopEvent({type:"step.end",uuid:"r",usage:{inputOther:7600,inputCacheCreation:0,inputCacheRead:150,output:20}});
  transcript.appendUserMessage([{type:"text",text:"Why?"}]);
  const planner=new ChatCompactor(transcript,{
    systemPrompt:"Reader",loopTools:[{name:"list",description:"List books.",parameters:{type:"object"}}],
    capability:{max_context_tokens:8000,maxOutputTokens:800},
  });
  // 7,770 reported plus a 4-character user role and a 4-character question.
  assert.equal(planner.estimateCurrentRequestTokens(),7772);
});
const initial=[textMessage("user","What are we reading?"),textMessage("assistant","Emma.")];

test("a live exchange stays ordered when a second user message arrives during a book lookup",async()=>{
  const {Transcript}=await import("../../../background/chat/transcript.mjs");
  const chat=new Transcript(initial.slice(0,1));
  chat.appendLoopEvent({type:"step.begin",uuid:"reply"});
  chat.appendLoopEvent({type:"tool.call",stepUuid:"reply",name:"library",toolCallId:"lookup",args:{title:"Emma"}});
  chat.appendUserMessage([{type:"text",text:"And next week?"}]);
  chat.appendLoopEvent({type:"step.end",uuid:"reply",usage:{inputCacheRead:0,inputCacheCreation:0,inputOther:28,output:9}});
  assert.equal(chat.tokenCountWithPending,37);
  chat.appendLoopEvent({type:"tool.result",toolCallId:"lookup",result:{output:"Emma by Jane Austen"}});
  assert.deepEqual(chat.messages.map(m=>m.role),["user","assistant","tool","user"]);
  assert.equal(chat.messages[2].toolCallId,"lookup");
  assert.equal(chat.messages[3].content[0].text,"And next week?");
  assert.ok(chat.tokenCountWithPending>37);
});

test("reopening a chat pairs delayed receipts and keeps an unfinished tool pending until strict replay",async()=>{
  const {Transcript}=await import("../../../background/chat/transcript.mjs");
  const call=id=>({...textMessage("assistant",""),toolCalls:[{id,type:"function",name:"library",arguments:"{}"}]});
  const receipt=id=>({...textMessage("tool","The book is ready."),toolCallId:id});
  const followup=textMessage("user","And tomorrow?");
  const rows=[initial[0],call("first"),followup,receipt("first"),receipt("unknown"),call("last")];
  const transcript=new Transcript(structuredClone(rows));
  const messages=transcript.messages;
  assert.deepEqual(messages.map(m=>[m.role,m.toolCallId ?? m.toolCalls[0]?.id ?? m.content[0].text]),[
    ["user","What are we reading?"],["assistant","first"],["tool","first"],
    ["user","And tomorrow?"],["assistant","last"],
  ]);
  assert.equal(messages[2].content[0].text,"The book is ready.");
  const strict=transcript.strictMessages;
  assert.equal(strict.at(-1).toolCallId,"last");
  assert.match(strict.at(-1).content[0].text,/not available/);
  assert.deepEqual(transcript.history,rows);
});

test("manual compaction keeps the user question, persists the summary, and replays without a new request", async()=>{
  const {Transcript}=await import("../../../background/chat/transcript.mjs");
  const {compactChat}=await import("../../../background/chat/compaction.mjs");
  const calls=[];
  const provider={modelName:"reader",generate:async (system,tools,messages)=>{
    calls.push({system,messages});
    return {finishReason:"completed",rawFinishReason:"stop",
      async *[Symbol.asyncIterator](){yield {type:"text",text:"Book club chose Emma."};}};
  }};
  const result=await compactChat({provider,systemPrompt:"Reading club",messages:initial,loopTools:[],
    instruction:"Keep the title.",signal:new AbortController().signal});
  assert.equal(calls.length,1);
  assert.equal(calls[0].system,"Reading club");
  assert.match(calls[0].messages.at(-1).content[0].text,/Keep the title\.$/);
  assert.equal(result.summary,"Book club chose Emma.");
  assert.equal(result.compactedCount,2);
  assert.equal(result.keptUserMessageCount,1);
  assert.ok(result.tokensBefore>0);
  const replay=new Transcript(initial);
  replay.applyCompaction(result);
  assert.deepEqual(replay.history[0],initial[0]);
  assert.equal(replay.history[1].origin.kind,"compaction_summary");
  assert.match(replay.history[1].content[0].text,/^The conversation so far has been compacted/);
  assert.match(replay.history[1].content[0].text,/Book club chose Emma\.$/);
  assert.equal(replay.tokenCountWithPending,result.tokensAfter);
  assert.equal(calls.length,1);
});

test("context planning distinguishes image dimensions, clip duration and PDF pages without counting base64",async()=>{
  const {messageTokens}=await import("../../../background/chat/context.mjs");
  const estimate=(type,media,extra={})=>messageTokens({role:"user",content:[{type,media,...extra}],toolCalls:[]});
  const thumbnail=estimate("image_url",{width:280,height:160});
  assert.ok(estimate("image_url",{width:1500,height:1000})>thumbnail);
  assert.ok(estimate("audio_url",{seconds:1})<estimate("audio_url",{seconds:60}));
  assert.ok(estimate("video_url",{seconds:60})>estimate("audio_url",{seconds:60}));
  const minutes=estimate("file",{pages:8},{fallback:"Book notes"});
  assert.ok(minutes>estimate("file",{pages:1},{fallback:"Book notes"}));
  assert.ok(minutes<estimate("file",{pages:8},{fallback:"Book notes ".repeat(1000)}));
  assert.equal(estimate("attachment_ref",{seconds:60},{input:"audio"}),estimate("audio_url",{seconds:60}));
  assert.equal(thumbnail,estimate("image_url",{width:280,height:160},{imageUrl:{url:"data:image/jpeg;base64,"+"A".repeat(200000)}}));
  assert.ok(Number.isFinite(estimate("audio_url",{seconds:Infinity})));
  assert.ok(estimate("image_url")>0);
});

test("a large new video survives automatic summarization and replay without paying to summarize its bytes first",async()=>{
  const {ChatCompactor}=await import("../../../background/chat/compaction.mjs");
  const {Transcript}=await import("../../../background/chat/transcript.mjs");
  const older={role:"user",toolCalls:[],content:[{type:"text",text:"Earlier question"}]};
  const video={type:"video_url",media:{seconds:120},currentAttachment:true,
    attachmentName:"movie.webm",videoUrl:{url:"data:video/webm;base64,fixture"}};
  const message={role:"user",toolCalls:[],content:[video,{type:"text",text:"Describe this video."}]};
  const history=[older,{role:"assistant",toolCalls:[],content:[{type:"text",text:"The earlier answer."}]},message];
  const transcript=new Transcript(history);
  let summarized,record;
  const compactor=new ChatCompactor(transcript,{
    provider:{name:"fixture", modelName:"reader",async generate(_,tools,messages){
      summarized=messages;
      return {finishReason:"completed",async *[Symbol.asyncIterator](){yield {type:"text",text:"The earlier summary."};}};
    }},
    loopTools:[],capability:{max_context_tokens:36000},systemPrompt:"",onCompaction:value=>record=value,
  });
  await compactor.beforeStep(new AbortController().signal);
  assert.ok(record);
  assert.equal(transcript.messages.flatMap(m=>m.content).filter(part=>part.type==="video_url").length,1);
  assert.doesNotMatch(JSON.stringify(summarized),/data:video/);
  assert.match(JSON.stringify(transcript.messages),/Describe this video/);
  const replay=new Transcript([...history.slice(0,2),{...message,content:[
    {type:"attachment_ref",input:"video",id:"movie",media:{seconds:120}},message.content[1],
  ]}]);
  replay.applyCompaction(record);
  assert.equal(replay.messages.flatMap(m=>m.content).filter(part=>part.type==="attachment_ref").length,1);
});
