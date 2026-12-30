// Use the packaged picker and worker, including model discovery on each turn.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

const mimo = {id:"xiaomi/mimo-v2.6-pro",name:"Xiaomi: MiMo-V2.6-Pro",context_length:1048576,reasoning:{mandatory:false}};
const deepseek = {id:"deepseek/deepseek-v4.1-flash-1214",name:"DeepSeek: DeepSeek V4.1 Flash 1214",
  reasoning:{mandatory:false,default_enabled:true,supported_efforts:["max","high","low","none"],default_effort:"high"}};
const kimi = {id:"moonshotai/kimi-k3.2-flash",name:"MoonshotAI: Kimi K3.2 Flash",
  reasoning:{mandatory:true,default_enabled:true,supported_efforts:["max","xhigh","high","medium","low"],default_effort:"max"}};
const plain = {id:"example/plain",name:"Plain"};
const full = {id:"example/long",name:"Test: Reasoning model",reasoning:{mandatory:false,supported_efforts:null}};
const models = [kimi,deepseek,plain,full,...Array.from({length:60},(_,i)=>({id:"example/" + i})),mimo];
const connection = {id:"test",presetId:"openrouter",apiKey:"fixture",label:"OpenRouter",
  modelIds:[mimo.id,deepseek.id,kimi.id,plain.id,full.id]};

withProfile(async open => {
  await open(false, async (page,respond,requests) => {
    const model = page.locator(".wb-composer-model .wb-mode-toggle");
    const effort = page.locator(".ki-effort-toggle");
    const options = page.locator(".ki-effort-menu");
    const card = page.locator(".ki-mm-card");
    const row = name => page.locator(".ki-mm-list").getByRole("menuitemradio",{name});
    const waitForEffort = label => effort.filter({hasText:label}).waitFor();
    const pickOnCard = async name => {
      await card.getByRole("radio",{name,exact:true}).click();
      // Controlled inputs reflect the confirmed Chrome storage change.
      await card.getByRole("radio",{name,exact:true,checked:true}).waitFor();
    };
    const send = async (modelId,reasoning) => {
      const index = requests.length;
      const reply = "Library receipt " + (index + 1);
      respond(reply);
      const editor = page.locator(".wb-editor").first();
      await editor.fill("Give me a book title " + (index + 1));
      await page.locator(".wb-send:enabled").click();
      await page.getByText(reply,{exact:true}).waitFor();
      await page.locator(".wb-stop-button").waitFor({state:"hidden"});
      assert.equal(requests.length,index + 1);
      const body = requests[index];
      assert.equal(body.model,modelId);
      assert.deepEqual(body.reasoning,reasoning);
      assert.ok(!("thinking" in body) && !("reasoning_effort" in body));
    };

    await page.setViewportSize({width:790,height:760});
    await model.filter({hasText:"MiMo-V2.6-Pro"}).waitFor();
    await model.click();
    await card.getByText("1M tokens",{exact:true}).waitFor();
    assert.equal(await card.getByRole("radio").count(),3);
    await pickOnCard("On");
    await page.keyboard.press("Escape");
    await waitForEffort("On");
    await page.reload();
    await waitForEffort("On");
    await send(mimo.id,{enabled:true});
    await effort.click();
    await options.getByRole("menuitemradio",{name:"Off"}).click();
    await send(mimo.id,{enabled:false});
    await effort.click();
    await options.getByRole("menuitemradio",{name:/Auto/}).click();
    await send(mimo.id,undefined);

    // In the stacked layout the pointer crosses other model rows on its
    // way to the preview. It must still land on the intended model's Max.
    await page.setViewportSize({width:410,height:770});
    await model.click();
    await row(/Kimi K3/).hover();
    await card.getByText("Kimi K3.2 Flash",{exact:true}).waitFor();
    await card.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    const target = await card.getByRole("radio",{name:"Max",exact:true}).boundingBox();
    await page.mouse.move(target.x + target.width/2,target.y + target.height/2,{steps:14});
    assert.equal(await card.locator(".ki-card-name").innerText(),"Kimi K3.2 Flash");
    assert.equal(await card.locator("input:hover").getAttribute("value"),"max");
    await row(/DeepSeek V4/).hover();
    await card.getByText("DeepSeek V4.1 Flash 1214",{exact:true}).waitFor();
    await pickOnCard("Low");
    await row(/DeepSeek V4/).click();
    await page.getByRole("button",{name:"Switch and start new task"}).click();
    await waitForEffort("Low");
    await send(deepseek.id,{effort:"low"});
    await page.setViewportSize({width:320,height:640});
    await effort.press("Enter");
    await options.getByRole("menuitemradio",{name:"Low"}).and(page.locator(":focus")).waitFor();
    assert.deepEqual(await options.locator(".ki-mm-name").allTextContents(),["Auto","Off","Low","High","Max"]);
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await waitForEffort("Max");
    await send(deepseek.id,{effort:"max"});

    await model.click();
    await row(/Kimi K3/).click();
    await page.getByRole("button",{name:"Switch and start new task"}).click();
    await model.filter({hasText:"Kimi K3"}).waitFor();
    await waitForEffort("Auto");
    await effort.click();
    assert.deepEqual(await options.locator(".ki-mm-name").allTextContents(),["Auto","Low","Medium","High","Extra high","Max"]);
    await options.getByRole("menuitemradio",{name:"Extra high"}).click();
    await send(kimi.id,{effort:"xhigh"});
    await model.click();
    await row(/Plain/).click();
    await page.getByRole("button",{name:"Switch and start new task"}).click();
    await model.filter({hasText:"Plain"}).waitFor();
    assert.equal(await effort.count(),0);
    await send(plain.id,undefined);

    await model.click();
    await row(/Reasoning model/).click();
    await page.getByRole("button",{name:"Switch and start new task"}).click();
    await model.filter({hasText:"Reasoning model"}).waitFor();
    await page.evaluate(()=>chrome.storage.local.set({sidepanel_zoom:1.5}));
    await page.waitForFunction(() =>
      getComputedStyle(document.querySelector(".wb-stage")).getPropertyValue("--wb-zoom").trim() === "1.5");
    // A fractional menu origin used to alternate between two corrections
    // until React unmounted the entire panel.
    for (const width of [412,320]) {
      await page.setViewportSize({width,height:780});
      await model.click();
      await card.waitFor();
      assert.equal(await card.getByRole("radio").count(),8);
      assert.deepEqual(await card.locator(".ki-effort-levels span").evaluateAll(labels=>
        labels.filter(el=>el.scrollWidth > el.clientWidth + 1).map(el=>el.textContent)),[]);
      const bounds=await card.boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width);
      await page.keyboard.press("Escape");
      await effort.click();
      await options.getByRole("menuitemradio",{name:"Minimal"}).waitFor();
      await page.keyboard.press("Escape");
    }
  });
  console.log("Model reasoning in Chrome passed for switch, named levels, provider default and unsupported models.");
}, {models,connection}).catch(error=>{console.error(error);process.exitCode=1;});
