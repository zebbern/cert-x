// Exercise the two settings surfaces in a disposable extension profile.
const assert = require("node:assert/strict");
const { chromium } = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");

async function checkImportLocation(page) {
  // Invalid data exercises the preview only. Never import or contact a server.
  await page.getByRole("button",{name:"Import configuration"}).click();
  const input = page.locator("#mcp-import-json");
  const status = page.locator("#mcp-import-status");
  const examples = [
    ['{\n  "name": "X",\n  "data": X,\n  "other": 5\n}', "X", 3, 11],
    ['{\n  "data": 1,\n  }', "}", 3, 3],
    ['{"data":', "", 1, 9],
    ['{"name":"' + "a".repeat(1500) + '",}', "}", 1, 1512],
  ];
  for (const [source, expected, line, column] of examples) {
    await input.fill(source);
    assert.equal(await input.getAttribute("aria-invalid"), null);
    assert.equal(await status.textContent(), "");
    await page.locator("#mcp-import-preview").click();
    const selected = await input.evaluate(el => ({
      focus:el===document.activeElement, start:el.selectionStart, value:el.value.slice(el.selectionStart,el.selectionEnd),
      remaining:el.scrollHeight-el.clientHeight-el.scrollTop,
    }));
    assert.ok(selected.focus);
    assert.equal(selected.value, expected);
    assert.equal(selected.start, expected ? source.lastIndexOf(expected) : source.length);
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    assert.equal(await input.getAttribute("aria-describedby"), "mcp-import-status");
    assert.ok((await status.textContent()).startsWith("Invalid JSON at line "+line+", column "+column+"."));
    assert.equal((await status.textContent()).includes('"data"'),false);
    assert.ok(await page.locator("#mcp-import-save").isHidden());
    if (source.length > 1000) assert.ok(selected.remaining < 2, "Wrapped error should be visible");
  }
}

