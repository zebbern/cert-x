// Close Chrome while the provider is still writing. There is no disconnect
// callback for the worker to rely on before the profile shuts down.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");
const partial = "The first title is Persuasion.";
const rest = "The second is Emma.";
const cutOff = "The other titles include";
const warning = "The response hit the output length limit and was cut off";
const text = (page, value) => page.getByText(value,{exact:true});
const resume = page => page.getByRole("button",{name:"Continue",exact:true});
const event = (delta, finish_reason=null) =>
  "data: " + JSON.stringify({choices:[{index:0,delta,finish_reason}]}) + "\n\n";
async function send(page, question) {
  await page.locator(".wb-editor").first().fill(question);
  await page.locator(".wb-send:enabled").click();
}
async function reopen(page) {
  await page.getByRole("button",{name:"Chat history",exact:true}).click();
  await page.locator(".wb-history-open").first().click();
  await page.locator(".wb-msg-user").first().waitFor();
}

withProfile(async open=>{
  await open(false,async(page,respond)=>{
    respond(()=>res=>{
      res.writeHead(200,{"content-type":"text/event-stream"});
      res.write(event({content:"The first title "}));
      res.write(event({content:"is Persuasion."}));
      res.write(event({tool_calls:[{index:0,id:"never-finished",type:"function",
        function:{name:"list_tabs",arguments:"{"}}]}));
    });
    await send(page,"Give me two titles.");
    await text(page,partial).waitFor();
    // Close immediately after the first visible burst. Waiting for storage
    // before closing would miss the interval where the original loss occurred.
    assert.equal(await page.locator(".wb-stop-button").count(),1);
  });
  await open(true,async(page,respond,requests)=>{
    const saved = await page.evaluate(async expected=>{
      const {chatRecords,transcripts}=await import("/background/chat/store.mjs");
      let copies=0;
      for (const {chatId} of await chatRecords.list()) {
        const rows=await transcripts.read(chatId);
        copies+=rows.filter(row=>row.event?.part?.text===expected).length;
      }
      return copies;
    },partial);
    assert.equal(saved,1,"the reopened journal must contain the visible text exactly once");
    await reopen(page);
    await page.locator(".wb-notice").first().waitFor();
    assert.equal(await text(page,partial).count(),1,"recover visible text after closing mid-stream");
    assert.equal(requests.length,1);
    respond(rest);
    await resume(page).click();
    await text(page,rest).waitFor();
    assert.equal(requests.length,2);
    const messages = requests.at(-1).messages;
    assert.equal(messages.filter(m=>m.role==="assistant" && m.content===partial).length,1);
    assert.doesNotMatch(JSON.stringify(messages),/never-finished/);
  });
  await open(true,async(page,respond,requests)=>{
    await reopen(page);
    await text(page,rest).waitFor();
    assert.equal(await text(page,partial).count(),1);
    assert.equal(await resume(page).count(),0);
    assert.equal(requests.length,2,"reopening never resends a prompt");
    respond(()=>res=>{
      res.writeHead(200,{"content-type":"text/event-stream"});
      res.end(event({content:cutOff},"length")+"data: [DONE]\n\n");
    });
    await send(page,"Give me a few more titles.");
    await text(page,cutOff).waitFor();
    await page.locator(".wb-notice-text").filter({hasText:warning}).waitFor();
  });
  await open(true,async(page,respond,requests)=>{
    await reopen(page);
    await text(page,cutOff).waitFor();
    assert.equal(await page.locator(".wb-notice-text").filter({hasText:warning}).count(),1,"replay must retain cutoff warnings");
    await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{value:{
      writeText:async value=>{window.copied=value;},
      write:async ([item])=>{window.exported=await (await item.getType("text/plain")).text();},
    }}));
    const last = page.locator(".wb-assistant").last();
    await last.hover();
    await last.getByRole("button",{name:"Copy message"}).click();
    await page.waitForFunction(()=>!!window.copied);
    assert.equal(await page.evaluate(()=>window.copied),"> "+warning+"\n\n"+cutOff);
    await last.getByRole("button",{name:"Select turns to export"}).click();
    await page.locator(".wb-turn-bar-action").first().click();
    await page.waitForFunction(()=>!!window.exported);
    assert.ok((await page.evaluate(()=>window.exported)).includes("> "+warning+"\n\n"+cutOff));
    await page.keyboard.press("Escape");
    respond("Northanger Abbey.");
    await resume(page).click();
    await text(page,"Northanger Abbey.").waitFor();
    assert.equal(requests.length,4);
    assert.equal(await resume(page).count(),0);
    assert.equal(await page.locator(".wb-notice-text").filter({hasText:warning}).count(),1);
    await last.hover();
    await last.getByRole("button",{name:"Copy message"}).click();
    await page.waitForFunction(()=>window.copied==="Northanger Abbey.");
  });
  console.log("Restarts preserved a partial reply and an output cutoff in chat, copy and export.");
}).catch(error=>{console.error(error);process.exitCode=1;});
