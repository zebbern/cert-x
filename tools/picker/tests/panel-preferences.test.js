const {test}=require("node:test");
const assert=require("node:assert/strict");

test("a newer appearance setting wins during startup, including across panels",async()=>{
  const {observeAppearance, saveTheme, saveZoom} = await import("../../../pages/panel/appearance.mjs");
  const listeners = new Set(), read = Promise.withResolvers(), writes = [], changes = [];
  const store = {
    local:{get:()=>read.promise,set:async patch=>writes.push(patch)},
    onChanged:{addListener:listener=>listeners.add(listener),removeListener:listener=>listeners.delete(listener)}
  };
  const change=(key,value,area="local")=>{
    for(const listener of listeners)listener({[key]:{newValue:value}},area);
  };
  const off=observeAppearance(patch=>changes.push(patch),store);
  change("sidepanel_theme","dark");
  change("sidepanel_theme","light","session");
  read.resolve({sidepanel_theme:"light",sidepanel_zoom:1.1});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(Object.assign({},...changes),{theme:"dark",zoom:1.1});
  await saveZoom(1.25,store);
  await saveTheme("light",store);
  assert.deepEqual(writes,[{sidepanel_zoom:1.25},{sidepanel_theme:"light"}]);
  change("sidepanel_theme",undefined);
  change("sidepanel_zoom",0);
  assert.deepEqual(Object.assign({},...changes),{theme:"system",zoom:1});
  off();
  assert.equal(listeners.size,0);
});

test("zoom shortcuts follow the same steps as the settings control",async()=>{
  const {zoomShortcut, nextZoom, formatZoom} = await import("../../../pages/panel/appearance.mjs");
  assert.equal(zoomShortcut({key:"+"},1),null);
  assert.equal(zoomShortcut({ctrlKey:true,altKey:true,key:"+"},1),null);
  assert.equal(zoomShortcut({ctrlKey:true,key:"="},1.1),nextZoom(1.1,1));
  assert.equal(zoomShortcut({metaKey:true,key:"_"},1),0.9);
  assert.equal(zoomShortcut({metaKey:true,key:"0"},1.5),1);
  assert.equal(nextZoom(1.5,1),1.5);
  assert.equal(nextZoom(0.8,-1),0.8);
  assert.equal(formatZoom(1.25),"125%");
});

test("editing a tab mention keeps its place in the draft and restores the original text",async()=>{
  const {mentionAt,insertMention,removeMention,mentionCount,withoutMentions,matchingReferences} =
    await import("../../../pages/panel/mentions.mjs");
  const draft = "Compare @lib with the notes";
  const range = mentionAt(draft,12);
  assert.deepEqual(range,{start:8,end:12,query:"lib"});
  const result=insertMention(draft,range);
  assert.equal(mentionCount(result),1);
  assert.equal(withoutMentions(result),"Compare  with the notes");
  assert.equal(removeMention(result,0),withoutMentions(result));
  assert.equal(removeMention(result,1),result);
  assert.equal(mentionAt("Use @tab later"),null);
  assert.equal(mentionAt(result),null);
  const tabs=[{id:1,title:"Library",url:"https://example.invalid"},
              {id:2,title:"Book list",url:"https://books.invalid"}];
  assert.deepEqual(matchingReferences(tabs," LIB "),[tabs[0]]);
  assert.deepEqual(matchingReferences(tabs,"books.invalid"),[tabs[1]]);
});
