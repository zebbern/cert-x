const test=require("node:test"), assert=require("node:assert/strict");
const ui=require("../../../pages/documents/references.mjs");
test("reference labels display the host and path but omit query strings, fragments and credentials",()=>{
  assert.equal(ui.kiReferenceLabel({title:"Notes",url:"https://club.test/April%20Minutes?secret=value#start"}),"Notes · club.test/April Minutes");
  assert.equal(ui.kiReferenceLabel({title:"Blank",url:"https://name@club.test/"}),"Blank");
  assert.equal(ui.kiReferencePath({url:"https://club.test/%ZZ"}),"club.test/%ZZ");
  assert.equal(ui.kiReferencePath({url:"https://club.test/"}),"club.test");
});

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
  assert.equal(ui.stageSelection([old],next)[0].source.title,"May");
  const pinned=ui.pinSelection([{...old,pinned:true}],next,6);
  assert.deepEqual(Array.from(pinned,r=>r.source.title),["April","May"]);
  assert.equal(ui.pinSelection(pinned,{...next,text:old.text},6).length,2,"Same-source whitespace changes don't multiply quotations");
  assert.equal(ui.clearSelection(pinned,{text:next.text,url:next.source.url,card:"unrelated"}).length,2);
  assert.equal(ui.toggleSelection(pinned,"first",next).length,1);
});
