// A Chrome profile with the shipped v1 record layout. Exercise the new
// store through its public interface, without loading the worker or providers.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {chromium} = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");
const origin = "https://history.invalid";

test("a v1 chat can be resumed, renamed, backed up and deleted without damaging a sibling", async t => {
  const browser = await chromium.launch({executablePath:require("../../chromium-path.cjs"),headless:true});
  t.after(()=>browser.close());
  const page = await browser.newPage();
  await page.route("**/*",route=>{
    const {origin:host,pathname} = new URL(route.request().url());
    if (host !== origin) return route.abort();
    if (pathname === "/") return route.fulfill({contentType:"text/html",body:"<!doctype html><title>Chat history</title>"});
    if (!/^\/background\/(?:chat|documents)\/[\w-]+\.mjs$/.test(pathname)) return route.abort();
    return route.fulfill({path:path.join(root,pathname),contentType:"text/javascript"});
  });
  await page.goto(origin);
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open("webbridge-conversations",1);
    request.onupgradeneeded=()=>{
      const db=request.result;
      const rows=db.createObjectStore("records",{autoIncrement:true});
      rows.createIndex("by_chat","chatId");
      const files=db.createObjectStore("blobs",{keyPath:["chatId","blobId"]});
      const chats=db.createObjectStore("chats",{keyPath:"chatId"});
      chats.add({chatId:"other-owner",userId:"librarian",title:"Other shelf",lastActiveAt:5,degradedAt:6});
      files.put({chatId:"other-owner",blobId:"doc",data:"private shelf"});
      for(const id of ["first","next"]){
        chats.add({chatId:id,userId:"reader",title:id,lastActiveAt:10,createdAt:1,bytes:42,browserSession:"old"});
        rows.add({chatId:id,record:{type:"turn.prompt",text:"Book club",time:10}});
        files.put({chatId:id,blobId:"doc",data:"old content"});
      }
    };
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{request.result.close(); resolve();};
  }));
  await page.reload();
  const result=await page.evaluate(async()=>{
    const {transcripts}=await import("/background/chat/store.mjs");
    const {createHistory}=await import("/background/chat/history.mjs");
    const removed=[];
    const history=createHistory({
      removeWriting:id=>removed.push(id),
      retentionState:async()=>({chats:{},pending:{},writing:new Set()}),
    });
    for(const [id,text] of [["book","Find the book club on Reddit"],["summary","请帮我做这个页面的摘要"],["link","https://example.org/"]]) {
      await transcripts.begin(id,"new");
      await history.recordPrompt(id,text,"reader",11);
      await history.recordPrompt(id,"A follow-up","reader",12);
    }
    const titles=(await history.list("reader",new Set())).filter(row=>["book","summary","link"].includes(row.chatId));
    const old=await transcripts.read("first");
    const data=await transcripts.readAttachment("first","doc");
    const resumed=await transcripts.begin("first","new");
    await transcripts.append("first",{type:"turn.ended",reason:"end_turn",time:11});
    await transcripts.storeAttachment("first","other","abc");
    await transcripts.discardAttachments("first",["other","missing"]);
    const updated=await history.rename("first","  New   title  ");
    const more=await transcripts.read("first");
    const removedBlob=await transcripts.readAttachment("first","other");
    await history.importCopies([{id:"copy",date:15,title:"Poems",messages:[{role:"user",text:"Verse"}],kept:true}],"reader");
    const archive=(await history.list("reader",new Set())).find(row=>row.archived);
    const copy=(await transcripts.read(archive.chatId))[0];
    await history.remove("first");
    await history.recover("reader",new Set());
    await history.archive("other-owner","reader",new Set());
    const otherData=await transcripts.readAttachment("other-owner","doc");
    return {titles,otherData,old,data,resumed,updated,more,removed,removedBlob,copy,
      missing:await transcripts.read("first"),gone:await transcripts.readAttachment("first","doc"),
      sibling:await transcripts.read("next"),siblingData:await transcripts.readAttachment("next","doc"),
      otherUser:await history.list("other",new Set())};
  });
  assert.deepEqual(Object.fromEntries(result.titles.map(row=>[row.chatId,row.title])),{
    book:"Book Club",summary:"页面总结",link:"https://example.org/",
  });
  assert.deepEqual(result.old,[{type:"turn.prompt",text:"Book club",time:10}]);
  assert.equal(result.data,"old content");
  assert.deepEqual(result.resumed,{existed:true,sessionChanged:true});
  assert.equal(result.updated,"New title");
  assert.deepEqual(result.more,[...result.old,{type:"turn.ended",reason:"end_turn",time:11}]);
  assert.equal(result.removedBlob,undefined);
  assert.equal(result.copy.type,"cert-x.chats");
  assert.equal(result.copy.chat.title,"Poems");
  assert.equal(result.otherData,"private shelf","recovery must not remove another owner's attachments");
  assert.deepEqual(result.removed,["first"]);
  assert.deepEqual(result.missing,[]);
  assert.equal(result.gone,undefined);
  assert.deepEqual(result.sibling,result.old);
  assert.equal(result.siblingData,"old content");
  assert.deepEqual(result.otherUser,[]);
});
