const {test} = require("node:test");
const assert = require("node:assert/strict");
const {normalizeDiscoveredModels, presetById} = require("../../../providers/providers-catalog.mjs");
const {compatibleAttachment} = require("../../../providers/model-capabilities.mjs");
const {createModelSettings} = require("../../../providers/model-settings.mjs");
const {discoverModels} = require("../../../providers/model-directory.mjs");
const router = {id:"library",presetId:"openrouter",label:"OpenRouter",apiKey:"fixture"};

// Checked against https://api.z.ai on 2026-12-31 (tools/security/evidence/zai-api):
// /models gives ids and dates only; GLM-5.4 and GLM-5.3-Flash read an inline
// image and PDF, GLM-5.3 refused an image ("allowed values: ['text']"), and an
// inline video was accepted without being read.
test("Z.ai models carry the inputs and window that were checked live, and the parts cert-x sends are the ones Z.ai read", async t => {
  const {createModel} = await import("../../../background/models/client.mjs");
  const data = ["glm-5.4","glm-5.3-flash","glm-5.3","glm-4.5"].map((id,i)=>({id,object:"model",created:1795406400-i*100,owned_by:"z-ai"}));
  const rows = await discoverModels({...router,presetId:"zai-standard"}, async()=>Response.json({object:"list",data}));
  const byId = Object.fromEntries(rows.map(row=>[row.modelId,row]));
  for (const id of ["glm-5.4","glm-5.3-flash"]) {
    assert.deepEqual(byId[id].capabilities,{inputs:["text","image","file"],maxOutputTokens:131072},id);
    assert.equal(byId[id].maxContextTokens,1000000,id);
  }
  assert.deepEqual(byId["glm-5.3"].capabilities,{inputs:["text"],maxOutputTokens:131072});
  assert.equal(byId["glm-5.3"].maxContextTokens,1000000);
  assert.equal(byId["glm-4.5"].capabilities,undefined,"a model nobody checked stays unknown");
  assert.equal(byId["glm-4.5"].maxContextTokens,undefined);
  const model = id => ({route:"chat-completions",capabilities:byId[id].capabilities});
  const pdf = {kind:"file",fileName:"book.pdf",mimeType:"application/pdf",nativePdf:true,status:"done"};
  const image = {kind:"image",fileName:"shot.png",mimeType:"image/png",status:"done"};
  const clip = {kind:"file",fileName:"clip.mp4",mimeType:"video/mp4",status:"done"};
  assert.deepEqual([pdf,image,clip].map(file=>compatibleAttachment(model("glm-5.4"),file)),[true,true,false]);
  assert.deepEqual([pdf,image].map(file=>compatibleAttachment(model("glm-5.3"),file)),[false,false]);
  assert.equal(compatibleAttachment(model("glm-4.5"),pdf),false,"an unchecked model receives no native file, as for every provider");
  assert.equal(compatibleAttachment(model("glm-4.5"),image),true,"but an image is not held back from an unchecked model");
  const sent = [];
  t.mock.method(globalThis,"fetch",async (_,init)=>{
    sent.push(JSON.parse(init.body));
    return new Response('data: {"choices":[{"index":0,"delta":{"content":"Read."},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
      {headers:{"content-type":"text/event-stream"}});
  });
  const {llm} = createModel({...byId["glm-5.4"],model:"glm-5.4",apiKey:"fixture",baseUrl:"https://api.z.ai/api/paas/v4",omitOutputCap:true});
  await llm.chat({tools:[],messages:[{role:"user",toolCalls:[],content:[
    {type:"image_url",imageUrl:{url:"data:image/png;base64,iVBORw0K"}},
    {type:"file",file:{filename:"tiny.pdf",file_data:"data:application/pdf;base64,JVBERg"}},
    {type:"text",text:"What are these?"},
  ]}]});
  assert.deepEqual(sent[0].messages[0].content,[
    {type:"image_url",image_url:{url:"data:image/png;base64,iVBORw0K"}},
    {type:"file",file:{filename:"tiny.pdf",file_data:"data:application/pdf;base64,JVBERg"}},
    {type:"text",text:"What are these?"},
  ]);
  assert.equal(llm.capability.max_context_tokens,1000000,"the window reaches compaction and the context meter");
});

