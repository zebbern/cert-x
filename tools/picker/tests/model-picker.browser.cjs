// Keyboard checks with two synthetic catalogs and no model calls.
const assert = require("node:assert/strict");
const { chromium } = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");

async function check(context) {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const origin = "chrome-extension://" + new URL(worker.url()).host;
  const page = await context.newPage(), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const red = { id: "atlas/red", name: "Red" }, green = { id: "atlas/green", name: "Green" }, blue = { id: "beech/blue", name: "Blue" };
  let catalog = [red, blue, green];
  await page.route("https://*.invalid/**", route => {
    if (!route.request().url().endsWith("/models")) return route.abort();
    return route.fulfill({ json: { data: route.request().url().startsWith("https://one.") ? catalog : [blue] } });
  });
  const provider = id => ({ id, label: id === "one" ? "Birch" : "Maple", apiKey: "", presetId: "local", host: "https://" + id + ".invalid" });
  const saved = { connectionId: "one", modelId: blue.id };
  const set = update => worker.evaluate(data => chrome.storage.local.set(data), update);
  const current = () => worker.evaluate(async () => (await chrome.storage.local.get("sidepanel_last_model_v2")).sidepanel_last_model_v2);
  const pill = page.locator(".wb-composer-model .wb-mode-toggle"), search = page.locator(".ki-mm-search");
  const list = page.locator(".ki-mm-list"), rows = list.locator(".ki-mm-row");
  const open = async () => {
    await page.locator(".wb-model-name").filter({ hasText: "Blue" }).waitFor();
    await pill.press("Enter");
    await page.locator(".ki-mm-search:focus").waitFor();
  };
  const active = async (name, position) => {
    const target = list.locator(".is-hi");
    assert.equal(await target.getAttribute("title"), name);
    assert.equal(await search.getAttribute("aria-activedescendant"), await target.getAttribute("id"));
    assert.equal(await search.getAttribute("aria-controls"), await list.getAttribute("id"));
    assert.equal(await target.getAttribute("aria-posinset"), String(position));
    const count = await rows.count();
    assert.equal(await target.getAttribute("aria-setsize"), String(count));
    const live = await page.locator(".ki-mm-menu [role=status]").first().innerText();
    assert.ok(live.includes(name) && live.includes(position + " of " + count));
  };
  await page.goto(origin + "/pages/options.html");
  await set({ sidepanel_language: "en", sidepanel_connections: [provider("one")], sidepanel_last_model_v2: saved });
  await page.goto(origin + "/pages/sidepanel.html");
  await page.mouse.move(0, 0);
  await open();
  assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(n => n.title)), ["Red", "Green", "Blue"]);
  assert.equal(await list.locator('[aria-checked=true]').getAttribute("title"), "Blue");
  assert.equal(await list.locator(".ki-mm-label[aria-hidden=true]").count(), 2);
  await active("Blue", 3);
  await search.press("Enter");
  await page.locator(".wb-composer-model .wb-mode-toggle:focus").waitFor();
  await page.reload();
  await open();
  assert.deepEqual(await current(), saved);
  assert.equal(await page.locator(".ki-context-default").count(), 0, "Accepting an inherited choice must not pin it");
  await rows.first().hover();
  await page.locator(".ki-card-name").filter({ hasText: "Red" }).waitFor();
  await active("Blue", 3);
  await page.mouse.move(0, 0);
  await search.fill("green");
  await active("Green", 1);
  await search.press("Escape");
  await active("Blue", 3);
  await search.press("ArrowUp");
  await active("Green", 2);
  await search.fill("missing");
  await search.press("Enter");
  assert.ok(await search.isVisible());
  assert.equal(await search.getAttribute("aria-activedescendant"), null);
  await page.getByRole("button", { name: "Clear search" }).click();
  await active("Green", 2);
  // A changed catalog may arrive while the picker is open.
  let revision = 0;
  const refresh = async (next, second = false) => {
    catalog = next;
    const source = { ...provider("one"), host: "https://one.invalid/" + ++revision };
    await set({ sidepanel_connections: second ? [source, provider("two")] : [source] });
  };
  await refresh([green, blue, red]);
  await rows.first().and(page.locator('[title="Green"]')).waitFor();
  await active("Green", 1);
  await refresh([red, blue]);
  await list.locator('[title="Green"]').waitFor({ state: "detached" });
  assert.equal(await list.locator(".is-hi").count(), 0);
  await search.press("Enter");
  assert.ok(await search.isVisible());
  assert.deepEqual(await current(), saved);
  await search.press("ArrowDown");
  await active("Red", 1);
  const eight = [red, blue, green, ...Array.from({ length: 5 }, (_, i) => ({ id: "atlas/" + i, name: "Other " + i }))];
  const nine = [...eight, { id: "beech/extra", name: "Extra" }];
  await refresh(eight);
  await rows.nth(7).waitFor();
  await search.press("ArrowUp");
  await active("Blue", 8);
  await refresh(nine);
  const back = page.getByRole("button", { name: "Back to providers" });
  await back.waitFor();
  await active("Blue", 1);
  await search.press("Escape");
  await active("Beech", 2);
  await search.press("ArrowRight");
  await active("Blue", 1);
  await refresh(eight);
  await rows.nth(7).waitFor();
  await active("Blue", 8);
  await refresh(nine);
  await back.waitFor();
  await search.press("Escape");
  await search.press("Escape");
  await search.waitFor({ state: "hidden" });
  await open();
  await active("Beech", 2);
  await search.press("Enter");
  await active("Blue", 1);
  await search.press("Escape");
  await search.press("Escape");
  await refresh([red, blue, green], true);
  await page.reload();
  await open();
  const duplicates = rows.filter({ hasText: "Blue" });
  assert.equal(await duplicates.count(), 2);
  assert.match(await duplicates.first().innerText(), /Birch/);
  assert.match(await duplicates.last().innerText(), /Maple/);
  assert.equal(await duplicates.first().getAttribute("aria-checked"), "true");
  assert.equal(await duplicates.last().getAttribute("aria-checked"), "false");
  await active("Blue", 3);
  assert.match(await list.locator(".is-hi").getAttribute("aria-label"), /Birch/);
  await duplicates.last().click();
  await search.waitFor({ state: "hidden" });
  // A click is committed as soon as the picker closes, even on an immediate reload.
  assert.deepEqual(await current(), { ...saved, connectionId: "two" });
  await page.reload();
  await open();
  assert.equal(await duplicates.last().getAttribute("aria-checked"), "true");
  await active("Blue", 4);
  assert.match(await list.locator(".is-hi").getAttribute("aria-label"), /Maple/);
  assert.deepEqual(await current(), { ...saved, connectionId: "two" });
  assert.deepEqual(errors, []);
  console.log("Picker keyboard identity, search, live updates and same-name choices passed.");
}

(async () => {
  const context = await chromium.launchPersistentContext("", {
    headless: true, executablePath: require("../../chromium-path.cjs"), viewport: { width: 410, height: 844 },
    args: ["--disable-extensions-except=" + root, "--load-extension=" + root, "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  try { await check(context); } finally { await context.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
