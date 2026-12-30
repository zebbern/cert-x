const {test}=require("node:test");
const assert=require("node:assert/strict");
const mcp = require("../../../background/mcp/protocol.mjs");
const native = require("../../../background/local/records.mjs");

test("the native catalog is loadable without a host or a worker bootstrap",()=>{
  const {kiNativeSpecs} = require("../../../background/local/catalog.mjs");
  assert.deepEqual(kiNativeSpecs.map(spec=>spec.op),["command","read_file","write_file","list_directory","job_read","job_cancel"]);
  assert.equal(new Set(kiNativeSpecs.map(spec=>spec.name)).size,kiNativeSpecs.length);
});

test("MCP schema and visible content preserve the wire record without mutation",()=>{
  const schema={$schema:"example",additionalProperties:false,properties:{title:{type:"string"}}};
  assert.deepEqual(mcp.kiMcpSchema(schema),{type:"object",properties:schema.properties});
  assert.equal(schema.additionalProperties,false);
  assert.equal(mcp.kiMcpText({content:[{type:"text",text:"Library"},{type:"image"},{type:"resource",resource:{text:"Book"}}]}),"Library\n[image]\nBook");
  assert.equal(mcp.kiMcpSlug("Book club / Index"),"book_club_index");
});

test("MCP JSON and event-stream parsing handles a notification, a result and empty responses",async()=>{
  const value={jsonrpc:"2.0",id:1,result:{books:["A","B"]}};
  assert.deepEqual(await mcp.kiMcpRead(Response.json(value)),value);
  const stream=data=>new Response(data,{headers:{"content-type":"text/event-stream; charset=utf-8"}});
  assert.deepEqual(await mcp.kiMcpRead(stream("data: {}\r\n\r\ndata: "+JSON.stringify(value)+"\r\n\r\ndata: [DONE]\n")),value);
  assert.equal(await mcp.kiMcpRead(new Response(null,{status:204})),null);
  await assert.rejects(mcp.kiMcpRead(stream("event: ping\n\n")),/empty event stream/);
  await assert.rejects(mcp.kiMcpRead(new Response("<html>")),/JSON-RPC/);
  assert.throws(()=>mcp.kiMcpFail(404,'{"error":{"message":"not here"}}',"https://library.invalid"),/HTTP 404: not here/);
});

test("native argument snapshots are immutable and application errors survive successful transport",()=>{
  const args={title:"Original",items:["A"]};
  const saved=native.snapshot({server:{label:"Catalog"},original:"books"},args);
  args.items.push("B");
  assert.deepEqual(saved,{server:{label:"Catalog"},name:"books",arguments:{title:"Original",items:["A"]}});
  for(const result of [{exitCode:1},{exitCode:0,cancelled:true},{exitCode:0,timedOut:true},{jobId:"1",state:"failed"}]){
    const reply=native.receipt("command",result);
    assert.equal(reply.isError,true);
    assert.deepEqual(JSON.parse(reply.output),result);
  }
  assert.equal(native.receipt("command",{exitCode:0}).isError,undefined);
  assert.equal(native.receipt("mcp_call",{isError:true}).isError,true);
});
