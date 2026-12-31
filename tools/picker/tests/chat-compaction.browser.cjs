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
const idle = page => page.locator(".ki-profile-control > button:enabled").waitFor();

function charged(content, cost) {
  return () => ({role:"assistant", content, usage:{prompt_tokens:250,completion_tokens:40,cost}});
}

async function checkSpend(page, cost) {
  const meter=page.locator(".wb-context-indicator");
  await meter.focus();
  const detail=await meter.getByRole("tooltip").innerText();
  assert.ok(detail.includes("Conversation · "+cost),detail);
  assert.match(detail,/Summaries · \$0\.001\b/);
  await page.keyboard.press("Escape");
}

withProfile(async open => {
  await open(false, async (page, respond, requests, endpoints) => {
    // Both providers list the same model ID. The profile overrides the
    // application default for chat, compaction and restored conversations.
    await page.evaluate(async () => {
      const {sidepanel_connections:[local],ki_contexts:state} =
        await chrome.storage.local.get(["sidepanel_connections","ki_contexts"]);
      const modelId = "example/text";
      const reader = {...local,id:"reader",label:"Reader",host:new URL("/reader/v1",local.host).href};
      await chrome.storage.local.set({
        sidepanel_connections:[local,reader],
        sidepanel_last_model_v2:{connectionId:local.id,modelId},
        ki_contexts:{...state,profiles:{...state.profiles,default:{
          ...state.profiles.default,name:"Default",model:{connectionId:reader.id,modelId},
        }}},
      });
    });
    await page.locator(".wb-model-name").filter({hasText:"Preferred Text"}).waitFor();
    respond(charged(answer,0.002));
    await send(page, original);
    await page.getByText(answer,{exact:true}).waitFor();
    await idle(page);
    respond(charged(summary,0.001));
    await page.locator(".wb-editor").first().click();
    await page.keyboard.type("/compact");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.getByText(/Context compacted \(about/).first().waitFor();
    await idle(page);
    assert.equal(requests.length,2);
    await checkSpend(page,"$0.003");
    assert.equal(await page.getByText(/Compacting context…/).count(),0,"the progress notice ended");
    assert.equal(await page.getByText(/(?:Context|Earlier chat) compacted/).count(),1);
    const environment=requests[0].messages.filter(m=>m.role==="user" && m.content.includes("<browser_environment>"));
    assert.equal(environment.length,1);
    assert.match(environment[0].content,/Current tab: tabId=\d+/);
    assert.deepEqual(endpoints,["/reader/v1/chat/completions","/reader/v1/chat/completions"]);
    const history = JSON.stringify(requests.at(-1).messages);
    assert.ok(history.includes(original));
    assert.ok(history.includes(answer));
    assert.match(history,/You are about to run out of context/);
  });
  await open(true, async (page, respond, requests, endpoints) => {
    await page.getByRole("button",{name:"Chat history",exact:true}).click();
    await page.locator(".wb-history-open").first().click();
    await page.locator(".wb-history-page").waitFor({state:"detached"});
    await page.locator(".wb-msg-user").filter({hasText:original}).first().waitFor();
    await page.locator(".wb-model-name").filter({hasText:"Preferred Text"}).waitFor();
    await idle(page);
    assert.equal(requests.length,2,"replay should not send another request");
    await checkSpend(page,"$0.003");
    assert.equal(await page.getByText(/(?:Context|Earlier chat) compacted/).count(),1);
    respond(charged("Jane Austen.",0.004));
    await send(page,followup);
    await page.getByText("Jane Austen.",{exact:true}).first().waitFor();
    await idle(page);
    assert.equal(requests.length,3);
    await checkSpend(page,"$0.007");
    assert.equal(endpoints.at(-1),"/reader/v1/chat/completions");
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
