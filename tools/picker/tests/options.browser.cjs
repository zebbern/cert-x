// Exercise Chrome's options entry point using only a disposable profile.
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("../../playwright-module.cjs");
const root = path.resolve(__dirname, "../../..");

async function check(context) {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const base = "chrome-extension://" + new URL(worker.url()).host;
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const set = values => worker.evaluate(values => chrome.storage.local.set(values), values);
  const grants = () => worker.evaluate(async () => (await chrome.storage.local.get("sidepanel_permissions")).sidepanel_permissions);
  await set({sidepanel_language:"en", sidepanel_theme:"light", sidepanel_permissions:{}});
  await page.setViewportSize({width:320,height:510});
  await page.goto(base + "/pages/options.html");
  await page.getByText("No domains granted yet", {exact:true}).waitFor();
  assert.equal(await page.title(), "cert-x side panel settings");
  await page.locator("#open-panel:enabled").waitFor();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  assert.equal(await page.locator("#revoke-all").isVisible(), false);
  const permissions = {"z.invalid":["navigate","read_page","navigate"],"a.invalid":["interact","execute_js"]};
  await set({sidepanel_permissions:permissions});
  const rows = page.locator("#grants li");
  await rows.nth(1).waitFor();
  assert.deepEqual(await rows.locator("bdi").allTextContents(), ["a.invalid","z.invalid"]);
  assert.match(await rows.first().innerText(), /Actions: interact, execute_js/);
  assert.match(await rows.last().innerText(), /Actions: navigate, read_page\s+Revoke/);
  await rows.first().getByRole("button", {name:/Revoke.*a\.invalid/}).press("Enter");
  await rows.nth(1).waitFor({state:"detached"});
  assert.deepEqual(await grants(), {"z.invalid":permissions["z.invalid"]});
  await set({sidepanel_language:"zh-CN",sidepanel_theme:"dark"});
  await page.getByRole("heading", {name:"已授权的域名"}).waitFor();
  assert.equal(await page.title(), "cert-x 侧边栏设置");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
  assert.equal(await page.locator("#models").textContent(), "模型");
  assert.equal(await page.locator("#tools").textContent(), "工具与权限");
  assert(await page.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth));
  for (const id of ["models", "tools"]) {
    const link = page.locator("#" + id);
    assert.equal(await link.evaluate(a => a.href), base + "/providers/providers.html?section=" + id);
  }
  await page.getByRole("button", {name:"撤销全部授权"}).click();
  await page.getByText("还没有授权的域名", {exact:true}).waitFor();
  assert.deepEqual(await grants(), {});
  await page.locator("#open-panel").click();
  await page.waitForFunction(async () =>
    (await chrome.runtime.getContexts({contextTypes:["SIDE_PANEL"]})).length === 1 ||
    document.querySelector("#error").textContent
  );
  assert.equal(await page.locator("#error").textContent(), "");
  assert.deepEqual(errors, []);
  console.log("Options, live language/theme, settings links, grant revocation and opening the side panel passed.");
}
(async () => {
  const context = await chromium.launchPersistentContext("", {
    executablePath:require("../../chromium-path.cjs"), headless:false,
    args:["--disable-extensions-except=" + root, "--load-extension=" + root,
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]
  });
  try { await check(context); } finally { await context.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
