// Run after building. Only the release folder is visible to the extension, so missing files
// cannot be satisfied by the source checkout or a previously loaded profile.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("../../playwright-module.cjs");
const dist = path.resolve(process.env.CERTX_ROOT || path.join(__dirname,"../../../dist"));

async function check() {
  assert.ok(fs.existsSync(path.join(dist, "manifest.json")), "Build dist/ before running the distribution test");
  const ctx = await chromium.launchPersistentContext("", {
    headless: true, executablePath: require("../../chromium-path.cjs"),
    args: ["--disable-extensions-except=" + dist, "--load-extension=" + dist,
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  });
  const errors = [];
  try {
    const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    assert.equal(manifest.name, "cert-x");
    const base = "chrome-extension://" + new URL(worker.url()).host + "/";
    assert.equal(worker.url(), base + manifest.background.service_worker);
    ctx.on("requestfailed", req => {
      if (req.url().startsWith(base)) errors.push(req.url() + " " + req.failure()?.errorText);
    });
    ctx.on("response", res => {
      if (res.url().startsWith(base) && res.status() >= 400) errors.push(res.url() + " " + res.status());
    });
    const open = async file => {
      const page = await ctx.newPage();
      page.on("pageerror", error => errors.push(file + " " + error.message));
      await page.goto(base + file);
      return page;
    };

    const options = await open(manifest.options_ui.page);
    await options.locator("#open-panel:enabled").waitFor();
    await options.locator("#models[href*='section=models']").waitFor();
    await options.locator("#grants-status").filter({hasText:/\S/}).waitFor();

    const welcome = await open("pages/install-welcome.html");
    await welcome.locator("#open:enabled").waitFor();
    await welcome.locator("#description").filter({hasText:/\S/}).waitFor();

    const panel = await open(manifest.side_panel.default_path);
    await panel.locator(".ki-setup-action").waitFor();
    await panel.locator(".wb-editor").first().fill("Distribution check");
    assert.ok(await panel.locator(".wb-send").isDisabled(), "A fresh profile has no provider");
    await panel.locator(".ki-setup-action").click();
    const models = panel.frameLocator(".wb-models-frame");
    await models.locator("main:not([inert]) #editor").waitFor();
    await models.locator("#preset-button").click();
    await models.locator("#preset-menu [role=option]").first().waitFor();
    // Z.ai has no model-list endpoint; its presets still come up ready to use.
    const zai = models.locator("#preset-opt-zai");
    assert.equal(await zai.locator(".picker-sub").textContent(), "GLM Coding Plan models");
    await zai.click();
    assert.equal(await models.locator("#host").inputValue(), "https://api.z.ai/api/coding/paas/v4");
    await models.locator("#preset-button").click();
    const standard = models.locator("#preset-opt-zai-standard");
    assert.equal(await standard.locator(".picker-sub").textContent(), "GLM models, pay-as-you-go");
    await standard.click();
    assert.equal(await models.locator("#host").inputValue(), "https://api.z.ai/api/paas/v4");
    const list = await panel.evaluate(() => chrome.runtime.sendMessage({type:"HISTORY_LIST"}));
    assert.deepEqual(list.entries,[]);
    const missing = await panel.evaluate(() => chrome.runtime.sendMessage({type:"HISTORY_TITLE",chatId:"missing"}));
    assert.equal(missing.title,undefined);
    assert.deepEqual(errors, []);
    console.log("Packaged worker, options, welcome, side panel and model settings loaded in Chrome.");
  } catch (error) {
    if (errors.length) console.error("Extension resource and page errors", errors);
    throw error;
  } finally {
    await ctx.close();
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
