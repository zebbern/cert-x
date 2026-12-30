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
