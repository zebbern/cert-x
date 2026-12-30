const { test } = require("node:test");
const assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");

const read = name => fs.readFileSync(path.join(__dirname, "../../../src/adapters/" + name + ".js"), "utf8");
const backupFormat = require("../../../background/documents/backup.mjs");
const documents = require("../../../background/documents/store.mjs");
const {createChatArchive} = require("../../../background/documents/archive.mjs");
const chat = {
  title: "Reading club", id: "book", date: 12345, kept: true,
  messages: [{ role: "user", text: "book list" }, { role: "assistant", text: "Poetry" }],
};
function archive(extra={}) {
  const scope = vm.createContext({
    ...extra, ...backupFormat, createChatArchive,
    chatHistory:{list:(...args)=>scope.Lk(...args),importCopies:(...args)=>scope.kiImportTextChats(...args)},
    kiDocumentIndex:()=>documents.kiDocumentIndex(extra.chrome.storage.local),
    kiLocalWriting:(entry,items,ids)=>documents.kiLocalWriting(entry,items,ids,extra.chrome.storage.local),
  });
  vm.runInContext(read("ki-archive-worker")+"\nObject.assign(globalThis,kiDocumentArchive)", scope);
  return scope;
}
test("search returns exact replayed messages, no internal records, and the same archive IDs as the reader", async () => {
  const scope = archive();
  const original = [
    { kind:"user", id:"ask", text:"What kind of POETRY?" },
    { kind:"tool", id:"internal", text:"Poetry" },
    { kind:"assistant", id:"answer", text:"Long introduction ".repeat(80) + "Poetry by the fire" },
  ];
  scope.AI = async id => id==="backup" ? [{type:"cert-x.chats",chat}] : [];
  scope.rI = async () => ({items:original});
  const live = {chatId:"original",title:"Club"}, backup = {chatId:"backup",title:"Reading group",archived:true};
  const search = async (entry,query) => scope.kiHistoryHits(entry,await scope.kiHistoryTimeline(entry),query);
  const hit = await search(live,"poetry");
  assert.deepEqual(Array.from(hit.hits,h=>h.messageId),["ask","answer"]);
  assert.deepEqual(Array.from(hit.hits,h=>h.messageIndex),[0,1]);
  assert.match(hit.hits[1].snippet,/^….*Poetry by the fire/);
  assert.equal((await search(backup,"poetry")).hits[0].messageId,"archive-1");
  assert.equal((await search(live,"club")).hits.length,0);
  assert.equal(await search(live,"missing"),null);
});

