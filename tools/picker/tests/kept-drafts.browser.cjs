// Only the requested draft survives a full restart. Real storage, local replies.
const assert = require("node:assert/strict");
const fixture = require("./chat-ui-fixture.cjs");
const draft = "Read the club minutes\nThen ask about Sunday";
const editor = page => page.locator(".wb-editor").first();
const button = (page,name) => page.getByRole("button",{name,exact:true});
async function saved(page) {
  return page.evaluate(async () => {
    const keys = (await chrome.storage.local.getKeys()).filter(k=>k.startsWith("ki_kept_draft:"));
    return Object.values(await chrome.storage.local.get(keys));
  });
}
async function keep(page) {
  await page.locator(".ki-plus").click();
  await page.getByText("Keep draft",{exact:true}).click();
  await page.getByText("Draft kept on this device",{exact:true}).waitFor();
}
fixture.withProfile(async open => {
  await open(false,async (page, reply)=>{
    reply("Meeting confirmed");
    await editor(page).fill("Book club");
    await editor(page).press("Enter");
    await page.getByText("Meeting confirmed",{exact:true}).waitFor();
    await page.locator(".ki-profile-control > button:enabled").waitFor();
    await editor(page).fill(draft);
    await page.locator(".wb-file-input").setInputFiles([{name:"minutes.txt",mimeType:"text/plain",buffer:Buffer.from("Not part of the kept text")}]);
    await page.locator(".wb-file-card:not(.is-parsing)").waitFor();
    assert.deepEqual(await saved(page),[]);
    await keep(page);
    const [copy]=await saved(page);
    assert.equal(copy.text,draft);
    assert.deepEqual(copy.names,["minutes.txt"]);
    assert.deepEqual(Object.keys(copy).sort(),["names","revision","text"]);
    await page.evaluate(() => {
      chrome.storage.session.onChanged.addListener(changes => {
        if (Object.values(changes).some(item=>item.newValue?.draft==="This newer local edit takes priority")) window.draftPersisted=true;
      });
    });
    await editor(page).fill("This newer local edit takes priority");
    await page.getByText("Earlier draft kept").waitFor();
    await page.waitForFunction(()=>window.draftPersisted);
    await page.addInitScript(()=>{
      const read=chrome.storage.session.get.bind(chrome.storage.session);
      chrome.storage.session.get=async(key,...args)=>{
        const data=await read(key,...args);
        if(typeof key==="string" && key.startsWith("vs:") && data[key]?.draft){
          chrome.storage.session.get=read;
          await new Promise(release=>{window.releaseSavedView=release;});
        }
        return data;
      };
    });
    await page.reload();
    await page.waitForFunction(()=>Boolean(window.releaseSavedView));
    // Hold a valid saved draft past the former 400 ms startup fallback.
    await page.waitForTimeout(600);
    assert.ok(!await editor(page).isVisible() || !await editor(page).isEditable(),
      "startup must not expose an editable empty draft while its saved value is pending");
    await page.evaluate(()=>window.releaseSavedView());
    await page.getByText("Earlier draft kept").waitFor();
    assert.equal(await editor(page).innerText(),"This newer local edit takes priority");
    assert.equal(await page.locator(".wb-file-card").count(),1);
  });
  await open(true,async (page,reply)=>{
    assert.equal(await editor(page).innerText(),"");
    await button(page,"Chat history").click();
    const existing = page.locator(".wb-history-open").filter({hasText:"Book Club"});
    await existing.getByText("Draft",{exact:true}).waitFor();
    assert.equal(await page.locator(".ki-kept-item").count(),0);
    await existing.click();
    await page.getByText("Meeting confirmed",{exact:true}).waitFor();
    await page.locator(".ki-attachment-failures li").filter({hasText:"minutes.txt"}).waitFor();
    assert.equal(await editor(page).innerText(),draft);
    assert.equal(await page.locator(".wb-file-card").count(),0);
    assert.ok(await page.locator(".wb-send").isDisabled());
    await button(page,"Remove attachment minutes.txt").click();
    reply("Draft received");
    await editor(page).press("Enter");
    await page.getByText("Draft received",{exact:true}).waitFor();
    await page.locator(".ki-saved-draft").waitFor({state:"detached"});
    assert.deepEqual(await saved(page),[]);
    await button(page,"New task").click();
    const confirm=button(page,"Start new task");
    await page.locator(".wb-welcome-prompt").first().or(confirm).first().waitFor();
    if(await confirm.isVisible())await confirm.click();
    await page.locator(".wb-welcome-prompt").first().waitFor();
    await editor(page).fill("Draft with no sent conversation");
    await keep(page);
  });
  await open(true,async page=>{
    await button(page,"Chat history").click();
    await button(page,"Restore here").click();
    await page.getByText("Draft kept on this device",{exact:true}).waitFor();
    assert.equal(await editor(page).innerText(),"Draft with no sent conversation");
    await button(page,"Remove saved copy").click();
    await page.locator(".ki-saved-draft").waitFor({state:"detached"});
    assert.equal(await editor(page).innerText(),"Draft with no sent conversation");
    assert.deepEqual(await saved(page),[]);
  });
  assert.equal(fixture.answers,2);
  console.log("Opt-in text, filename-only recovery, two restarts, confirmed send and explicit removal passed.");
}).catch(error=>{console.error(error);process.exitCode=1;});
