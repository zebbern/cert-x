// A browser exit can happen before end-of-turn retention has run. Exercise
// recovery on the next launch without requiring a historical account.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

withProfile(async open => {
  await open(false,async page=>{
    await page.evaluate(async()=>{
      const {chatRecords,transcripts} = await import("/background/chat/store.mjs");
      for (let number=1; number<=11; number++) {
        const id="book-"+number;
        await transcripts.begin(id,"old-window");
        await chatRecords.change(id,()=>({title:"Book "+number,lastActiveAt:number,userId:""}));
      }
      await transcripts.begin("interrupted","old-window");
      await transcripts.begin("kept","old-window");
      await chatRecords.change("kept",()=>({title:"Kept draft",userId:"",lastActiveAt:1,degradedAt:2}));
      const {ki_contexts}=await chrome.storage.local.get("ki_contexts");
      await chrome.storage.local.set({ki_contexts:{...ki_contexts,
        chats:{...ki_contexts?.chats,kept:{kept:true}}}});
      await transcripts.begin("other-owner","old-window");
      await chatRecords.change("other-owner",()=>({userId:"previous",lastActiveAt:1,degradedAt:2}));
      await transcripts.storeAttachment("other-owner","minutes","original text");
    });
  });
  await open(true,async(page,respond,requests)=>{
    const result=await page.evaluate(async()=>{
      const {chatRecords,transcripts} = await import("/background/chat/store.mjs");
      const history=await chrome.runtime.sendMessage({type:"HISTORY_LIST"});
      return {
        books:history.entries.map(row=>row.title).filter(title=>title.startsWith("Book ")),
        kept:await chatRecords.get("kept"),
        interrupted:await chatRecords.get("interrupted"),
        other:await transcripts.readAttachment("other-owner","minutes"),
      };
    });
    assert.deepEqual(result.books,Array.from({length:10},(_,i)=>"Book "+(11-i)));
    assert.equal(result.interrupted,undefined);
    assert.equal(result.kept.title,"Kept draft","cleanup cannot discard a kept record on a storage failure");
    assert.equal(result.other,"original text");
    assert.equal(requests.length,0);
    console.log("Accountless startup retained ten ordinary chats and left the other owner untouched.");
  });
}).catch(error=>{console.error(error);process.exitCode=1;});
