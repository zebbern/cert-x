const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../../../src/adapters/ki-live.js"), "utf8");
const views = source.slice(source.indexOf("function kiDialogLabel("), source.indexOf("function KiLivebar("));

function fixture() {
  const announcements = [], body = {};
  let ref, focuses = 0;
  const element = (type, props) => ({type, ...props});
  const ui = vm.createContext({
    A:{jsx:element, jsxs:element},
    _:{
      useRef:initial=>ref ??= {current:initial},
      useState:initial=>[announcements.at(-1) ?? initial, value=>announcements.push(value)],
      useEffect:run=>run(),
    },
    tr:()=>"Book club", kiPendingQuestion:items=>items[0],
    kiRunOf:()=>({notices:[]}),kiLiveCopy:{en:{}},kiTruncationNotice:()=>false,
    document:{body, activeElement:body,querySelector:()=>({focus(){focuses++;}})},
  });
  vm.runInContext(views,ui);
  return {ui,announcements,focuses:()=>focuses};
}

test("a single native dialog names its tab and only gives instructions once the chat stops", () => {
  const {ui} = fixture();
  for (const [type, action, zhAction] of [
    ["alert",/Dismiss/,/关闭/],["confirm",/OK or Cancel/,/确定或取消/],
    ["prompt",/cancel/,/取消/],["beforeunload",/Choose whether to leave/,/选择留在此页或离开/],
  ]) {
    const dialogs = [{type,tabId:17,message:"Page content"}];
    for (const [lang, tab, hint] of [["en","Tab 17",action],["zh-CN","标签页 17",zhAction]]) {
      const label = running => ui.KiNativeDialogBanner({dialogs,running,lang}).children[0].children;
      assert.ok(label(true).includes(tab));
      assert.match(label(true),/cert-x/);
      assert.doesNotMatch(label(true),hint);
      assert.match(label(false),hint);
      assert.doesNotMatch(label(false),/cert-x|Page content/);
    }
  }
});

test("the polite status tracks changes without repeating the same dialog or moving focus", () => {
  const {ui,announcements,focuses} = fixture();
  const dialogs=[{tabId:3,type:"prompt"},{tabId:11,type:"alert"}];
  const render = (running, current, items=[]) => ui.KiResponseStatus({running,items,dialogs:current,lang:"en"});
  assert.equal(render(true,dialogs).role,"status");
  render(true,structuredClone(dialogs));
  assert.equal(announcements.length,1);
  assert.match(announcements[0],/Tab 3 .*Browser prompt open.*Tab 11 .*Browser alert open/);
  render(false,dialogs);
  assert.match(announcements.at(-1),/cancel.*Dismiss/);
  render(false,[]);
  assert.equal(announcements.at(-1),"Response complete");
  assert.equal(focuses(),0);
  render(true,[],[{id:"book",args:{question:"Which day?"}}]);
  assert.equal(announcements.at(-1),"Answer needed. Which day?");
  render(true,[]);
  assert.equal(focuses(),1);
});

test("dialog history preserves actual text and never prints raw receipts for empty messages", () => {
  const {ui} = fixture();
  for (const lang of ["en","zh-CN"]) {
    const history = message => ui.KiDialogHistory({lang,item:{output:JSON.stringify({
      tabId:6, interrupted:true, dialog:{type:"prompt", message}, extra:"hidden detail",
    })}}).children;
    const [summary,text] = history("Reading club?");
    assert.match(summary.children,/6/);
    assert.equal(text.children,"Reading club?");
    for (const value of ["",null,"  ",undefined]) {
      const fallback = history(value)[1].children;
      assert.ok(fallback.trim());
      assert.doesNotMatch(fallback,/hidden detail|[{}]/);
    }
  }
});
