// Exercise a stream that closed after real output but before a finish reason.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");
const question = "Give me two books to read.";
const partial = "First, try Emma.";
const remainder = "Second, read Persuasion.";
const resume = page => page.getByRole("button",{name:"Continue",exact:true});
async function send(page, text) {
  await page.locator(".wb-editor").first().fill(text);
  await page.locator(".wb-send:enabled").click();
}

withProfile(async open=>{
  await open(false,async(page,respond,requests)=>{
    respond((body,n)=> n>1 ? {role:"assistant",content:"Unexpected automatic replay."} : res=>{
      res.writeHead(200,{"content-type":"text/event-stream"});
      res.end('data: '+JSON.stringify({choices:[{index:0,delta:{content:partial},finish_reason:null}],usage:{prompt_tokens:100,completion_tokens:4,cost:0.002}})+'\n\n');
    });
    await send(page,question);
    await page.locator(".wb-stop-button").waitFor({state:"hidden"});
    await page.locator(".wb-assistant-body").first().waitFor();
    await page.locator(".ki-profile-control > button:enabled").waitFor();
    assert.equal(requests.length,1,"visible partial text must never trigger a full automatic replay");
    await page.getByText(partial,{exact:true}).waitFor();
    await resume(page).waitFor();
    const meter=page.locator(".wb-context-indicator");
    await meter.focus();
    assert.match(await meter.getByRole("tooltip").innerText(),/Conversation · \$0\.002\b/);
  });
  await open(true,async(page,respond,requests)=>{
    await page.getByRole("button",{name:"Chat history",exact:true}).click();
    await page.locator(".wb-history-open").first().click();
    await page.getByText(partial,{exact:true}).waitFor();
    assert.equal(requests.length,1);
    respond(remainder);
    await page.locator(".wb-editor").first().fill("Keep my unsent notes.");
    await resume(page).click();
    await page.getByText(remainder,{exact:true}).waitFor();
    assert.equal(requests.length,2);
    const turns = requests[1].messages.filter(m=>m.role==="assistant" || m.role==="user");
    assert.equal(turns.filter(m=>m.role==="user" && m.content===question).length,1);
    assert.equal(turns.filter(m=>m.role==="assistant" && m.content===partial).length,1);
    assert.ok(turns.some(m=>m.role==="user" && /continue.*interrupted/i.test(m.content)));
    assert.doesNotMatch(JSON.stringify(turns),/Keep my unsent notes/);
    assert.equal(await page.locator(".wb-editor").first().innerText(),"Keep my unsent notes.");
    assert.equal(await resume(page).count(),0);
    assert.equal(await page.locator(".wb-notice-error").count(),0,"a continued turn shouldn't leave an actionable error");
    assert.equal(await page.locator(".wb-msg-user").last().innerText(),"Continue");
    const meter=page.locator(".wb-context-indicator");
    await meter.focus();
    assert.match(await meter.getByRole("tooltip").innerText(),/Conversation · \$0\.002 \(1\/2\)/);
    assert.equal(await page.getByText(partial,{exact:true}).count(),1);
  });
  console.log("Partial text, restart, explicit continuation and an untouched unsent draft passed.");
}).catch(error=>{console.error(error);process.exitCode=1;});