test("batch variants never enter live chat, even as manual IDs, and no replacement is silently selected", async () => {
  const data = ["novel/reader:batch","novel/reader","novel/reader:free","novel/batchwork"];
  const preview = normalizeDiscoveredModels({data},presetById("openrouter"),router.label,[]);
  assert.deepEqual(preview.map(row=>row.modelId),["novel/reader","novel/reader:free","novel/batchwork"]);
  const rows = await discoverModels({...router,modelIds:data},async()=>Response.json({data}));
  assert.deepEqual(rows,preview);
  const settings = createModelSettings({local:{get:async()=>({})}});
  assert.equal(await settings.resolve(rows.map(row=>({...row,connectionId:router.id})),
    {connectionId:router.id,modelId:"novel/reader:batch"}),null);
  await assert.rejects(discoverModels({...router,modelIds:["novel/reader:batch"]},
    async()=>Response.json({data})),/batch/i);
  assert.equal(normalizeDiscoveredModels({data},presetById("custom"),"Custom",[]).length,4);
});

test("compaction respects the reported output ceiling, remaining window and accepted parameter", async t => {
  const {createModel} = await import("../../../background/models/client.mjs");
  const {ChatCompactor} = await import("../../../background/chat/compaction.mjs");
  const {Transcript} = await import("../../../background/chat/transcript.mjs");
  const bodies = [];
  t.mock.method(globalThis,"fetch",async (_,init)=>{
    bodies.push(JSON.parse(init.body));
    return new Response('data: {"choices":[{"index":0,"delta":{"content":"Summary."},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
      {headers:{"content-type":"text/event-stream"}});
  });
  const source = [
    {id:"long",context_length:1048576,top_provider:{max_completion_tokens:32768},supported_parameters:["tools","max_tokens"]},
    {id:"short",context_length:4096,top_provider:{max_completion_tokens:8192},supported_parameters:["tools","max_completion_tokens"]},
  ];
  for (const row of await discoverModels(router, async()=>Response.json({data:source}))) {
    const {provider,llm} = createModel({...row,model:row.modelId,apiKey:"fixture",baseUrl:"https://fixture.invalid/v1",omitOutputCap:true});
    const transcript = new Transcript([{role:"user",content:[{type:"text",text:"Library club."}],toolCalls:[]}]);
    const compactor = new ChatCompactor(transcript,{provider,capability:llm.capability,loopTools:[],systemPrompt:"Summarize."});
    assert.equal((await compactor.summarize(transcript.history,"",new AbortController().signal)).summary,"Summary.");
  }
  assert.equal(bodies[0].max_tokens,32768);
  assert.equal(bodies[0].max_completion_tokens,undefined);
  assert.ok(bodies[1].max_completion_tokens > 0 && bodies[1].max_completion_tokens < 4096);
  assert.equal(bodies[1].max_tokens,undefined);
});

test("Messages uses explicit image, PDF and output metadata and sends PDF bytes as a document",async t=>{
  const {createModel}=await import("../../../background/models/client.mjs");
  const [row] = await discoverModels({...router,presetId:"anthropic"}, async()=>Response.json({data:[{
    id:"reader-2026",max_input_tokens:200000,max_tokens:16000,capabilities:{
      image_input:{supported:false},pdf_input:{supported:true},
    },
  }]}));
  assert.equal(row.maxContextTokens,200000);
  assert.deepEqual(row.capabilities.inputs,["text","file"]);
  const sent=[];
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    sent.push(JSON.parse(init.body));
    const chunks=[
      {type:"message_start",message:{id:"reply",model:"reader-2026",usage:{input_tokens:4}}},
      {type:"content_block_start",index:0,content_block:{type:"text",text:"Ready."}},
      {type:"content_block_stop",index:0},
      {type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:1}},
      {type:"message_stop"},
    ];
    return new Response(chunks.map(e=>"event: "+e.type+"\ndata: "+JSON.stringify(e)+"\n\n").join(""),
      {headers:{"content-type":"text/event-stream"}});
  });
  const {llm}=createModel({...row,model:row.modelId,apiKey:"fixture",baseUrl:"https://fixture.invalid"});
  await llm.chat({tools:[],messages:[{role:"user",toolCalls:[],content:[
    {type:"file",file:{filename:"book.pdf",file_data:"data:application/pdf;base64,JVBERg=="}},
    {type:"text",text:"Describe the book."},
  ]}]});
  assert.equal(sent[0].max_tokens,16000);
  assert.deepEqual(sent[0].messages[0].content[0],{type:"document",source:{
    type:"base64",media_type:"application/pdf",data:"JVBERg==",
  }});
});
