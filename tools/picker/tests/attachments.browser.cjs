// Ephemeral profile with synthetic files, a local catalog fixture and a mock send sink.
const assert = require("node:assert/strict"), path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA || "", "npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root = path.resolve(__dirname, "../../..");
async function main() {
  const context = await chromium.launchPersistentContext("", {
    executablePath: require("../../chromium-path.cjs"), headless: true, offline: true,
    viewport: { width: 320, height: 760 }, colorScheme: "dark",
    args: ["--disable-extensions-except=" + root, "--load-extension=" + root, "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const base = new URL(worker.url()).host;
    await page.route("https://catalog.invalid/**", route => route.fulfill({ json: { data: [{ id: "sample", name: "Sample" }] } }));
    await worker.evaluate(() => chrome.storage.local.set({ sidepanel_language: "en", sidepanel_theme: "dark",
      sidepanel_connections: [{ id: "test", label: "Local sample", presetId: "local", host: "https://catalog.invalid", apiKey: "", modelIds: ["sample"] }],
    }));
    await page.addInitScript(() => {
      if (!location.pathname.endsWith("/sidepanel.html")) return;
      // The real composer can restore its view. Its final send ends in this local mock.
      window.testSends = [];
      const connect = chrome.runtime.connect.bind(chrome.runtime);
      chrome.runtime.connect = (...args) => {
        const port = connect(...args), post = port.postMessage.bind(port);
        port.postMessage = message => {
          if (message.kind === "send") window.testSends.push(message);
          else post(message);
        };
        return port;
      };
      chrome.storage.session.onChanged.addListener(changes => {
        for (const { newValue } of Object.values(changes)) {
          const items = newValue?.attachments;
          if (Array.isArray(items)) window.testSavedFiles = items.map(file => file.status).join();
        }
      });
    });
    await page.goto("chrome-extension://" + base + "/pages/sidepanel.html");
    await page.locator(".ki-profile-control select:enabled").waitFor();
    await page.locator(".wb-model-name").filter({ hasText: /sample/i }).waitFor();
    const input = page.locator(".wb-file-input"), tray = page.locator(".wb-att-tray");
    const rows = page.locator(".ki-attachment-failures li"), send = page.locator(".wb-send");
    const files = [
      { name: "legend.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") },
      { name: "budget.xls", mimeType: "application/vnd.ms-excel", buffer: Buffer.from("sample") },
      { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("Example text.") },
    ];
    const editor = page.locator(".wb-editor"), back = page.locator(".wb-settings-back");
    const settings = page.locator(".wb-topnav-settings > button");
    const skip = page.locator(".ki-attachment-failures > button");
    await editor.fill("A draft");
    for (const batch of [files, [...files].reverse()]) {
      await input.setInputFiles(batch);
      if (batch === files) {
        await page.waitForFunction(() => window.testSavedFiles === "error,error,ready");
        await page.reload();
      }
      await page.getByRole("button", { name: "Send without failed files" }).waitFor();
      assert.equal(await rows.count(), 2);
      assert.match(await rows.filter({ hasText: "legend.svg" }).innerText(), /Supported/);
      assert.match(await rows.filter({ hasText: "budget.xls" }).innerText(), /CSV/);
      assert.equal(await page.getByRole("button", { name: /^Retry / }).count(), 0);
      assert.equal(await send.isDisabled(), true);
      assert.equal(await tray.locator(".wb-file-card").count(), 1);
      assert.match(await tray.innerText(), /notes\.txt/);
      assert(await rows.evaluateAll(nodes => nodes.every(row => row.scrollWidth <= row.clientWidth)));
      await editor.press("Enter");
      assert.equal(await rows.count(), 2);
      if (batch === files) {
        await settings.click();
        await page.locator('.ki-choice label:has(input[value="light"])').click();
        await page.locator('[data-settings-row="profiles"]').click();
        await page.locator('.wb-models-frame[aria-busy="false"]').waitFor();
        await back.click();
        await back.click();
        await skip.waitFor();
        assert.equal(await editor.innerText(), "A draft");
        assert.match(await rows.filter({ hasText: "legend.svg" }).innerText(), /Supported/);
        assert.match(await rows.filter({ hasText: "budget.xls" }).innerText(), /CSV/);
        assert.equal(await tray.locator(".wb-file-card").count(), 1);
        assert.deepEqual(await page.evaluate(() => window.testSends), []);
        await skip.click();
        const sent = await page.evaluate(() => window.testSends);
        assert.equal(sent.length, 1);
        assert.equal(sent[0].text, "A draft");
        assert.deepEqual(sent[0].attachments.map(item => [item.fileName, item.text]), [["notes.txt", "Example text."]]);
        await page.waitForFunction(() => window.testSavedFiles === "");
        assert.equal(await rows.count(), 0);
        assert.equal(await tray.count(), 0);
        continue;
      }
      await page.getByRole("button", { name: "Remove attachment legend.svg" }).click();
      assert.equal(await rows.count(), 1);
      assert.match(await rows.innerText(), /budget\.xls/);
      await page.getByRole("button", { name: "Remove attachment budget.xls" }).click();
      assert.equal(await send.isEnabled(), true);
      await tray.hover();
      await tray.getByRole("button", { name: "Remove attachment" }).click();
      await tray.waitFor({ state: "detached" });
    }
    await page.evaluate(() => {
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = function () {
        File.prototype.arrayBuffer = read;
        throw new DOMException("Interrupted", "NotReadableError");
      };
    });
    await input.setInputFiles(files[2]);
    await page.getByRole("button", { name: "Retry notes.txt" }).click();
    await tray.locator(".wb-file-card:not(.is-parsing)").waitFor();
    assert.equal(await rows.count(), 0);
    assert.equal(await tray.locator(".wb-file-card").count(), 1);
    assert.equal(await send.isEnabled(), true);
    // Exercise the text parser's separate size-limit message too.
    const large = { name: "large.txt", mimeType: "text/plain", buffer: Buffer.alloc(200_001, "a") };
    await input.setInputFiles([files[0], files[1], large]);
    await page.waitForFunction(() => window.testSavedFiles === "ready,error,error,error");
    assert.match(await rows.filter({ hasText: "large.txt" }).innerText(), /too large/);
    await settings.click();
    await page.locator('.ki-choice label:has(input[value="zh-CN"])').click();
    await page.locator("html[lang=zh-CN]").waitFor();
    await back.click();
    await skip.waitFor();
    assert.match(await rows.filter({ hasText: "legend.svg" }).innerText(), /支持/);
    assert.match(await rows.filter({ hasText: "budget.xls" }).innerText(), /另存为 CSV/);
    assert.match(await rows.filter({ hasText: "large.txt" }).innerText(), /文件文本过大/);
    // Simulate a persisted draft whose file content was lost in storage.
    const key = await page.evaluate(async () => Object.entries(await chrome.storage.session.get(null))
      .find(([key, value]) => key.startsWith("att:") && value === "Example text.")?.[0]);
    assert.ok(key);
    await page.evaluate(key => chrome.storage.session.remove(key), key);
    await page.reload();
    await rows.filter({ hasText: "notes.txt" }).waitFor();
    assert.equal(await rows.count(), 4);
    assert.match(await rows.filter({ hasText: "budget.xls" }).innerText(), /另存为 CSV/);
    assert.equal(await tray.count(), 0);
    assert.equal(await send.isDisabled(), true);
    assert.equal(await skip.count(), 0);
    await editor.press("Enter");
    assert.deepEqual(await page.evaluate(() => window.testSends), []);
    assert.deepEqual(errors, []);
    console.log("Mixed batches, settings, partial send, draft restore, localization, removal and retry passed.");
  } finally {
    await context.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
