// Pause the worker at a known model boundary, then observe the next request.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

withProfile(async open=>{
  await open(false,async(page,respond,requests)=>{
    // A saved preference from an older install must not bring back a retired tool.
    await page.evaluate(()=>chrome.storage.local.set({ki_fast_browse:{on:true,key:"fixture-only"}}));
    const release = Promise.withResolvers();
    const steer = "Only show the reading list.";
    respond(async(body,number)=>{
      if (number===1) await release.promise;
      if (number>2) return {role:"assistant",content:"Reading list ready."};
      return {role:"assistant",tool_calls:[{
        index:0,id:"list-"+number,type:"function",function:{name:"list_tabs",arguments:"{}"},
      }]};
    });
    const editor=page.locator(".wb-editor").first();
    await editor.fill("Check which tabs are open twice.");
    const start=page.context().waitForEvent("request",req=>req.url().endsWith("/chat/completions"));
    await editor.press("Enter");
    await start;
    const panel=page.locator(".ki-steps");
    try {
      const offered = requests[0].tools.map(tool=>tool.function.name);
      assert.ok(offered.includes("list_tabs"));
      assert.ok(offered.includes("click") && offered.includes("fill"));
      assert.ok(!offered.includes("browse"),"the removed Fast browse tool was advertised");
      assert.doesNotMatch(JSON.stringify(requests[0].messages),/\[Fast browse\]/i);
      await page.locator(".wb-livebar > .ki-live-row").click();
      await panel.getByRole("button",{name:"Pause",exact:true}).click();
      await panel.getByRole("button",{name:"Resume",exact:true}).waitFor();
    } finally {
      release.resolve();
    }
    await page.locator(".wb-livebar-label").filter({hasText:/^Paused$/}).waitFor();
    assert.equal(requests.length,1);
    await panel.locator(".ki-steer-input").fill(steer);
    await panel.locator(".ki-steer-send").click();
    await panel.locator(".ki-steer-note").waitFor();
    assert.equal(requests.length,1,"steering while paused must not resume the turn");
    await panel.getByRole("button",{name:"Resume",exact:true}).click();
    await page.getByText("Reading list ready.",{exact:true}).waitFor();
    await page.locator(".wb-livebar.is-summary .ki-live-row").click();
    await page.locator(".ki-step").nth(1).click();
    await page.locator(".ki-step-detail").first().waitFor();
    assert.equal(requests.length,3);
    assert.ok(!JSON.stringify(requests[0].messages).includes(steer));
    for (const request of requests.slice(1)) {
      const messages=request.messages.filter(message=>message.role==="user" && message.content.includes(steer));
      assert.equal(messages.length,1,"the steering message should occur exactly once");
    }
    assert.deepEqual(requests[2].messages.filter(m=>m.role==="tool").map(m=>m.tool_call_id),["list-1","list-2"]);
  });
  console.log("Pause, steering while held, resume, tool receipts and expandable summary passed.");
}).catch(error=>{console.error(error);process.exitCode=1;});
