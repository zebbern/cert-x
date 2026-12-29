// Real panel and deferred removal queue with a synthetic list and controlled
// write responses. Never read or delete chats from an existing Chrome profile.
const assert = require("node:assert/strict"), path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA, "npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root = path.resolve(__dirname, "../../..");
async function check(browser) {
  const worker = browser.serviceWorkers()[0] || await browser.waitForEvent("serviceworker");
  const page = await browser.newPage(), errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await worker.evaluate(() => chrome.storage.local.set({ sidepanel_language: "en" }));
  await page.addInitScript(() => {
    const original = chrome.runtime.sendMessage.bind(chrome.runtime);
    window.mode = "loading";
    window.rows = ["Monday", "Tuesday"].map(title => ({ chatId: "test-" + title, title, lastActiveAt: Date.now(), preview: "" }));
    chrome.runtime.sendMessage = async (message, ...args) => {
      if (message.type === "HISTORY_LIST") {
        if (mode === "loading") await new Promise(resolve => { window.show = resolve; });
        if (mode === "read-error") throw Error("Unreadable");
        if (mode === "bad-list") return { error: "Unavailable" };
        if (mode === "empty") return { entries: [] };
        return { entries: structuredClone(rows) };
      }
      if (message.type === "HISTORY_RENAME") {
        if (mode === "write-error") return { ok: false, title: null, error: "Not saved" };
        rows.find(row => row.chatId === message.chatId).title = message.title;
        return { title: message.title };
      }
      if (message.type === "HISTORY_DELETE" && message.action === "now") {
        if (mode === "delete-error") return { error: "delete" };
        window.rows = rows.filter(row => row.chatId !== message.chatId);
        await chrome.storage.local.set({ ki_history_removals: {} });
        return { success: true };
      }
      return original(message, ...args);
    };
  });
  await page.goto("chrome-extension://" + new URL(worker.url()).host + "/pages/sidepanel.html");
  const history = page.locator(".wb-history-page");
  const open = () => page.getByRole("button", { name: /history/i }).click();
  const close = () => history.locator(".wb-settings-back").click();
  const mode = value => page.evaluate(value => { window.mode = value; }, value);
  const button = name => history.getByRole("button", { name, exact: true });
  const titles = history.locator(".wb-history-title");
  const row = title => history.locator(".wb-history-row").filter({ hasText: title });
  await open();
  await history.getByText("Loading history…").waitFor();
  await page.evaluate(() => { window.mode = "read-error"; window.show(); });
  await history.getByText("Couldn’t load history.").waitFor();
  assert.equal(await history.locator(".wb-history-empty").count(), 0);
  await mode("normal");
  await button("Retry").click();
  await row("Monday").waitFor();
  await mode("bad-list");
  await page.evaluate(() => chrome.storage.local.set({ ki_history_removals: {} }));
  await history.getByText(/Couldn’t refresh/).waitFor();
  assert.deepEqual(await titles.allTextContents(), ["Monday", "Tuesday"]);
  await mode("write-error");
  await button("Retry").click();
  await history.getByText(/Couldn’t refresh/).waitFor({ state: "hidden" });
  await row("Monday").hover();
  await row("Monday").locator(".wb-history-action").first().click();
  const input = history.locator(".wb-history-rename");
  await input.fill("Reading group");
  await input.press("Enter");
  await history.getByText(/Couldn’t rename.*Monday/).waitFor();
  assert.equal(await input.inputValue(), "Reading group");
  assert.equal(await input.evaluate(el => el === document.activeElement), true);
  await mode("normal");
  await button("Retry").click();
  await row("Reading group").waitFor();
  await close(); await open();
  await row("Reading group").waitFor();
  assert.deepEqual(await titles.allTextContents(), ["Reading group", "Tuesday"]);
  const remove = row("Reading group").locator(".wb-history-action.is-danger");
  await mode("read-error");
  await remove.press("Enter");
  await button("Undo").waitFor();
  await history.getByText(/Couldn’t refresh/).waitFor();
  assert.ok(await button("Undo").evaluate(el => el === document.activeElement));
  assert.deepEqual(await titles.allTextContents(), ["Tuesday"]);
  await mode("normal");
  await close(); await open();
  await button("Undo").press("Enter");
  await row("Reading group").locator(".wb-history-open:focus").waitFor();
  assert.deepEqual(await titles.allTextContents(), ["Reading group", "Tuesday"]);
  await remove.press("Enter");
  await mode("delete-error");
  await button("Delete now").click();
  await history.getByText(/Couldn’t delete chat/).waitFor();
  await mode("normal");
  await button("Delete now").click();
  await button("Undo").waitFor({ state: "hidden" });
  assert.deepEqual(await titles.allTextContents(), ["Tuesday"]);
  await close(); await mode("empty"); await open();
  await history.locator(".wb-history-empty").waitFor();
  assert.equal(await history.locator("[role=alert]").count(), 0);
  assert.deepEqual(errors, []);
  console.log("History loading, empty, stale read, retry, rename, keyboard Undo, reopen and Delete now passed.");
}
(async () => {
  const browser = await chromium.launchPersistentContext("", {
    executablePath: require("../../chromium-path.cjs"), headless: true, viewport: { width: 320, height: 740 },
    args: ["--disable-extensions-except=" + root, "--load-extension=" + root, "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  try { await check(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
