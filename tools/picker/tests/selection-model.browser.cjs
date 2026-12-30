// Exercise both selection menu actions through the real content script.
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), http = require("node:http");
const { chromium } = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "cert-x-selection-"));
const calls = [];
const resume=Promise.withResolvers();
const server = http.createServer(async (req, res) => {
  if (req.url === "/page") {
    res.setHeader("Content-Type", "text/html");
    return res.end("<p>Text for the selection menu</p>");
  }
  if (req.url.endsWith("/models")) {
    if (req.url === "/blocked/v1/models") {
      await resume.promise;
    }
    res.setHeader("Content-Type", "application/json");
    const model = req.url.startsWith("/legacy/") ? {id:"k2d8"} :
      {id:"reader", reasoning:{mandatory:true, supported_efforts:["high","low"]}};
    return res.end(JSON.stringify({data:[model]}));
  }
  if (!req.url.endsWith("/chat/completions")) return res.writeHead(404).end();
  let body = "";
  for await (const chunk of req) body += chunk;
  calls.push({ url: req.url, ...JSON.parse(body) });
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  res.end('data: {"choices":[{"index":0,"delta":{"role":"assistant","content":"Done. $x^2$"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
});

async function main() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launchPersistentContext(profile, {
    executablePath: require("../../chromium-path.cjs"), headless: true,
    args: ["--disable-extensions-except=" + root, "--load-extension=" + root],
  });
  try {
    const worker = browser.serviceWorkers()[0] || await browser.waitForEvent("serviceworker");
    const page = await browser.newPage();
    await page.goto(origin + "/page");
    const tabId = await worker.evaluate(async origin => {
      const providers = ["legacy", "preferred"].map(id => ({
        id, label: id, host: origin + "/" + id + "/v1", apiKey: "", presetId: "local",
      }));
      await chrome.storage.local.set({
        sidepanel_connections: providers,
        sidepanel_last_model_v2: { connectionId: "preferred", modelId: "reader" },
        sidepanel_thinking_prefs: { [JSON.stringify(["preferred","reader"])]: "low" },
        // A partial cache must not let a different provider intercept selected text.
        sidepanel_catalog_cache: { legacy: { models: [{ modelId: "k2d8", label: "K2", route: "chat-completions" }] } },
      });
      return (await chrome.tabs.query({ url: origin + "/page" }))[0].id;
    }, origin);
    // The worker reattaches the toolbar to existing pages after an update.
    // A second injection must retire the old listeners on this same document.
    await worker.evaluate(tabId=>chrome.scripting.executeScript({
      target:{tabId},files:["content-scripts/selection.js"],
    }),tabId);
    for (const [mode, provider, model] of [["explain", "preferred", "reader"], ["translate", "preferred", "reader"], ["explain", "legacy", "k2d8"]]) {
      if (provider === "legacy") await worker.evaluate(() => chrome.storage.local.set({ sidepanel_last_model_v2: { connectionId: "legacy", modelId: "k2d8" } }));
      const text = "Selected passage for " + mode + " with " + model;
      const request = browser.waitForEvent("request", req => req.url().endsWith("/chat/completions"));
      await worker.evaluate(args => chrome.tabs.sendMessage(args.tabId, { type: "SELECTION_MENU_OPEN_CARD", mode: args.mode, text: args.text }), { tabId, mode, text });
      await (await request).response();
      const call = calls.at(-1);
      assert.equal(call.url, "/" + provider + "/v1/chat/completions");
      assert.equal(call.model, model);
      assert.deepEqual(call.reasoning, provider === "preferred" ? {effort:"low"} : undefined);
      assert.ok(!("thinking" in call) && !("reasoning_effort" in call));
      assert.ok(JSON.stringify(call.messages).includes(text));
      assert.doesNotMatch(JSON.stringify(call.messages),/<browser_environment>/);
      assert.equal(call.tools?.length ?? 0,0);
      if (provider==="preferred" && mode==="explain") {
        const result=await worker.evaluate(async tabId=>{
          const [frame]=await chrome.scripting.executeScript({target:{tabId},func:async()=>{
            const until=Date.now()+5000;
            while (Date.now()<until) {
              const cards=document.querySelectorAll("cert-x-selection-card");
              const shadow=cards.length && chrome.dom.openOrClosedShadowRoot(cards[0]);
              if(shadow?.querySelector?.(".katex-mathml math")) {
                return {count:cards.length, formula:shadow.querySelector("annotation")?.textContent};
              }
              await new Promise(requestAnimationFrame);
            }
            return null;
          }});
          return frame.result;
        },tabId);
        assert.deepEqual(result,{count:1,formula:"x^2"},"one card renders the provider's formula offline");
      }
    }
    assert.equal(calls.length, 3);
    const setupAction=()=> worker.evaluate(async tabId=>{
      const [frame]=await chrome.scripting.executeScript({target:{tabId},func:async()=>{
        const until=Date.now()+5000;
        while(Date.now()<until) {
          const host=document.querySelector("cert-x-selection-card");
          const root=host && chrome.dom.openOrClosedShadowRoot(host);
          const action=root?.querySelector(".door button");
          if(action?.getBoundingClientRect().width) {
            const {left,top,width,height}=action.getBoundingClientRect();
            return {label:action.textContent, x:left+width/2,y:top+height/2};
          }
          await new Promise(resolve=>requestAnimationFrame(resolve));
        }
        return null;
      }});
      return frame.result;
    },tabId);
    // Reusing an ID when editing a connection must not redirect an in-flight selection.
    const setProvider = revision => worker.evaluate(([origin,revision]) => chrome.storage.local.set({
      sidepanel_language:"en",
      sidepanel_last_model_v2:{connectionId:"preferred",modelId:"reader"},
      sidepanel_connections:[{id:"preferred",label:"Reader",apiKey:"",presetId:"local",
        catalogRevision:revision,host:origin+"/"+revision+"/v1"}],
    }), [origin,revision]);
    await setProvider("blocked");
    await page.reload();
    const requested=browser.waitForEvent("request", req=>req.url()===origin+"/blocked/v1/models");
    await worker.evaluate(tabId=>chrome.tabs.sendMessage(tabId, {
      type:"SELECTION_MENU_OPEN_CARD",mode:"explain",text:"Never redirect this selection",
    }),tabId);
    await requested;
    await setProvider("replacement");
    resume.resolve();
    const changed=await setupAction();
    assert.equal(calls.length,3,"no selected text may go to the replacement connection");
    assert.equal(changed?.label,"Set up models");
    const retry=browser.waitForEvent("request",req=>req.url()===origin+"/replacement/v1/chat/completions");
    await worker.evaluate(tabId=>chrome.tabs.sendMessage(tabId, {
      type:"SELECTION_MENU_OPEN_CARD",mode:"explain",text:"New request for the replacement",
    }),tabId);
    await (await retry).response();
    assert.equal(calls.length,4);
    assert.match(JSON.stringify(calls.at(-1).messages),/New request for the replacement/);
    assert.doesNotMatch(JSON.stringify(calls.at(-1).messages),/Never redirect/);
    // Run a second page with no provider. Read this extension's isolated
    // selection UI, then click its visible action via the normal page.
    await worker.evaluate(() => chrome.storage.local.set({
      sidepanel_language:"en", sidepanel_connections:[], sidepanel_catalog_cache:{},
    }));
    await page.reload();
    await worker.evaluate(tabId=>chrome.tabs.sendMessage(tabId, {
      type:"SELECTION_MENU_OPEN_CARD", mode:"explain",text:"Stay on this page.",
    }),tabId);
    const button=await setupAction();
    assert.equal(calls.length,4,"a missing model must not submit the selection");
    assert.equal(button?.label,"Set up models");
    const settings=browser.waitForEvent("page",{timeout:10000});
    await page.mouse.click(button.x,button.y);
    const next=await settings;
    await next.waitForURL(/\/providers\/providers\.html\?section=models/);
    await next.locator("#models-panel").waitFor();
    assert.equal(calls.length,4);
    console.log("Selection model passed: Explain, Translate, explicit K2 choice, provider edits during discovery and local setup when missing.");
  } finally { resume.resolve(); await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
});
