// No live provider or saved credentials. The synthetic catalog never sends a message.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { chromium } = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");
const read = name => fs.readFileSync(path.join(root, name), "utf8");

async function checkPanel(ctx) {
  const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  const origin = "chrome-extension://" + new URL(worker.url()).host;
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const set = data => worker.evaluate(data => chrome.storage.local.set(data), data);
  await page.goto(origin + "/pages/options.html");
  await set({ sidepanel_language: "en", sidepanel_theme: "dark" });
  await page.goto(origin + "/pages/sidepanel.html");
  await page.locator(".ki-setup-action").waitFor();
  assert.equal(await page.locator("#startup, .wb-welcome-prompt").count(), 0);
  const composer = page.locator(".wb-editor").first();
  async function assertDraftHeld() {
    await composer.fill("Do not lose this draft");
    assert.ok(await page.locator(".wb-send").isDisabled());
    await composer.press("Enter");
    assert.equal(await composer.innerText(), "Do not lose this draft");
  }
  await assertDraftHeld();
  const avatar = page.locator(".wb-empty-avatar"), video = page.locator(".wb-home-welcome-video video");
  assert.equal(await avatar.evaluate(async img => { await img.decode(); return img.naturalWidth; }), 128);
  assert.equal(await video.getAttribute("src"), null);
  assert.equal(await video.evaluate(v => v.currentSrc), "");
  await page.getByRole("button", { name: "Play demo" }).click();
  assert.match(await video.getAttribute("src"), /browser-intro\.mp4$/);
  assert.equal(await video.evaluate(v => v.controls), true);
  await page.getByRole("button", { name: "Add a provider" }).click();
  const frame = page.frameLocator(".wb-models-frame");
  await frame.locator("main:not([inert]) #editor").waitFor();
  assert.match(await page.locator(".wb-models-frame").getAttribute("src"), /provider=new/);
  await page.locator(".wb-settings-back").click();
  await page.locator(".wb-topnav-settings > button").click();
  const build = JSON.parse(read("pages/build.json"));
  const copy = page.locator(".ki-settings-version").filter({ hasText: build.id.slice(0, 12) });
  await copy.waitFor();
  // Test the copied value without changing the user's clipboard.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: {
    writeText: async text => { window.copied = text; }
  }}));
  await copy.click();
  assert.equal(await page.evaluate(() => window.copied), "cert-x " + build.version + " · " + build.id);
  await page.locator(".wb-settings-back").click();
  // A workspace with no chats is different from a globally empty history.
  await page.getByRole("button", { name: "Manage workspaces" }).click();
  await frame.getByRole("button", { name: "New workspace" }).click();
  await frame.locator(".context-editor").getByLabel("Name", { exact: true }).fill("Quiet workspace");
  await frame.getByRole("button", { name: "Save", exact: true }).click();
  await frame.getByRole("heading", { name: "Quiet workspace" }).waitFor();
  await page.locator(".wb-settings-back").click();
  assert.equal(await page.locator(".ki-workspace-name").count(), 0, "Creating the only workspace should not assign it");
  await page.getByRole("button", { name: /history/i }).click();
  const filter = page.getByLabel("Filter chats by workspace");
  await filter.click();
  await page.getByRole("menuitemradio", { name: "Quiet workspace", exact: true }).click();
  await page.getByText("No chats in this workspace.").waitFor();
  await page.getByRole("button", { name: "Show all chats" }).click();
  assert.equal(await filter.innerText(), "All chats");
  assert.ok(await filter.evaluate(el => el === document.activeElement));
  await page.locator(".wb-history-page .wb-settings-back").click();
  assert.equal(await page.locator(".ki-workspace-name").count(), 0);
  const provider = { id: "demo", label: "Sample", apiKey: "", presetId: "local", host: "https://catalog.invalid" };
  let data = [];
  await page.route("https://catalog.invalid/**", route => route.fulfill({ json: { data } }));
  await set({ sidepanel_connections: [provider] });
  await page.getByRole("button", { name: "Review provider" }).click();
  await frame.locator("main:not([inert]) #editor").waitFor();
  assert.match(await page.locator(".wb-models-frame").getAttribute("src"), /provider=demo/);
  await page.locator(".wb-settings-back").click();
  data = [{ id: "example/a", name: "Alpha" }, { id: "example/b", name: "Beta" }];
  const saved = { connectionId: "removed", modelId: "example/a" };
  await set({ sidepanel_last_model_v2: saved });
  await page.reload();
  const warning = page.locator(".ki-context-error").filter({ hasText: "Preferred model unavailable" });
  await warning.waitFor();
  await assertDraftHeld();
  assert.equal(await page.locator(".wb-model-name").innerText(), saved.modelId);
  await warning.getByRole("button", { name: "Choose model" }).click();
  await page.locator(".ki-mm-search").waitFor();
  assert.equal(await page.locator('.ki-mm-row[aria-checked=true]').count(), 0);
  await page.keyboard.press("Escape");
  await pillFocus(page);
  assert.deepEqual(await worker.evaluate(async () => (await chrome.storage.local.get("sidepanel_last_model_v2")).sidepanel_last_model_v2), saved);
  await set({ sidepanel_last_model_v2: { ...saved, connectionId: "demo" } });
  await warning.waitFor({ state: "hidden" });
  await page.locator(".wb-model-name").filter({ hasText: "Alpha" }).waitFor();
  assert.equal(await composer.innerText(), "Do not lose this draft");
  assert.ok(await page.locator(".wb-send").isEnabled());
  await composer.fill("");
  for (const [width, zoom] of [[320, 1], [390, 1], [700, 1], [320, 1.5]]) {
    if (width === 390) data.push(...Array.from({ length: 12 }, (_, i) => ({ id: "example/" + i, name: "Sample " + i })));
    await page.setViewportSize({ width, height: 812 });
    await set({ sidepanel_zoom: zoom });
    await page.reload();
    await page.locator(".wb-welcome-prompt").first().waitFor();
    assert.equal(await page.locator(".ki-setup").count(), 0);
    const pill = page.locator(".wb-composer-model .wb-mode-toggle");
    await pill.click();
    const search = page.locator(".ki-mm-search");
    await search.fill("unknown");
    await page.locator(".ki-mm-empty").waitFor();
    assert.equal(await page.locator(".ki-mm-menu [role=status]").first().innerText(), "0 models");
    await page.getByRole("button", { name: "Clear search" }).click();
    assert.equal(await search.inputValue(), "");
    assert.ok(await search.evaluate(input => document.activeElement === input));
    assert.equal(await page.locator(".ki-mm-row[role=menuitemradio]").count(), data.length);
    const bounds = await page.locator(".ki-mm-menu").boundingBox();
    assert.ok(bounds.x >= -1 && bounds.x + bounds.width <= width + 1 && bounds.y >= -1,
      JSON.stringify({ width, zoom, bounds }));
    const card = await page.locator(".ki-mm-card").boundingBox();
    assert.ok(card.x >= -1 && card.x + card.width <= width + 1 && card.y >= -1,
      JSON.stringify({ width, zoom, card }));
    await page.keyboard.press("Escape");
    await search.waitFor({ state: "hidden" });
    await pillFocus(page);
  }
  await page.locator(".wb-composer-model .wb-mode-toggle").click();
  await page.locator(".ki-mm-search").waitFor();
  for (const [width, height] of [[700, 690], [390, 610], [320, 610]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => [".ki-mm-card", ".ki-mm-menu", ".ki-mm-list"].every(selector => {
      const box = document.querySelector(selector)?.getBoundingClientRect();
      return box && box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight && box.height > 0;
    }));
  }
  // Chrome can report no active tab while a window is opening. In that
  // state the worker cannot subscribe to a chat, but settings still work.
  await page.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = (options, ...args) => options.active && options.currentWindow
      ? Promise.resolve([]) : query(options, ...args);
  });
  await page.reload();
  const settings = page.locator(".wb-topnav-settings > button");
  await settings.click({ timeout: 5000 });
  await copy.waitFor();
  await page.locator(".wb-settings-back").click();
  assert.equal(await composer.getAttribute("aria-disabled"), "true");
  assert.equal(await composer.evaluate(el => el.isContentEditable), false);
  assert.ok(await page.locator(".wb-send").isDisabled());
  assert.deepEqual(errors, []);
  console.log("Panel setup, media, build ID, provider recovery and keyboard search passed at four widths/zoom levels.");
}

