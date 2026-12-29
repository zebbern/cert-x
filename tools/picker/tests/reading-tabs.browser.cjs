// Three local articles in one disposable window. No external controller or model.
const assert = require("node:assert/strict"), path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA,"npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root=path.resolve(__dirname,"../../.."), origin="https://library.test/";
async function check(ctx){
  const worker=ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  const base="chrome-extension://"+new URL(worker.url()).host;
  await ctx.route(origin+"**", route => {
    return route.fulfill({contentType:"text/html",body:"<title>Minutes</title><p>The room opens at noon.</p>"});
  });
  const page=await ctx.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.setDefaultTimeout(10000);
  await page.goto(base+"/pages/options.html");
  await worker.evaluate(()=>chrome.storage.local.set({sidepanel_language:"en", sidepanel_theme:"dark"}));
  async function article(part){
    const tab=await ctx.newPage();
    await tab.goto(origin+part);
    return tab;
  }
  const april=await article("april"), may=await article("may"), june=await article("june");
  const home = await worker.evaluate(async url=>{
    const articles=(await chrome.tabs.query({})).filter(tab=>tab.url?.startsWith(url));
    if(articles.length!==3) throw Error("Three local pages required");
    await chrome.tabs.group({tabIds:articles.map(t=>t.id)});
    return articles.find(t=>t.url.endsWith("/june")).id;
  },origin);
  await page.bringToFront();await page.goto(base+"/pages/sidepanel.html?tabId="+home);
  await page.locator(".ki-profile-control select:enabled").waitFor();
  await page.mouse.move(3,300);
  const edit=page.locator(".wb-editor").first(), options=page.locator(".wb-tab-mention-item");
  const selected=page.locator(".wb-tab-mention-item.is-highlighted");
  const button=name=>page.getByRole("button",{name,exact:true});
  const enter=async query=>{await edit.fill("");await edit.click();await page.keyboard.type("@"+query);};
  await enter("Minutes");
  await options.nth(2).waitFor();
  for(const part of ["april","may","june"]) {
    const row=options.filter({hasText:"/"+part});
    assert.equal(await row.count(),1);
    assert.match(await row.getAttribute("aria-label"),new RegExp("/"+part));
  }
  await page.keyboard.press("Escape");
  await enter("nogo");
  await button("Clear search").click();
  await options.nth(2).waitFor();
  await page.keyboard.press("Escape");
  for(const [tab,month] of [[april,"April"],[may,"May"],[june,"June"]])await tab.evaluate(m=>document.title="Minutes "+m,month);
  await enter("Minutes");
  await selected.filter({hasText:"Minutes April"}).waitFor();
  await page.keyboard.press("ArrowDown");
  await selected.filter({hasText:"Minutes May"}).waitFor();
  await april.close();
  await page.waitForFunction(()=>document.querySelectorAll(".wb-tab-mention-item").length===2);
  assert.match(await selected.innerText(),/Minutes May/);
  await page.keyboard.press("Enter");
  const chip=page.locator(".wb-editor-chip");
  await chip.waitFor();
  assert.equal(await chip.innerText(),"Minutes May");
  await chip.locator(".wb-editor-chip-label").click();
  await page.locator(".ki-reference-review[open]").waitFor();
  await may.goto(origin+"august");
  await button("Use current page").waitFor();
  assert.match(await page.locator(".ki-reference-row").innerText(),/august/);
  assert.match(await chip.getAttribute("title"),/may/);
  await button("Use current page").click();
  await button("Use current page").waitFor({state:"hidden"});
  assert.match(await chip.getAttribute("title"),/august/);
  await may.close();
  await button("Keep original link").click();
  assert.equal(await chip.count(),0);
  assert.match(await edit.innerText(),/library\.test\/august/);
  await enter("Minutes");
  await options.first().waitFor();
  await june.evaluate(()=>document.title="Different");
  await page.getByText("No matching pages in this tab group.",{exact:false}).first().waitFor();
  await page.keyboard.press("Enter");
  assert.equal(await chip.count(),0);
  assert.deepEqual(errors,[]);
  console.log("Duplicate tabs, zero matches, keyboard choice across removal, changed and closed references passed.");
}
(async()=>{
  const ctx=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),
    viewport:{width:410,height:844},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND"]});
  try{await check(ctx);} finally{await ctx.close();}
})().catch(e=>{console.error(e.stack?.slice(0,690));process.exitCode=1;});
