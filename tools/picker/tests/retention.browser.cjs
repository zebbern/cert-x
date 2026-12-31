// An actual restart distinguishes a retained row from a cached title.
const assert = require("node:assert/strict");
const fixture = require("./chat-ui-fixture.cjs");
const invite = "Archive invitation Sunday", answer = "Your club archive has a meeting on Sunday.";
const room = number => "Planning room " + String(number).padStart(2, "0");

async function check(page, reply, restart) {
  const button = name => page.getByRole("button", { name, exact: true });
  const workspace = page.getByLabel("Workspace", { exact: true });
  const settings = page.frameLocator(".wb-models-frame");
  const history = page.locator(".wb-history-page"), titles = history.locator(".wb-history-title");
  const idle = () => page.locator(".ki-profile-control > button:enabled").waitFor();
  async function workspaceSettings() {
    await page.locator(".wb-topnav-settings > button").click();
    await page.locator("[data-settings-row=workspaces]").click();
    await settings.locator(".context-list").waitFor();
  }
  async function back() {
    await page.locator(".wb-settings-back").click();
    await page.locator(".ki-settings-home .wb-set-row").first().waitFor();
    await page.locator(".wb-settings-back").click();
    await idle();
  }
  async function send(question, answerText) {
    reply(answerText);
    const editor = page.locator(".wb-editor").first();
    await editor.fill(question);
    await page.locator(".wb-send:enabled").waitFor();
    assert.equal(await editor.innerText(), question);
    await editor.press("Enter");
    await page.locator(".wb-assistant-body").filter({ hasText: answerText }).waitFor();
    await idle();
  }
  async function newChat() {
    await button("New task").click();
    const welcome = page.locator(".wb-welcome-prompt").first(), confirm = button("Start new task");
    await welcome.or(confirm).first().waitFor();
    if (await confirm.isVisible()) await confirm.click();
    await welcome.waitFor();
    await idle();
  }
  async function verifyHistory(first, kept) {
    await button("Chat history").click();
    await history.locator(".wb-history-foot").waitFor();
    const original = history.locator(".wb-history-row").filter({ hasText: invite });
    if (kept) await original.getByText("Kept", { exact: true }).waitFor();
    const names = (await titles.allTextContents()).map(name => name.toLowerCase()).sort();
    const expected = [invite, ...Array.from({ length: 10 }, (_, i) => room(first + i))];
    assert.deepEqual(names, expected.map(name => name.toLowerCase()).sort());
    assert.equal(await history.getByText("Kept", { exact: true }).count(), kept ? 1 : 0);
    if (restart) {
      await original.locator(".wb-history-open").click();
      const body = page.locator(".wb-assistant-body").filter({ hasText: answer }), confirm = button("Open");
      await body.or(confirm).first().waitFor();
      if (await confirm.isVisible()) await confirm.click();
      await body.waitFor();
      assert.equal(await body.innerText(), answer);
      assert.ok(await page.getByText(invite, { exact: true }).isVisible());
    } else {
      await history.locator(".wb-settings-back").click();
      await idle();
    }
  }

  if (restart) return await verifyHistory(2, true);
  await workspaceSettings();
  await settings.getByRole("button", { name: "New workspace" }).click();
  await settings.locator(".context-editor").getByLabel("Name", { exact: true }).fill("Club records");
  await settings.getByRole("button", { name: "Save", exact: true }).click();
  await settings.getByRole("heading", { name: "Club records" }).waitFor();
  await back();
  await workspace.click();
  await page.getByRole("menuitemradio", { name: "Club records" }).click();
  await page.locator(".ki-workspace-name").filter({ hasText: "Club records" }).waitFor();
  await send(invite, answer);
  for (let i = 1; i <= 10; i++) {
    await newChat();
    if (i === 1) {
      await workspace.click();
      await page.getByRole("menuitemradio", { name: "No workspace", exact: true }).click();
      await page.locator(".ki-workspace-name").waitFor({ state: "hidden" });
    }
    assert.equal(await page.locator(".ki-workspace-name").count(), 0);
    await send(room(i), "Confirmed reading room number " + i + ".");
  }
  await verifyHistory(1, false);
  await workspaceSettings();
  await settings.getByRole("button", { name: "Edit", exact: true }).click();
  await settings.getByRole("button", { name: "Delete", exact: true }).click();
  await settings.getByRole("button", { name: "Delete workspace", exact: true }).click();
  await settings.getByRole("dialog").waitFor({ state: "hidden" });
  await back();
  await verifyHistory(1, true);
  await page.reload();
  await idle();
  await verifyHistory(1, true);
  await newChat();
  await send(room(11), "Confirmed reading room number eleven.");
  await verifyHistory(2, true);
}

fixture.withProfile(async open => {
  for (const restart of [false, true]) await open(restart, (page, reply) => check(page, reply, restart));
  assert.equal(fixture.answers, 12, "Opening the retained chat should not send another message");
  console.log("Workspace removal kept the older transcript through cleanup, reload and restart. Ordinary history kept rooms 02 to 11.");
}).catch(error => { console.error(error); process.exitCode = 1; });
