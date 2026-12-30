// Follow a real user turn through /compact, a browser restart and a follow-up.
// The provider is the loopback text service used by the chat UI fixtures.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");
const original = "Which novel did we pick for the May club?";
const answer = "We selected Emma.";
const summary = "May group summary. Emma by Jane Austen.";
const followup = "Who wrote it?";

async function send(page, text) {
  await page.locator(".wb-editor").first().fill(text);
  await page.locator(".wb-send:enabled").click();
}
const idle = page => page.locator(".ki-profile-control select:enabled").waitFor();

withProfile(async open => {
  await open(false, async (page, respond, requests) => {
    respond(answer);
    await send(page, original);
    await page.getByText(answer,{exact:true}).waitFor();
    await idle(page);
    respond(summary);
    await page.locator(".wb-editor").first().click();
    await page.keyboard.type("/compact");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.getByText(/Context compacted \(about/).first().waitFor();
    await idle(page);
    assert.equal(requests.length,2);
    const history = JSON.stringify(requests.at(-1).messages);
    assert.ok(history.includes(original));
    assert.ok(history.includes(answer));
    assert.match(history,/You are about to run out of context/);
  });
  await open(true, async (page, respond, requests) => {
    await page.getByRole("button",{name:"Chat history",exact:true}).click();
    await page.locator(".wb-history-open").first().click();
    await page.getByText(original,{exact:true}).first().waitFor();
    await idle(page);
    assert.equal(requests.length,2,"replay should not send another request");
    respond("Jane Austen.");
    await send(page,followup);
    await page.getByText("Jane Austen.",{exact:true}).first().waitFor();
    await idle(page);
    assert.equal(requests.length,3);
    const messages = requests.at(-1).messages;
    // Reopening injects a resumption reminder, and the current browser
    // environment follows the question. Check the actual user text in order.
    const userText = messages.filter(m=>m.role === "user").map(m=>m.content)
      .filter(text=>!text.startsWith("<system-reminder>"));
    assert.equal(userText.length,3);
    assert.equal(userText[0],original);
    assert.match(userText[1],/^The conversation so far has been compacted/);
    assert.ok(userText[1].endsWith(summary));
    assert.equal(userText[2],followup);
    assert.equal(messages.some(m=>m.role==="assistant" && JSON.stringify(m.content).includes(answer)),false);
  });
  console.log("Chat summary and follow-up survived a Chrome restart without replaying a request.");
}).catch(error => {console.error(error); process.exitCode=1;});
