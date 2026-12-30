// A newly listed model and its variants must work without a new client build.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

const connection = {id:"router", presetId:"openrouter", label:"OpenRouter", apiKey:"fixture"};
const titles = Array.from({length:50}, (_, i) => ({id:"local-press/title-" + i, name:"Title " + i}));
const variant = {
  id:"new-publisher/novel:free", name:"New Publisher: Novel (free)",
  reasoning:{mandatory:true, supported_efforts:["xhigh","minimal"], default_effort:"xhigh"},
};
const models = [...titles, {id:"new-publisher/novel", reasoning:{mandatory:false}}, variant];

withProfile(async open => {
  await open(false, async (page,respond,requests) => {
    const picker = page.locator(".wb-composer-model .wb-mode-toggle");
    const effort = page.locator(".ki-effort-toggle");
    const menu = page.locator(".ki-effort-menu");
    const send = async (answer, expected) => {
      const count = requests.length;
      respond(answer);
      await page.locator(".wb-editor").first().fill("Recommend a novel.");
      await page.locator(".wb-send:enabled").click();
      await page.getByText(answer,{exact:true}).waitFor();
      await page.locator(".wb-stop-button").waitFor({state:"hidden"});
      assert.equal(requests.length, count + 1);
      assert.equal(requests[count].model, variant.id);
      assert.deepEqual(requests[count].reasoning,expected);
      assert.ok(!("thinking" in requests[count]) && !("reasoning_effort" in requests[count]));
    };

    await picker.filter({hasText:"Title 0"}).click();
    await page.locator(".ki-mm-search").fill(variant.id);
    await page.locator(".ki-mm-list").getByRole("menuitemradio",{name:/Novel/}).click();
    await picker.filter({hasText:"Novel (free)"}).waitFor();
    await effort.click();
    assert.deepEqual(await menu.locator(".ki-mm-name").allTextContents(),["Auto","Minimal","Extra high"]);
    await menu.getByRole("menuitemradio",{name:"Minimal"}).click();
    await effort.filter({hasText:"Minimal"}).waitFor();
    await send("A new story.",{effort:"minimal"});

    // A refresh can withdraw a level without changing the model ID.
    variant.reasoning = {mandatory:false, supported_efforts:["high","none"]};
    // Opening the picker, not sending a chat turn, revalidates metadata.
    await picker.click();
    await effort.filter({hasText:"Auto"}).waitFor();
    await page.keyboard.press("Escape");
    await send("Another story.",undefined);
    await effort.click();
    assert.deepEqual(await menu.locator(".ki-mm-name").allTextContents(),["Auto","Off","High"]);
    await page.keyboard.press("Escape");

    const panel = page.url();
    await page.goto(new URL("/providers/providers.html?section=models&provider=router",panel).href);
    await page.locator("#edit-models").click();
    const ids = titles.map(row=>row.id);
    await page.locator("#models").fill(ids.join("\n"));
    await page.locator("#test").click();
    const filter = page.getByRole("searchbox",{name:"Filter models"});
    await filter.fill("absent");
    await page.getByText("No matching models.",{exact:true}).waitFor();
    await filter.fill("free publisher");
    await page.locator("#results").getByRole("button",{name:"Use "+variant.id,exact:true}).click();
    await page.locator("#save").click();
    await page.locator("#editor").waitFor({state:"hidden"});
    const pinned = await page.evaluate(async () =>
      (await chrome.storage.local.get("sidepanel_connections")).sidepanel_connections[0].modelIds);
    assert.deepEqual(pinned, [...ids,variant.id]);
    await page.goto(panel);
    await picker.filter({hasText:"Novel (free)"}).click();
    await page.locator(".ki-mm-search").fill("new-publisher");
    const choices = page.locator(".ki-mm-list").getByRole("menuitemradio");
    await choices.first().waitFor();
    assert.equal(await choices.count(),1);
    assert.equal(await choices.first().getAttribute("aria-checked"),"true");
    console.log("OpenRouter automatic discovery, live effort changes, pinned variants and settings search passed.");
  });
},{connection,models}).catch(error=>{console.error(error);process.exitCode=1;});