test("search delivers the first match while replay is pending, and disconnect skips stale replays", async () => {
  const scope=archive(), reads=[], replayed=[];
  const waiting=Promise.withResolvers(), resume=Promise.withResolvers();
  Object.assign(scope, {
    AbortController, chrome:{runtime:{id:"sample",getURL:path=>"chrome-extension://sample/"+path}},
    historyOwner:async()=>"local",activeHistoryChats:async()=>new Set(),kiPendingHistory:async()=>({deleted:{expiresAt:1000}}),
    Lk:async()=>["deleted","first","second","third"].map(chatId=>({chatId,title:"Club"})),
    AI:async id=>{
      reads.push(id);
      if (id==="second" && reads.length===2) {waiting.resolve(); await resume.promise;}
      return id;
    },
    rI:async id=>{replayed.push(id);return {items:[{kind:"assistant",id,text:id+" chapter"}]};},
  });
  function open() {
    let start, cancel;
    const rows=[];
    scope.kiHistorySearchPort({
      name:"ki-history-search",sender:{id:"sample",url:"chrome-extension://sample/pages/sidepanel.html"},
      onMessage:{addListener:fn=>{start=fn;},removeListener:()=>{}},
      onDisconnect:{addListener:fn=>{cancel=fn;}},postMessage:row=>rows.push(row),
    });
    return {start,cancel,rows};
  }
  const prior=open(), old=prior.start({query:"CHAPTER"});
  await Promise.race([waiting.promise,old.then(()=>{throw Error("Search ended before the second replay: "+JSON.stringify(prior.rows));})]);
  assert.deepEqual(prior.rows.map(row=>row.chatId),["first"]);
  prior.cancel();
  const next=open();
  await next.start({query:"third"});
  assert.equal(next.rows[0].hits[0].messageId,"third");
  assert.equal(next.rows[1].done,true);
  resume.resolve();
  await old;
  assert.equal(prior.rows.length,1,"A closed panel cannot receive the late hit");
  assert.deepEqual(reads,["first","second","first","second","third"]);
  assert.deepEqual(replayed,["first","first","second","third"]);
});
test("a legacy saved document protects its parent and recovers original text and title", async () => {
  const saved = {"ki_writing:older:t1":"Local edit", "unrelated":"Other"};
  const scope = archive({chrome:{storage:{local:{
    getKeys:async()=>Object.keys(saved), get:async keys=>Object.fromEntries(keys.map(k=>[k,saved[k]]))
  }}}});
  const index = await scope.kiDocumentIndex();
  assert.equal(index.size,1);
  const [doc] = await scope.kiLocalWriting({chatId:"older",title:"Chat",lastActiveAt:110},[
    {name:"create_document",toolCallId:"t1",args:{title:"Title",text:"Original"}}
  ],index.get("older"));
  assert.deepEqual([doc.title,doc.original,doc.text,doc.revision],["Title","Original","Local edit",1]);
});
test("optional document versions are validated and exclude extra fields", () => {
  const scope=archive();
  const doc={title:"Letter",original:"Hi",text:"Hello",revision:2,updatedAt:120,
    versions:[{name:"Review",text:"Dear readers",revision:1,updatedAt:109}]};
  const backup=scope.kiTextBackup({...chat,documents:[{...doc,unrelated:"omit"}]});
  assert.deepEqual(JSON.parse(JSON.stringify(backup.documents)),[doc]);
  assert.throws(()=>scope.kiTextBackup({...chat,documents:[{...doc,versions:[{name:null}]}]}),/invalid/);
});
test("restored document line bookmarks survive export, reload, archive search and re-export", async () => {
  const doc = {title:"Club note",text:"First\nMiddle\nFinal",original:"First",revision:2,updatedAt:123,versions:[],bookmarks:[0,2]};
  const stored = {"ki_writing:book:card":doc.text, "ki_writing_meta:book:card":doc};
  const live = {chatId:"book",title:chat.title,lastActiveAt:chat.date};
  let list=[live], backup, pending={book:{expiresAt:1000}};
  const scope = archive({
    chrome:{storage:{local:{getKeys:async()=>Object.keys(stored),get:async()=>structuredClone(stored)}}},
    historyOwner:async()=>"",activeHistoryChats:async()=>new Set(),Lk:async()=>list,kiContextLoad:async()=>({chats:{}}),
    kiPendingHistory:async()=>pending,AI:async()=>backup?[{type:"cert-x.chats",chat:backup}]:[],
    rI:async()=>({items:chat.messages.map(({role,text})=>({kind:role,text}))}),
  });
  const request=scope.kiRunBackup;
  assert.equal((await request({op:"documents"})).documents.length,0);
  pending={};
  const exported=await request({op:"export",ids:["book"],documents:true});
  backup=JSON.parse(JSON.stringify(exported.data.chats[0]));
  assert.deepEqual(backup.documents[0].bookmarks,doc.bookmarks);
  list=[{...live,chatId:"copy",archiveSource:"book",archived:true,documentCount:1}];
  const matches=[];
  await scope.kiSearchHistory("poetry", new AbortController().signal, row => matches.push(row));
  assert.equal(matches[0].chatId,"copy");
  assert.deepEqual([...(await request({op:"documents"})).documents[0].bookmarks],doc.bookmarks);
  const copy=await request({op:"export",ids:["copy"],documents:true});
  assert.deepEqual(JSON.parse(JSON.stringify(copy.data.chats[0])),backup);
  assert.equal((await request({op:"preview",data:copy.data})).unchanged,1);
  for(const bookmarks of [[3],[-1],[1,1],[2,0],["line"],"0"])
    assert.throws(()=>scope.kiBackupDocument({...doc,bookmarks}),/invalid/);
});
test("backup normalizes only the visible text and known display settings", () => {
  const scope = archive();
  const normalized = scope.kiTextBackup({ ...chat, privateData: "omit", messages: chat.messages.map(m => ({ ...m, attachments: ["omit"] })) });
  assert.deepEqual(JSON.parse(JSON.stringify(normalized)), chat);
  const preferences = scope.kiBackupDisplay({sidepanel_theme:"dark", sidepanel_language:"unknown",sidepanel_zoom:500,other:"omit"});
  assert.deepEqual({ ...preferences }, {sidepanel_theme:"dark"});
  for(const entry of [{messages:[]},{id:""},{date:-1},{messages:[{role:"other",text:"ignore"}]}]) {
    assert.throws(() => scope.kiTextBackup({...chat,...entry}),/invalid/);
  }
});
test("new and conflicting records can coexist and repeated imports do not duplicate identical copies", () => {
  const scope = archive(), edited = {...chat,title:"Updated title"}, other = {...chat,id:"other"};
  const preview=scope.kiPlanBackup([chat,edited,other],[chat],false);
  assert.deepEqual([preview.added,preview.unchanged,preview.conflicts],[1,1,1]);
  assert.deepEqual([...preview.insert],[other]);
  const restore=scope.kiPlanBackup([chat,edited,other,edited],[chat],true);
  assert.deepEqual([...restore.insert],[edited,other]);
  const second=scope.kiPlanBackup([chat,edited,other],[chat,...restore.insert],true);
  assert.equal(second.unchanged,3);
  assert.equal(second.insert.length,0);
});
test("kept draft snapshots never include file bytes, previews, tab references or paths", () => {
  const scope = vm.createContext({});
  vm.runInContext(read("ki-kept-drafts"),scope);
  const snapshot=scope.kiDraftContents("read \uFFFCthis",[
    {kind:"file", fileName:"C:\\temp\\example.txt", text:"local data"},
    {kind:"image", fileName:"folder/logo.png", imageUrl:"image preview"},
    {kind:"selection",fileName:"ignored.txt",text:"selection"},
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)),{text:"read this",names:["example.txt","logo.png"]});
});