async function check(browser) {
  const worker = browser.serviceWorkers()[0] || await browser.waitForEvent("serviceworker");
  const base = "chrome-extension://" + new URL(worker.url()).host;
  const panel = await browser.newPage(), page = await browser.newPage(), errors = [];
  await page.setViewportSize({width:320,height:510});
  for (const tab of [panel, page]) tab.on("pageerror", error => errors.push(error.message));
  const settings = base + "/providers/providers.html?section=profiles&session=sample%201&theme=dark";
  for (const lang of ["en", "zh-CN"]) {
    await worker.evaluate(sidepanel_language => chrome.storage.local.set({ sidepanel_language }), lang);
    await page.goto(settings);
    await page.locator("main:not([inert]) .context-list").waitFor();
    const links = await page.locator(".settings-nav a").evaluateAll(nodes => nodes.map(a => {
      const params = new URL(a.href).searchParams;
      return { id: params.get("section"), label: a.textContent, session: params.get("session"), theme: params.get("theme") };
    }));
    assert.equal(links.length, 9);
    assert.ok(links.every(link => link.session === "sample 1" && link.theme === "dark"));
    assert.equal(await page.locator(".settings-nav [aria-current=page]").textContent(), await page.title());
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "H2");
    assert.equal(await page.evaluate(() => document.activeElement.textContent), await page.title());
    if (lang === "en") {
      await page.getByRole("button", { name: "Edit", exact: true }).first().click();
      await page.getByLabel("Instructions").fill("Temporary edit");
      await page.locator(".settings-nav [aria-current=page]").click();
      assert.equal(await page.getByRole("dialog").count(),0);
      assert.equal(await page.getByLabel("Instructions").inputValue(), "Temporary edit");
      const models = page.locator(".settings-nav").getByText("Models", { exact: true });
      await models.click();
      await page.getByRole("button", { name: "Keep editing" }).click();
      assert.equal(await page.getByLabel("Instructions").inputValue(), "Temporary edit");
      await models.click();
      await page.getByRole("button", { name: "Discard changes" }).click();
      await page.locator("main:not([inert]) #saved").waitFor();
      assert.equal(new URL(page.url()).searchParams.get("session"), "sample 1");
      await page.goto(page.url() + "&provider=new");
      await page.locator("main:not([inert]) #editor").waitFor();
      assert.equal(await page.evaluate(() => document.activeElement.id), "preset-button");
      assert.equal(await page.locator(".settings-nav a[href*='provider=']").count(), 0);
    }
    for (const { id, label } of links.filter(item => ["models", "workspaces", "mcp"].includes(item.id))) {
      await page.goto(settings.replace("section=profiles", "section=" + id));
      await page.locator("main:not([inert]) .settings-nav").waitFor();
      assert.equal(await page.title(), label);
      assert.equal(await page.evaluate(() => document.activeElement.textContent), label);
      assert.equal(await page.locator("main > section[hidden]:not(:empty)").count(),0);
      await page.waitForFunction(()=>{
        const nav=document.querySelector(".settings-nav"), active=nav.querySelector("[aria-current]");
        return nav.clientHeight < 60 && active.offsetLeft >= nav.scrollLeft &&
          active.offsetLeft + active.offsetWidth <= nav.scrollLeft + nav.clientWidth + 1;
      });
      assert.ok(await page.locator("html").evaluate(el=>el.scrollWidth<=el.clientWidth));
      if (lang === "en" && id === "mcp") await checkImportLocation(page);
      if (lang === "zh-CN") {
        const headings = await page.locator("h1:visible, h2:visible, summary:visible").allTextContents();
        assert.ok(headings.every(text => /\p{Script=Han}/u.test(text)), JSON.stringify(headings));
        if (id === "workspaces") {
          await page.locator(".context-settings .toolbar button").click();
          const options = page.getByRole("group", { name:"MCP 连接", exact:true }).locator("label span");
          assert.deepEqual(await options.allTextContents(), ["沿用配置文件", "所有服务器", "选定的服务器"]);
        }
      }
    }
    await panel.goto(base + "/pages/sidepanel.html");
    await panel.bringToFront();
    await panel.locator(".ki-setup-action").waitFor();
    await panel.locator(".ki-setup-action").press("Enter");
    const frame = panel.frameLocator("iframe.wb-models-frame");
    await panel.locator("iframe.wb-models-frame[aria-busy=false]").waitFor();
    assert.ok(await frame.locator("#editor #preset-button:focus").isVisible(), "Add provider jumps directly to the provider picker");
    await panel.locator(".wb-settings-back").click();
    await panel.locator(".ki-setup-action:focus").waitFor();
    await panel.locator(".wb-topnav-settings > button").click();
    const rows = panel.locator("[data-settings-row]");
    await rows.first().waitFor();
    const items = await rows.evaluateAll(nodes => nodes.map(n => ({ id: n.dataset.settingsRow, label: n.querySelector(".wb-set-row-label").textContent })));
    assert.deepEqual(items, links.map(({ id, label }) => ({ id, label })));
    if (lang === "zh-CN") assert.ok(items.every(item => /\p{Script=Han}/u.test(item.label)));
    await panel.locator("[data-settings-row=profiles]").click();
    await panel.locator("iframe.wb-models-frame[aria-busy=false]").waitFor();
    assert.equal(await panel.evaluate(() => document.activeElement.className), "wb-settings-title");
    await frame.locator(".context-list").waitFor();
    if (lang === "en") {
      await frame.getByRole("button", { name: "Edit", exact: true }).first().click();
      const input = frame.getByLabel("Instructions");
      await input.fill("A draft I want to keep.");
      const opened = browser.waitForEvent("page");
      await panel.getByRole("link", { name: "Open saved settings in a new tab" }).click();
      const expanded = await opened;
      await expanded.locator("main:not([inert]) .context-list").waitFor();
      const params = new URL(expanded.url()).searchParams;
      assert.equal(params.get("section"), "profiles");
      assert.deepEqual([...params.keys()], ["section", "theme"]);
      assert.equal(await expanded.locator(".context-editor:visible").count(), 0);
      await expanded.close();
      await panel.bringToFront();
      assert.equal(await input.inputValue(), "A draft I want to keep.");
      await panel.locator(".wb-settings-back").click();
      await frame.getByRole("button", { name: "Keep editing" }).click();
      assert.equal(await input.inputValue(), "A draft I want to keep.");
      await panel.locator(".wb-settings-back").click();
      await frame.getByRole("button", { name: "Discard changes" }).click();
    } else await panel.locator(".wb-settings-back").click();
    await panel.locator("[data-settings-row=profiles]:focus").waitFor();
    if (lang === "en") {
      await panel.locator("[data-settings-row=profiles]").press("Enter");
      await frame.getByRole("button", { name: "Duplicate" }).first().click();
      await frame.getByLabel("Name", { exact: true }).fill("Draft save test");
      await panel.locator(".wb-settings-back").click();
      await frame.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
      await panel.locator("[data-settings-row=profiles]:focus").waitFor();
      await page.goto(settings);
      await page.locator("main:not([inert]) .context-list").waitFor();
      assert.equal(await page.getByRole("heading", { name: "Draft save test" }).count(), 1);
    }
    await panel.locator(".wb-settings-back").click();
    await panel.locator(".wb-topnav-settings > button:focus").waitFor();
  }
  await panel.setViewportSize({ width: 320, height: 812 });
  await worker.evaluate(() => chrome.storage.local.set({ sidepanel_zoom: 1.5, sidepanel_language: "en" }));
  await panel.reload();
  await panel.locator(".wb-topnav-settings > button").click();
  const title = await panel.locator(".wb-settings-title").boundingBox();
  const version = await panel.locator(".ki-settings-version").boundingBox();
  assert.ok(title.x + title.width <= version.x, "Heading and version must not overlap at maximum zoom");
  const home = panel.locator(".ki-settings-home"), mcp = panel.locator("[data-settings-row=mcp]");
  await mcp.evaluate(row=>row.scrollIntoView({block:"center"}));
  const prior = await home.evaluate(el=>el.scrollTop);
  assert.ok(prior > 0);
  await mcp.click();
  await panel.locator("iframe.wb-models-frame[aria-busy=false]").waitFor();
  await panel.locator(".wb-settings-back").click();
  await panel.locator("[data-settings-row=mcp]:focus").waitFor();
  assert.ok(Math.abs(await home.evaluate(el=>el.scrollTop)-prior)<1,"Restore settings list scroll and focus");
  await panel.locator("[data-settings-row=profiles]").click();
  const names = panel.frameLocator("iframe.wb-models-frame").locator(".context-saved-row h3");
  await names.first().waitFor();
  assert.ok(await names.evaluateAll(nodes => nodes.every(n => n.scrollWidth <= n.clientWidth)), "Avoid single-letter profile names");
  const narrow = panel.frameLocator("iframe.wb-models-frame");
  for (const id of ["workspaces", "models", "mcp", "local", "tools", "browser", "health"]) {
    await panel.locator(".wb-settings-back").click();
    await panel.locator("[data-settings-row=" + id + "]").click();
    await panel.locator("iframe.wb-models-frame[aria-busy=false]").waitFor();
    if (id === "models") {
      // The parent document is zoomed and the iframe measures CSS pixels.
      // Click the actual screen position, as a user would at 150% zoom.
      const frameBox = await panel.locator("iframe.wb-models-frame").boundingBox();
      const center = await narrow.locator("#add").evaluate(button => {
        const rect = button.getBoundingClientRect();
        return {x:rect.x+rect.width/2,y:rect.y+rect.height/2,width:innerWidth};
      });
      const scale = frameBox.width / center.width;
      await panel.mouse.click(frameBox.x + center.x * scale, frameBox.y + center.y * scale);
      const keyRow = narrow.locator("#editor .key-row:visible");
      // Chrome 161 reports an input's clientWidth without its padding; its box width reads the same on every version.
      const keySizes = await keyRow.evaluate(row => ({ scroll: row.scrollWidth, row: row.clientWidth, input: row.querySelector("input").getBoundingClientRect().width, viewport: innerWidth }));
      assert.ok(keySizes.scroll <= keySizes.row && keySizes.input >= keySizes.row / 2, "The key input fills half of its row without overflow: " + JSON.stringify(keySizes));
    }
    if (id === "workspaces") {
      await narrow.locator(".context-settings .toolbar button").press("Enter");
      await narrow.locator(".context-editor").waitFor();
      assert.ok(await narrow.getByRole("radio", {name:"Profile default",exact:true}).isChecked());
      assert.ok(await narrow.locator(".context-editor select:visible").evaluateAll(nodes => nodes.length && nodes.every(n => n.scrollWidth <= n.clientWidth)));
    }
    if (id === "mcp") {
      assert.ok(await narrow.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
      await narrow.locator("#mcp-add").press("Enter");
      assert.ok(await narrow.locator("#mcp-url:focus").isVisible());
    }
    assert.ok(await narrow.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth), id + " fits at maximum zoom");
    const bounds = await panel.locator("iframe.wb-models-frame").boundingBox();
    assert.ok(bounds.x>=0 && bounds.x+bounds.width<=321,id+" frame stays on screen at maximum zoom");
  }
  assert.deepEqual(errors, []);
  console.log("Settings verified in both languages, with matched menus, focus restoration and draft-aware Back");
}

async function run() {
  const browser = await chromium.launchPersistentContext("", {
    executablePath: require("../../chromium-path.cjs"), headless: true, viewport: { width: 390, height: 812 },
    args: ["--disable-extensions-except=" + root, "--load-extension=" + root, "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  try { await check(browser); }
  finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
