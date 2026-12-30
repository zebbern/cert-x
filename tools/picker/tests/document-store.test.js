const {test} = require("node:test");
const assert = require("node:assert/strict");

test("editing a text-only record preserves its original key, version and bookmarks on export", async () => {
  const store = await import("../../../background/documents/store.mjs");
  const {kiTextBackup} = await import("../../../background/documents/backup.mjs");
  const id = "chat:one";
  const records = {"ki_writing:chat:one": "Draft", "ki_writing_meta:other:old": {}};
  const local = {
    getKeys: async () => Object.keys(records),
    get: async keys => Object.fromEntries(keys.map(k => [k, records[k]])),
    set: async update => Object.assign(records,update),
  };
  const locks = { request(name, run) { assert.equal(name,"ki_writing:chat:one"); return run(); } };
  const before = await store.kiWritingRead(id,local);
  assert.equal(before.revision,1);
  await store.kiWritingCommit(id, {title:"Invitation",original:"First",expectedText:"Draft",
    expectedRevision:1,text:"Draft\nSecond",bookmarks:[1],versionName:"Review"},local,locks);
  assert.equal(records["ki_writing:chat:one"],"Draft\nSecond");
  assert.equal(records["ki_writing_meta:chat:one"].revision,2);
  const index = await store.kiDocumentIndex(local);
  assert.deepEqual([...index.keys()],["chat"]);
  const docs = await store.kiLocalWriting({chatId:"chat"},[],index.get("chat"),local);
  const chat = kiTextBackup({id:"chat",title:"Book club",date:1,kept:true,
    messages:[{role:"user",text:"Write an invitation"}],documents:docs});
  const [copy] = chat.documents;
  assert.equal(copy.original,"First");
  assert.deepEqual(copy.bookmarks,[1]);
  assert.equal(copy.versions[0].name,"Review");
  assert.equal(copy.versions[0].text,copy.text);
  assert.equal(copy.versions[0].revision,2);
});

test("chat removal clears only that chat's saved documents, drafts and previews", async () => {
  const {kiClearWriting} = await import("../../../background/documents/store.mjs");
  function area(names) {
    const keys = new Set(names);
    return {getKeys:async () => [...keys], remove:async list=>list.forEach(name=>keys.delete(name))};
  }
  const local = area(["ki_writing:a:p","ki_writing_meta:a:p","ki_writing:ab:p","unrelated"]);
  const session = area(["ki_table:a:p","ki_chart:a:p","ki_writing_draft:a:p","ki_writing_draft:ab:p"]);
  await kiClearWriting("a",{local,session});
  assert.deepEqual(await local.getKeys(),["ki_writing:ab:p","unrelated"]);
  assert.deepEqual(await session.getKeys(),["ki_writing_draft:ab:p"]);
});

test("failed restore releases its queue and later concurrent restores import just once", async () => {
  const {createChatArchive}=await import("../../../background/documents/archive.mjs");
  const chat={id:"n",title:"Invitation",date:1,kept:true,messages:[{role:"assistant",text:"Welcome"}]};
  const entries=[], records=new Map();
  let fail=true;
  const archive=createChatArchive({
    userId:async()=>"reader", active:async()=>new Set(), list:async()=>entries,
    context:async()=>({chats:{}}),pending:async()=>({}), local:{getKeys:async()=>[]},
    read:async id=>records.get(id),
    insert:async chats=>{
      if (fail) { fail=false; throw Error("Write failed"); }
      for (const item of chats) {
        const chatId="archive-"+entries.length;
        records.set(chatId,[{type:"cert-x.chats",chat:item}]);
        entries.push({chatId,title:item.title,archived:true,archiveSource:item.id});
      }
    }
  });
  const restore=()=>archive.kiRunBackup({op:"restore",data:{format:"cert-x.chats",version:1,chats:[chat]}});
  await assert.rejects(restore(),/Write failed/);
  const results=await Promise.all([restore(),restore()]);
  assert.deepEqual(results.map(row=>row.restored),[1,0]);
  assert.equal(results[1].unchanged,1);
  assert.equal(entries.length,1);
});
