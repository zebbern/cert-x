// Exercise the real editor modules in Chromium with a disposable in-memory store.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA || "", "npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const providers = path.resolve(__dirname, "../../../providers");
const markup = fs.readFileSync(path.join(providers, "providers.html"), "utf8").replace(/<script[^>]*><\/script>/g, "");

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://settings.test") return route.abort();
    const name = path.basename(url.pathname);
    if (name === "providers.html") return route.fulfill({ contentType: "text/html", body: markup });
    if (name === "startup.css") return route.fulfill({ path: path.join(providers, "../pages/startup.css") });
    if (/\.(?:css|js)$/.test(name)) return route.fulfill({ path: path.join(providers, name) });
    return route.abort();
  });
  async function open(section, params = "") {
    await page.goto("https://settings.test/providers.html?section=" + section + params);
    await page.evaluate(async section => {
      const fields = { models: "models-panel", profiles: "profiles-section", workspaces: "workspaces-section", mcp: "mcp" };
      document.getElementById("startup")?.remove();
      document.querySelector("main").inert = false;
      for (const element of document.querySelectorAll("main > section")) element.hidden = element.id !== fields[section];
      window.profiles = [{ id: "default", builtin: true, name: "Default", instructions: "Saved text" }];
      window.store = { sidepanel_connections: [{ id: "existing", label: "Existing", presetId: "local" }] };
      window.writes = 0;
      async function write() {
        window.writes++;
        if (window.rejectWrite) throw Error("Storage unavailable");
        if (window.delayWrite) await new Promise(resolve => { window.releaseWrite = resolve; });
      }
      const tabsEvent = { removeListener() {} };
      window.chrome = {
        tabs: { onCreated: tabsEvent, onUpdated: tabsEvent, onRemoved: tabsEvent },
        storage: { onChanged: { addListener() {} }, local: {
          get: async () => structuredClone(store),
          set: async next => {
            await write();
            Object.assign(store, structuredClone(next));
          }
        } },
        runtime: { sendMessage: async ({ op, profile }) => {
          if (op === "models" && location.search.includes("holdModels")) {
            await new Promise(resolve=>{window.releaseModels=resolve;});
            return {ok:true,result:[{modelId:"sample/novel",connectionId:"reading",label:"Novel"}]};
          }
          if (op === "save_profile") {
            await write();
            profiles.push({ ...structuredClone(profile), id: "copy" });
          } else if (op === "reset_profile") {
            await write();
            profiles[0].instructions = "Factory defaults";
          }
          const state = { profiles, workspaces: [] };
          const data = { state, save_profile: state, reset_profile: state, inventory: { groups: [], tools: [] }, models: [], test: {} };
          if (!Object.hasOwn(data, op)) throw Error("Unexpected editor operation " + op);
          return { ok: true, result: structuredClone(data[op]) };
        } }
      };
      if (section === "models") await import("./providers.js");
      else if (section === "mcp") await import("./mcp.js");
      else {
        const loading = (await import("./contexts.js")).initContexts(section);
        if (!location.search.includes("holdModels")) await loading;
      }
    }, section);
  }
  const button = name => page.getByRole("button", { name, exact: true });
  const confirm = async choice => {
    await page.evaluate(() => { window.leaving = window.confirmSettingsLeave(); });
    assert.equal(await page.evaluate(() => window.confirmSettingsLeave()), false, "repeated Back cannot bypass the dialog");
    assert.ok(await page.getByRole("dialog").evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth));
    await page.getByRole("dialog").getByRole("button", { name: choice, exact: true }).click();
    return page.evaluate(() => window.leaving);
  };
  const dirty = () => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
  await open("models");
  await open("profiles","&holdModels");
  await button("Edit").click({timeout:7000});
  await page.getByLabel("Instructions").fill("Draft while loading");
  assert.equal(await page.evaluate(()=>typeof window.releaseModels),"function");
  await page.evaluate(()=>releaseModels());
  await page.getByLabel("Preferred model").waitFor();
  assert.equal(await page.getByLabel("Instructions").inputValue(),"Draft while loading");
  assert.ok(await page.getByLabel("Instructions").evaluate(element=>document.activeElement===element));
  assert.equal(await page.evaluate(()=>writes),0);
  await button("Cancel").click();
  await open("profiles");
  await button("Duplicate").click();
  assert.equal(await page.getByLabel("Name", { exact: true }).inputValue(), "Default copy");
  await page.getByLabel("Instructions").fill("Unwanted copy");
  const leaving = page.waitForEvent("dialog");
  await page.evaluate(() => history.back());
  const warning = await leaving;
  assert.equal(warning.type(), "beforeunload");
  await warning.dismiss();
  assert.equal(await page.getByLabel("Instructions").inputValue(), "Unwanted copy");
  await button("Cancel").click();
  assert.ok(await button("Duplicate").evaluate(button => button === document.activeElement));
  assert.deepEqual(await page.evaluate(() => profiles.map(p => p.name)), ["Default"]);
  await button("Edit").click();
  assert.equal(await page.evaluate(() => window.confirmSettingsLeave()), true);
  await page.getByLabel("Instructions").fill("Unsaved text");
  assert.equal(await dirty(), true);
  assert.equal(await confirm("Keep editing"), false);
  assert.equal(await page.getByLabel("Instructions").inputValue(), "Unsaved text");
  await page.getByLabel("Instructions").fill("Saved text");
  assert.equal(await dirty(), false);
  await button("Cancel").click();
  await button("Duplicate").click();
  await page.getByLabel("Name", { exact: true }).fill("Second");
  await page.evaluate(() => { window.rejectWrite = true; });
  assert.equal(await confirm("Save"), false);
  assert.equal(await page.getByLabel("Name", { exact: true }).inputValue(), "Second");
  assert.equal(await page.evaluate(() => profiles.length), 1);
  await page.evaluate(() => { window.rejectWrite = false; });
  assert.equal(await confirm("Save"), true);
  assert.deepEqual(await page.evaluate(() => profiles.map(p => [p.name, p.instructions])), [["Default", "Saved text"], ["Second", "Saved text"]]);
  assert.equal(await dirty(), false);
  await button("Edit").first().click();
  await page.getByLabel("Instructions").fill("Draft text");
  await button("Restore defaults").click();
  await page.evaluate(() => { window.rejectWrite = true; });
  await button("Restore built-in defaults").click();
  const dialog = page.getByRole("dialog");
  assert.match(await dialog.getByRole("alert").textContent(), /Storage unavailable/);
  await page.keyboard.press("Escape");
  assert.equal(await page.getByLabel("Instructions").inputValue(), "Draft text");
  await page.evaluate(() => { window.rejectWrite = false; window.delayWrite = true; });
  await button("Restore defaults").click();
  await button("Restore built-in defaults").click();
  await page.keyboard.press("Escape");
  assert.ok(await dialog.isVisible());
  assert.ok(await dialog.getByRole("button", { name: "Cancel" }).isDisabled());
  assert.equal(await page.evaluate(() => window.confirmSettingsLeave()), false);
  await page.evaluate(() => window.releaseWrite());
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => profiles[0].instructions), "Factory defaults");
  await open("workspaces");
  await button("New workspace").click();
  await page.getByLabel("Shared notes", { exact: false }).fill("Unsaved notes");
  await page.evaluate(() => { window.leaving = window.confirmSettingsLeave(); });
  assert.equal(await page.getByRole("dialog").getByRole("button", { name: "Save" }).count(), 0);
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => window.leaving), false);
  assert.equal(await confirm("Discard changes"), true);
  assert.ok(await page.locator(".context-editor").isHidden());
  assert.equal(await dirty(), false);

  await open("models", "&provider=retired");
  assert.ok(await page.locator("#editor").isHidden());
  assert.deepEqual(await page.locator("#list h3").allTextContents(), ["Existing"]);
  assert.equal(await page.evaluate(() => window.writes), 0);
  const edit = page.locator("#list").getByRole("button", { name: "Edit" });
  await edit.click();
  await page.evaluate(() => {
    window.fetch = () => new Promise((_, reject) => { window.rejectCheck = () => reject(Error("Outdated result")); });
  });
  await page.click("#test");
  await page.click("#cancel");
  assert.ok(await edit.evaluate(button => button === document.activeElement));
  await page.click("#add");
  assert.ok(await page.locator("#save").isEnabled());
  await page.evaluate(() => window.rejectCheck());
  assert.ok(await page.locator("#test-panel").isHidden());
  await open("models", "&provider=existing");
  assert.equal(await page.locator("#name").inputValue(), "Existing");
  assert.equal(await dirty(), false);
  await page.locator("#preset-button").click();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#preset").inputValue(), "local");
  assert.equal(await dirty(), false);
  await open("models", "&provider=new");
  assert.ok(await page.locator("#editor").isVisible());
  await page.locator("#edit-host").click();
  await page.locator("#host").fill("https://custom.example.invalid");
  await page.locator("#preset-button").click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#host").inputValue(), "https://custom.example.invalid");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#preset").inputValue(), "openai");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#host").inputValue(), "https://custom.example.invalid");
  assert.equal(await dirty(), true);
  await page.selectOption("#preset", "local", { force: true });
  assert.ok(await page.locator("#name").isVisible(), "Second provider with same preset should ask for a name");
  await page.locator("#name").fill("New provider");
  await page.evaluate(() => { window.rejectWrite = true; });
  assert.equal(await confirm("Save"), false);
  const saveError = page.locator("form .draft-error");
  assert.ok(await saveError.isVisible());
  assert.match(await saveError.textContent(), /Storage unavailable/);
  assert.ok(await saveError.evaluate(alert => document.activeElement === alert));
  assert.equal(await page.locator("#list .ready").count(), 0);
  assert.equal(await page.locator("#name").inputValue(), "New provider");
  assert.equal(await page.evaluate(() => store.sidepanel_connections.length), 1);
  assert.equal(await dirty(), true);
  await page.evaluate(() => {
    window.rejectWrite = false;
    window.delayWrite = true;
    const form = document.querySelector("#form");
    form.requestSubmit();
    form.requestSubmit();
  });
  assert.equal(await page.evaluate(() => window.confirmSettingsLeave()), false);
  assert.equal(await page.evaluate(() => window.writes), 2);
  assert.ok(await page.locator("#save").isDisabled());
  assert.equal(await page.locator("#form").getAttribute("aria-busy"), "true");
  assert.equal(await saveError.count(), 0);
  await page.evaluate(() => window.releaseWrite());
  await page.locator("#editor").waitFor({ state: "hidden" });
  assert.deepEqual(await page.evaluate(() => store.sidepanel_connections.map(p => p.label)), ["Existing", "New provider"]);
  assert.equal(await page.locator("#list .ready").count(), 1);
  assert.equal(await dirty(), false);

  const row = page.locator("#list .row").first();
  const remove = row.getByRole("button", { name: "Remove", exact: true });
  await remove.click();
  await page.evaluate(() => { window.rejectWrite = true; });
  await remove.click();
  assert.ok(await row.getByRole("alert").isVisible());
  await page.evaluate(() => { window.rejectWrite = false; window.writes = 0; });
  await remove.evaluate(button => { button.click(); button.click(); });
  assert.equal(await page.evaluate(() => window.writes), 1);
  assert.ok(await row.getByRole("button", { name: "Keep" }).isDisabled());
  await page.evaluate(() => window.releaseWrite());
  assert.deepEqual(await page.evaluate(() => store.sidepanel_connections.map(p => p.label)), ["New provider"]);

  await open("mcp");
  await page.locator("#mcp-add").click();
  await page.locator("#mcp-url").fill("invalid");
  await page.locator("#mcp-save").click();
  assert.equal(await page.locator("#mcp-url").getAttribute("aria-invalid"), "true");
  assert.equal(await page.locator("#mcp-url").getAttribute("aria-describedby"), "mcp-status");
  await page.locator("#mcp-url").fill("https://example.invalid");
  assert.equal(await page.locator("#mcp-url").getAttribute("aria-invalid"), null);
  await page.evaluate(() => { window.rejectWrite = true; });
  await page.locator("#mcp-save").click();
  await page.locator("#mcp-form .draft-error").waitFor();
  assert.equal(await page.locator("#mcp-url").inputValue(), "https://example.invalid");
  assert.equal(await dirty(), true);
  await page.evaluate(() => { window.rejectWrite = false; });
  await page.locator("#mcp-save").click();
  await page.locator("#mcp-form").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => store.ki_mcp_servers.length), 1);
  await page.evaluate(() => { window.rejectWrite = true; });
  const mcpList = page.locator("#mcp-list");
  await mcpList.getByRole("button", { name: "Remove" }).click();
  await mcpList.getByRole("button", { name: "Remove" }).click();
  assert.ok(await mcpList.getByRole("alert").isVisible());
  await mcpList.getByRole("button", { name: "Keep" }).click();
  assert.equal(await mcpList.getByRole("alert").count(), 0);
  assert.equal(await page.evaluate(() => store.ki_mcp_servers.length), 1);
  const editServer = mcpList.getByRole("button", { name: "Edit" });
  await editServer.click();
  await page.evaluate(() => {
    chrome.runtime.sendMessage = () => new Promise((_, reject) => { window.rejectCheck = () => reject(Error("Outdated result")); });
  });
  await page.click("#mcp-test");
  await page.click("#mcp-cancel");
  assert.ok(await editServer.evaluate(button => button === document.activeElement));
  await page.click("#mcp-add");
  await page.fill("#mcp-url", "https://new.example.invalid");
  assert.ok(await page.locator("#mcp-save").isEnabled());
  await page.evaluate(() => window.rejectCheck());
  assert.equal(await page.locator("#mcp-status").textContent(), "");
  await page.evaluate(() => {
    chrome.runtime.sendMessage = async () => ({ ok: false, error: "Cannot reach this address" });
  });
  assert.equal(await confirm("Save"), false);
  assert.equal(await page.locator("#mcp-status").textContent(), "Cannot reach this address");
  await page.fill("#mcp-url", "https://other.example.invalid");
  assert.equal(await page.locator("#mcp-status").textContent(), "");
  await page.click("#mcp-cancel");
  assert.equal(await dirty(), false);
  assert.deepEqual(errors, []);
  console.log("Native Back, draft recovery, preset Escape, single writes, reset, removal and stale feedback passed");
}

(async () => {
  const browser = await chromium.launch({ executablePath: require("../../chromium-path.cjs") });
  try { await check(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
