const {test}=require("node:test");
const assert=require("node:assert/strict");
const ui = () => import("../../../pages/i18n/language.mjs");

test("English and Chinese keep the same labels and preserve untrusted placeholder text literally",async()=>{
  const {translate}=await ui();
  assert.equal(translate("en","header.history"),"Chat history");
  assert.equal(translate("zh-CN","header.history"),"会话历史");
  assert.equal(translate("en","history.rename",{title:"A $& {title}"}),'Rename "A $& {title}"');
  assert.equal(translate("zh-CN","history.rename",{title:"春天"}),"重命名「春天」");
  assert.equal(translate("en","toast.zoom"),"Zoom {value}");
  assert.equal(translate("fr","common.close"),"Close");
  assert.equal(translate("en","unknown.label"),"unknown.label");
});

test("every message can be switched between languages without losing a placeholder",async()=>{
  const en=(await import("../../../pages/i18n/en.mjs")).default;
  const zh=(await import("../../../pages/i18n/zh-CN.mjs")).default;
  assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort());
  for(const key of Object.keys(en)){
    const tokens=value=>value.match(/\{\w+\}/g)?.sort() || [];
    assert(en[key].trim() && zh[key].trim(),key);
    assert.deepEqual(tokens(en[key]),tokens(zh[key]),key);
  }
});

test("a mid-startup language change wins over a slow read and listeners can detach",async t=>{
  const snapshot=Promise.withResolvers(), listeners=new Set(), writes=[];
  const saved=globalThis.chrome;
  t.after(()=>{if(saved) globalThis.chrome=saved; else delete globalThis.chrome;});
  globalThis.chrome={
    i18n:{getUILanguage:()=>"zh-TW"},
    storage:{
      local:{get:()=>snapshot.promise,set:async value=>writes.push(value)},
      onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)}
    }
  };
  const {initializeLanguage,currentLanguage,onLanguageChange,setLanguage}=await ui();
  assert.equal(currentLanguage(),"zh-CN");
  const changes=[],off=onLanguageChange(lang=>changes.push(lang));
  const a=initializeLanguage(), b=initializeLanguage();
  const send=(area,value)=>{for(const fn of listeners)fn({sidepanel_language:{newValue:value}},area);};
  send("session","en");
  send("local","en");
  snapshot.resolve({sidepanel_language:"zh-CN"});
  await Promise.all([a,b]);
  assert.equal(currentLanguage(),"en");
  off();
  send("local","zh-CN");
  assert.deepEqual(changes,["en"]);
  assert.equal(currentLanguage(),"zh-CN");
  await setLanguage("en");
  assert.deepEqual(writes,[{sidepanel_language:"en"}]);
});
