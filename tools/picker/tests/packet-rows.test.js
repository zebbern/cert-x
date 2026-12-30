const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const scope = vm.createContext({...require("../../../background/documents/store.mjs"),
  ...require("../../../background/documents/card-contract.mjs")});
for (const file of ["ki-chat-cards.js","ki-present-data.js", "ki-packet.js"])
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../src/adapters", file), "utf8"), scope);

test("running cards wait for readiness and questions wait for registration", () => {
  const question={kind:"tool",status:"running",name:"ask_user",args:{question:"Day?"}};
  const ready={...question,kiCardReady:true};
  assert.equal(scope.kiPendingQuestion([question]),null);
  assert.equal(scope.kiPendingQuestion([ready]),ready);
  assert.equal(scope.kiPendingQuestion([{...ready,isError:true}]),null);
  for (const item of [question,{...question,name:"create_document",args:{title:"Notes",text:"Tea"}}]) {
    assert.equal(scope.kiCardRow(item).kind,"tool");
    assert.equal(scope.kiCardRow({...item,kiCardReady:true}).kind,"chat-card");
    assert.equal(scope.kiCardRow({...item,status:"success"}).kind,"chat-card");
    assert.equal(scope.kiCardRow({...item,kiCardReady:true,args:{}}).kind,"tool");
  }
});

test("packet waits for earlier presentation results and keeps both chart and table identities", () => {
  const card = (id,name,args) => ({id,kind:"tool",name,args,toolCallId:id,kiResponseId:"a",status:"success"});
  const chart = card("plot","present_chart",{title:"Books",type:"bar",labels:["May"],series:[{name:"Total",values:[2]}]});
  const table = card("grid","present_table",{title:"Books",columns:["Category","Total"],rows:[["May",2]]});
  const pending = {...card("question","ask_user",{question:"Day?"}),status:"running"};
  const packet = card("print","prepare_packet",{title:"Summary"});
  assert.equal(scope.kiPacketPending([pending,chart,table,packet],packet),true);
  assert.equal(scope.kiPacketPending([{...table,status:"running",kiCardReady:true},packet],packet),true);
  assert.equal(scope.kiPacketPending([chart,table,packet,pending],packet),false);
  assert.equal(scope.kiPacketPending([{...pending,name:"unrelated"},packet],packet),false);
  const seats={...packet,args:{title:"Numbers",items:["Books"]}};
  const ready={...table,status:"running",kiCardReady:true};
  assert.equal(scope.kiPacketPending([pending,ready,seats],seats),false,"Already displayed data needs no answer");
  assert.equal(scope.kiPacketPending([pending,{...ready,kiCardReady:false},seats],seats),true);
  assert.equal(scope.kiPacketPending([pending,{...seats,args:{items:["Day?"]}}],{...seats,args:{items:["Day?"]}}),true);
  const early=scope.kiPacketCards([pending,ready,seats],"club",seats,seats.args.items,"en");
  assert.deepEqual(Array.from(early,c=>c.id),["club:grid"]);
  assert.equal(scope.kiPacketPending([{...pending,status:"error"},packet],packet),false);
  const list = scope.kiPacketCards([table,chart,packet],"club",packet,["Books","Books"],"en");
  assert.deepEqual(Array.from(list,row=>[row.id,row.include]),[["club:grid",true],["club:plot",true]]);
});

test("all selected documents share a single final storage snapshot before the table check", async () => {
  const rows = ["a","b"].map(id=>({name:"create_document",id,doc:{updatedAt:7,revision:1,text:id}}));
  const calls=[];
  const storage = {};
  for (const row of rows) {
    storage["ki_writing:"+row.id]=row.id;
    storage["ki_writing_meta:"+row.id]={updatedAt:7,revision:1};
  }
  scope.chrome={storage:{local:{get:async keys=>{calls.push([...keys]);return storage;}}}};
  const selected = [rows[0],{name:"present_table",id:"table"},rows[1]];
  assert.equal(await scope.kiPacketDocumentsChanged(selected),false);
  assert.deepEqual(calls,[["ki_writing:a","ki_writing_meta:a","ki_writing:b","ki_writing_meta:b"]]);
  storage["ki_writing:b"]="edited within the same millisecond";
  assert.equal(await scope.kiPacketDocumentsChanged(selected),true);
});

test("a restored selection invalidates a matching-row preview even with identical table rows", async () => {
  const rows = [["North", 17], ["South", 25], ["Other", 19]], columns = ["Edition", "Price"];
  const card = {name:"present_table", id:"books", data:{columns,rows}};
  const index = new Map(rows.map((row,i)=>[row,i]));
  function view(query, selected) {
    const visible = scope.kiPresentRows(rows,query,{column:1,desc:true},"en");
    const {checked, selectedRows} = scope.kiPresentSelection(index,visible,selected);
    return {columns,rows:visible,selectedRows,selectedCount:checked.size};
  }
  let live = view("",[]);
  scope.kiPacketGrid = () => live;
  const preview = await scope.kiPacketPreview(card);
  live = view("",[0,2]);
  const restored = await scope.kiPacketPreview(card);
  assert.deepEqual(scope.kiPacketRows(restored).rows,[rows[2],rows[0]]);
  live = view("South",[0,2]);
  const hidden = await scope.kiPacketPreview(card);
  assert.equal(hidden.range,"selected");
  assert.deepEqual(scope.kiPacketRows(hidden).rows,[]);
  assert.deepEqual(scope.kiPacketRows({...hidden,range:"view"}).rows,[rows[1]]);
  assert.deepEqual(scope.kiPacketRows({...hidden,range:"all"}).rows,rows);
  assert.equal(scope.kiPacketViewChanged(preview,restored.view),true);
  assert.equal(scope.kiPacketViewChanged(restored,hidden.view),true);
  assert.equal(scope.kiPacketViewChanged(restored,restored.view),false);
  assert.equal(scope.kiPacketViewChanged(preview,{...preview.view,ready:false}),true);
});