async function pillFocus(page) {
  await page.locator(".wb-composer-model .wb-mode-toggle:focus").waitFor();
}

async function checkRecovery(ctx) {
  const base = "https://ui.invalid/";
  const panel = "pages/sidepanel.html", settings = "providers/providers.html?section=models&theme=dark";
  const entry = require("../outputs.cjs").panel;
  assert.ok(read(panel).includes('src="/'+entry+'"'));
  // Hold the companion module open. The main editor must already be usable.
  const separate = await ctx.newPage(), gate = Promise.withResolvers();
  let requested = false;
  await separate.addInitScript(() => {
    window.chrome.storage = { local: { get: async () => ({ sidepanel_language:"en" }) } };
  });
  await separate.route(base+"**",async route=>{
    const file = new URL(route.request().url()).pathname.slice(1);
    if (file === "providers/local-mcp.js") {
      requested = true;
      await gate.promise;
      return route.fulfill({contentType:"text/javascript",body:""});
    }
    if (file === "providers/mcp-import-ui.js") return route.fulfill({contentType:"text/javascript",body:""});
    if (file === "providers/mcp.js") return route.fulfill({contentType:"text/javascript",
      body:'document.querySelector("#mcp-add").onclick=()=>document.body.dataset.opened="true"'});
    if (!/^(pages|providers|assets|chunks)\/[\w.-]+\.(css|html|js)$/.test(file)) return route.abort();
    return route.fulfill({path:path.join(root,file)});
  });
  try {
    await separate.goto(base+"providers/providers.html?section=mcp&theme=dark",{waitUntil:"commit"});
    await separate.locator("main:not([inert]) #mcp-add").click({timeout:9000});
    assert.equal(await separate.locator("body").getAttribute("data-opened"),"true");
    assert.ok(requested);
    assert.ok(await separate.locator("#local-mcp").evaluate(el=>el.inert));
    gate.resolve();
    await separate.waitForFunction(()=>!document.getElementById("local-mcp").inert);
  } finally { gate.resolve(); await separate.close(); }
  for (const [url, missing] of [[panel, entry], [settings, "providers/settings-page.js"], [settings, "providers/providers.js"]]) {
    const page = await ctx.newPage();
    let blocked = true, failures = 0;
    await page.addInitScript(() => {
      window.chrome.storage = { local: { get: async () => ({ sidepanel_language: "en" }) } };
    });
    await page.route(base + "**", route => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (file === missing && blocked) {
        failures++;
        return route.fulfill({ status: 404, contentType: "text/javascript", body: "" });
      }
      if (file === entry) return route.fulfill({ contentType: "text/javascript", body:
        'document.querySelector("#root").textContent="Ready"; certXStartup.ready()' });
      if (file === "providers/providers.js") {
        return route.fulfill({ contentType: "text/javascript", body: "" });
      }
      if (!/^(pages|providers|assets|chunks)\/[\w.-]+\.(css|html|js)$/.test(file)) return route.abort();
      return route.fulfill({ path: path.join(root, file) });
    });
    await page.goto(base + url);
    const retry = page.getByRole("link", { name: "Retry" });
    await retry.waitFor();
    assert.ok(failures > 0);
    assert.match(await page.locator("#startup[role=alert]").innerText(), /Could not (open cert-x|load settings)/);
    if (missing === "providers/providers.js") assert.ok(await page.locator(".settings-nav a").first().isVisible());
    if (missing === entry) {
      // A late readiness signal wins. Duplicate notifications must stay harmless.
      await page.evaluate(() => {
        document.querySelector("#root").textContent = "Delayed view";
        certXStartup.ready();
        certXStartup.ready();
        certXStartup.fail();
      });
      assert.equal(await page.locator("#startup").count(), 0);
      assert.equal(await page.locator("#root").innerText(), "Delayed view");
      assert.ok(await page.locator("#root:focus").count(), "Late success must move focus off the removed Retry link");
      await page.reload();
      await retry.waitFor();
    }
    blocked = false;
    await retry.click();
    await page.locator(url === panel ? "#root:text('Ready')" : "main:not([inert]) #models-panel").waitFor();
    assert.equal(page.url(), base + url);
    assert.equal(await page.locator("#startup").count(), 0);
    assert.equal(await page.locator(url === panel ? "#root" : "main").count(), 1);
    assert.ok(await page.locator(url === panel ? "#root:focus" : "main :focus").count(), "Retry should focus the recovered view");
    await page.close();
  }
  console.log("Independent recovery and successful retry passed for both entry points and a failed feature import.");
}

async function run() {
  const ctx = await chromium.launchPersistentContext("", {
    executablePath: require("../../chromium-path.cjs"), headless: true, viewport: { width: 390, height: 812 },
    args: ["--disable-extensions-except=" + root, "--load-extension=" + root, "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  try {
    await checkRecovery(ctx);
    await checkPanel(ctx);
  } finally { await ctx.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
