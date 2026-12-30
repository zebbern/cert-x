// A failure in an older turn must never edit or resend a newer one.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

const hours = "What are the library hours?";
const answer = "Open until five.";
const draft = "Save my unsent note.";
const edit = page => page.getByRole("button", {name:"Edit this turn", exact:true});
const retry = page => page.getByRole("button", {name:"Retry", exact:true});
const editor = page => page.locator(".wb-editor").first();
async function send(page, text) {
  await editor(page).fill(text);
  await page.locator(".wb-send:enabled").click();
}
function reject(message) {
  return () => res => {
    res.writeHead(400, {"content-type":"application/json"});
    res.end(JSON.stringify({error:{type:"invalid_request_error", message}}));
  };
}

withProfile(async open => {
  await open(false, async (page, respond, requests) => {
    const png = await page.evaluate(() => document.createElement("canvas").toDataURL().split(",")[1]);
    await page.locator(".wb-file-input").setInputFiles({name:"cover.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    respond(reject("Unsupported image format"));
    await send(page, "Describe the cover.");
    await edit(page).waitFor();
    await editor(page).fill(draft);
    await edit(page).click();
    await page.getByText("Send or clear your draft before editing this turn.",{exact:true}).waitFor();
    assert.equal(await editor(page).innerText(),draft);
    assert.equal(await edit(page).count(),1);
    respond(answer);
    await send(page, hours);
    await page.getByText(answer,{exact:true}).waitFor();
    await editor(page).fill(draft);
    assert.equal(await edit(page).count(),0,"a historical Edit must never target the current turn");
    assert.equal(await editor(page).innerText(),draft);
    assert.equal(requests.length,2);
  });
  await open(true, async (page, respond, requests) => {
    await page.getByRole("button",{name:"Chat history",exact:true}).click();
    await page.locator(".wb-history-open").first().click();
    await page.getByText(answer,{exact:true}).waitFor();
    assert.equal(await edit(page).count(),0);
    respond(reject("Invalid request"));
    await send(page, "Which days are closed?");
    await retry(page).waitFor();
    assert.equal(await page.locator(".wb-notice-error").filter({hasText:"Retry"}).count(),1);
    respond("Open Monday to Saturday.");
    await send(page, "List the opening days.");
    await page.getByText("Open Monday to Saturday.",{exact:true}).waitFor();
    assert.equal(await retry(page).count(),0,"Retry belongs only to the failed request");
    assert.equal(requests.length,4);
    const png = await page.evaluate(() => document.createElement("canvas").toDataURL().split(",")[1]);
    await page.locator(".wb-file-input").setInputFiles({name:"notes.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    respond(reject("Unsupported image format"));
    await send(page,"Read the margin.");
    await edit(page).waitFor();
    // Input can reach the editor while the panel and worker exchange messages.
    await edit(page).evaluate((button,note)=>{
      button.click();
      const field = document.querySelector(".wb-editor");
      field.focus();
      field.textContent=note;
      field.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertText",data:note}));
    },draft);
    await page.locator(".wb-att-tray img").or(page.getByText("Send or clear your draft before editing this turn.",{exact:true})).first().waitFor();
    assert.equal(await editor(page).innerText(),draft,"typing during Edit must survive the worker message");
    assert.equal(await edit(page).count(),1,"an occupied editor leaves the failed request in history");
    assert.equal(await page.getByText(answer,{exact:true}).count(),1);
  });
  console.log("Edit and Retry expired after a new turn, including on history replay.");
}).catch(error=>{console.error(error);process.exitCode=1;});
