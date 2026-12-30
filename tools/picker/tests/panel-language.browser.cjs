// Switch preferences on the real panel, restart Chrome, and change them
// from a second extension page without closing the first.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

async function settings(page) {
  await page.locator(".wb-topnav-settings > button").click();
  await page.locator("[data-settings-row=models]").waitFor();
}
async function language(page, lang) {
  await page.locator("html[lang="+lang+"]").waitFor();
  const cn = lang === "zh-CN";
  await page.locator("[data-settings-row=models]").filter({hasText:cn ? "模型" : "Models"}).waitFor();
  await page.getByText(cn ? "界面缩放" : "Zoom",{exact:true}).waitFor();
  const labels = await page.locator(".wb-set-row-label").allInnerTexts();
  assert.ok(labels.length>10);
  assert.deepEqual(labels.filter(label=>!label.trim() || label.startsWith("settings.")), [], JSON.stringify(labels));
}
withProfile(async open => {
  await open(false, async page => {
    await settings(page);
    await language(page,"en");
    await page.getByRole("radio",{name:"中文",exact:true}).check();
    await language(page,"zh-CN");
    const theme = page.locator(".wb-set-row").filter({hasText:"界面主题"}).locator("label[title]");
    assert.deepEqual(await theme.evaluateAll(labels=>labels.map(label=>label.title)),["跟随系统","浅色模式","深色模式"]);
    await theme.last().getByRole('radio').check();
    await page.keyboard.press("Control+=");
    await page.waitForFunction(async()=>{
      const saved=await chrome.storage.local.get(["sidepanel_zoom","sidepanel_theme","sidepanel_language"]);
      return saved.sidepanel_zoom===1.1 && saved.sidepanel_theme==="dark" && saved.sidepanel_language==="zh-CN";
    });
  });
  await open(true,async page=>{
    await settings(page);
    await language(page,"zh-CN");
    await page.locator('[data-wb-theme="dark"]').first().waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.style.zoom),"1.1");
    await page.evaluate(()=>{
      const root=document.querySelector(".wb-stage");
      window.hiddenSettings=0;
      const observer=new MutationObserver(()=>{
        if (root.style.visibility==="hidden" && root.querySelector("[data-settings-row=models]")) {
          window.hiddenSettings++;
        }
      });
      observer.observe(root,{attributes:true,attributeFilter:["style"]});
    });
    const second=await page.context().newPage();
    await second.goto(new URL("/pages/options.html",page.url()).href);
    await second.evaluate(()=>chrome.storage.local.set({sidepanel_language:"en",sidepanel_theme:"light",sidepanel_zoom:1}));
    await second.close();
    await page.locator('[data-wb-theme="light"]').first().waitFor();
    assert.equal(await page.evaluate(()=>window.hiddenSettings),0,"settings stay visible as another tab becomes active");
    await language(page,"en");
    assert.equal(await page.evaluate(()=>document.documentElement.style.zoom),"");
  });
  console.log("Panel language, theme and zoom survived restart and updated from a second extension page.");
}).catch(error=>{console.error(error);process.exitCode=1;});
