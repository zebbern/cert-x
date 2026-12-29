const test=require("node:test"), assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const root=path.resolve(__dirname,"../../..");
const ui=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root,"tools/picker/src/ki-tab-references.js"),"utf8"),ui);
const panel=fs.readFileSync(path.join(root,"chunks/sidepanel-CUbsl7eV.js"),"utf8");
const a=panel.indexOf("function kD(e,t){let n=e=>"),b=panel.indexOf("function FD(e){switch(e.kind){",a);
assert.ok(a>0&&b>a);
vm.runInContext(panel.slice(a,b),ui);

test("the current page is identified by stable ID after a reordering or a removal",()=>{
  assert.equal(ui.kiReferenceIndex([{id:5},{id:6}],5),0);
  assert.equal(ui.kiReferenceIndex([{id:6},{id:5}],5),1);
  assert.equal(ui.kiReferenceIndex([{id:6}],5),-1);
  assert.equal(ui.kiReferenceIndex([],null),-1);
});
test("keeping one original link preserves a second placeholder and all typed text",()=>{
  const text="A \uFFFC and B \uFFFC done.";
  const replacement=ui.kiReferenceAsText(text,1,{title:"Article",url:"https://example.org/reading"});
  assert.equal(replacement.text,"A \uFFFC and B Article (https://example.org/reading) done.");
  assert.equal(replacement.text.slice(replacement.caret)," done.");
  assert.equal(ui.kiReferenceAsText(text,2,{title:"Wrong"}),null);
});
test("two identical sentences from different documents retain their own source",()=>{
  const old={id:"first",kind:"selection",text:"Doors open at noon.",source:{url:"https://example.org/april",title:"April"}};
  const next={...old,id:"second",text:"Doors open\nat noon.",source:{url:"https://example.org/may",title:"May"}};
  assert.equal(ui.AD([old],next)[0].source.title,"May");
  const pinned=ui.jD([{...old,pinned:true}],next,6);
  assert.deepEqual(Array.from(pinned,r=>r.source.title),["April","May"]);
  assert.equal(ui.jD(pinned,{...next,text:old.text},6).length,2,"Same-source whitespace changes don't multiply quotations");
  assert.equal(ui.MD(pinned,{text:next.text,url:next.source.url,card:"unrelated"}).length,2);
  assert.equal(ui.ND(pinned,"first",next).length,1);
});
