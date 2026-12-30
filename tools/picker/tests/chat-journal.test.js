const {test}=require("node:test");
const assert=require("node:assert/strict");
const api=()=>import("../../../background/chat/journal.mjs");

test("flushing a chat includes pending attachment writes without blocking another chat",async()=>{
  const {createJournal}=await api();
  const attachment=Promise.withResolvers(), write=Promise.withResolvers(), started=Promise.withResolvers();
  const stored=[];
  const journal=createJournal({
    async append(chatId,row){
      if(row.type==="prompt"){started.resolve();await write.promise;}
      stored.push([chatId,row.type]);
    }
  });
  journal.enqueue("a",async()=>{await attachment.promise;return {type:"prompt"};});
  journal.enqueue("a",()=>({type:"reply"}));
  journal.enqueue("b",()=>({type:"other"}));
  await journal.flush("b");
  assert.deepEqual(stored,[["b","other"]]);
  attachment.resolve();
  await started.promise;
  assert.equal(stored.length,1);
  write.resolve();
  await journal.flush("a");
  assert.deepEqual(stored,[["b","other"],["a","prompt"],["a","reply"]]);
});

test("a failed append reports the chat once and never saves a reply without the failed prompt",async()=>{
  const {createJournal}=await api();
  const attempts=[], failures=[];
  const journal=createJournal({
    async append(id,row){
      attempts.push([id,row]);
      if(id==="a")throw Error("storage full");
    },
    onDegraded:(id,error)=>failures.push([id,error.message]),
  });
  journal.enqueue("a",()=>"prompt");
  journal.enqueue("a",()=>"orphaned");
  await journal.flush("a");
  assert.equal(journal.isDegraded("a"),true);
  journal.enqueue("a",()=>"another reply");
  journal.enqueue("b",()=>"still working");
  await Promise.all([journal.flush("a"),journal.flush("b")]);
  assert.deepEqual(attempts,[["a","prompt"],["b","still working"]]);
  assert.deepEqual(failures,[["a","storage full"]]);
  assert.equal(journal.isDegraded("b"),false);
});

test("simultaneous chats share the saved browser-session identity",async()=>{
  const {browserSession}=await api();
  let stored={}, writes=0;
  const session={get:async()=>({...stored}),set:async patch=>{Object.assign(stored,patch);writes++;}};
  const get=browserSession(session);
  const [first,second]=await Promise.all([get(),get()]);
  assert.ok(first);
  assert.equal(first,second);
  assert.equal(stored["wb-browser-session"],first);
  assert.equal(await browserSession(session)(),first,"worker restart reuses this browser's session");
  assert.equal(writes,1);
});
