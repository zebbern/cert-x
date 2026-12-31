// Exercise ordinary saved prompts, text-only scheduled writing, full-tab chat
// and the browser speech control. No real device, connection or audio.
const assert = require("node:assert/strict");
const path = require("node:path");
const fixture = require("./chat-ui-fixture.cjs");
const button = (target,name)=>target.getByRole("button",{name,exact:true});
const prompt = "Draft a book club flyer.";
const draft = "My unsent note";
const reply = "Sunday afternoon at the library.";
fixture.withProfile(async open=>{
  await open(false,async(page,answer,requests)=>{
    page.setDefaultTimeout(12000);
    const editor=page.locator(".wb-editor").first(), dialog=page.locator("dialog.ki-chat-dialog");
    const shot=async name=>{
      if(process.env.CARD_SHOTS) await page.screenshot({path:path.join(process.env.CARD_SHOTS,name+".png")});
    };
    const menu=async label=>{
      await page.locator(".ki-plus").click();
      await page.getByText(label,{exact:true}).click();
    };
    try {
      answer(reply);
      await page.locator(".ki-effort-toggle").click();
      await page.locator(".ki-effort-menu").getByRole("menuitemradio",{name:"Medium"}).click();
      await page.locator(".ki-effort-toggle").filter({hasText:"Medium"}).waitFor();
      await editor.fill(prompt);
      await page.locator(".wb-send:enabled").click();
      await page.getByText(reply,{exact:true}).waitFor();
      await page.locator(".ki-profile-control > button:enabled").waitFor();
      await editor.fill(draft);
      const registered=await page.evaluate(async()=> (await chrome.commands.getAll()).map(c=>c.name));
      for (const key of ["focus-chat","stop-reply"]) assert.ok(registered.includes(key));
      await editor.evaluate(e=>e.blur());
      await page.evaluate(async()=>{
        const win=await chrome.windows.getCurrent();
        await chrome.storage.session.set({["ki_focus:"+win.id]:Date.now()});
      });
      await page.waitForFunction(()=>document.activeElement.matches(".wb-editor"));
      assert.equal(await editor.innerText(),draft);
      await page.locator(".wb-msg-user").hover();
      await button(page,"Save as prompt").click();
      assert.equal(await dialog.getByLabel("Prompt text").inputValue(),prompt);
      await dialog.getByLabel("Name").fill("Club flyer");
      await dialog.getByLabel("Schedule").selectOption("weekly");
      await dialog.getByRole("combobox",{name:"Day",exact:true}).selectOption("3");
      await dialog.getByLabel("Local time").fill("11:30");
      await shot("schedule");
      await button(dialog,"Save schedule").click();
      await dialog.waitFor({state:"hidden"});
      await menu("Saved prompts");
      const row=dialog.locator("article").filter({hasText:"Club flyer"});
      await row.waitFor();
      const alarms=()=>page.evaluate(async()=> (await chrome.alarms.getAll()).filter(a=>a.name.startsWith("ki_prompt:")));
      const scheduled=await alarms();
      assert.equal(scheduled.length,1);
      assert.equal(new Date(scheduled[0].scheduledTime).getDay(),3);
      assert.equal(await editor.innerText(),draft);
      answer("An invitation written on schedule.");
      // Trigger Chrome's actual alarm rather than calling the listener directly.
      await page.evaluate(key=>chrome.alarms.create(key,{when:Date.now()+250}),scheduled[0].name);
      await row.getByText(/Latest result/).click();
      await row.getByText("An invitation written on schedule.",{exact:true}).waitFor();
      await shot("saved");
      assert.ok((await alarms())[0].scheduledTime>Date.now());
      assert.equal(requests.length,2);
      const task=requests[1];
      assert.equal(task.model,"example/text");
      assert.equal(requests[0].reasoning_effort,"medium");
      assert.equal(task.reasoning_effort,"medium");
      assert.ok(!("thinking" in task) && !("reasoning" in task));
      assert.equal(task.tools?.length||0,0);
      const material=JSON.stringify(task.messages);
      assert.ok(material.includes(prompt));
      for (const privateText of [reply,draft,"browser_environment"]) assert.ok(!material.includes(privateText));
      await button(row,"Insert").click();
      assert.equal(await editor.innerText(),draft+"\n"+prompt);
      const newTab=page.context().waitForEvent("page");
      await menu("Open chat in a tab");
      const wide=await newTab;
      wide.setDefaultTimeout(12000);
      await wide.getByText(reply,{exact:true}).waitFor();
      assert.equal(await wide.locator(".wb-editor").count(),0);
      await wide.locator("[data-wb-item]:focus").waitFor();
      assert.ok(!wide.url().includes("flyer"));
      assert.ok(!((await wide.locator("body").innerText()).includes(draft)));
      await button(wide,"Close").click();
      await page.bringToFront();
      assert.equal(await editor.innerText(),draft+"\n"+prompt);
      await menu("Saved prompts");
      await button(row,"Delete").click();
      await button(row,"Confirm delete").click();
      await row.waitFor({state:"hidden"});
      await button(dialog,"Close").click();
      assert.equal((await alarms()).length,0);
      await page.evaluate(()=>{
        window.SpeechRecognition=class {
          start(){
            const phrase=[{transcript:"Spoken paragraph"}];phrase.isFinal=true;
            this.onresult({resultIndex:0,results:[phrase]});
          }
          stop(){this.onend();}
          abort(){}
        };
      });
      await menu("Dictate");
      await button(dialog,"Start dictation").click();
      await button(dialog,"Stop dictation").click();
      await button(dialog,"Insert in draft").click();
      assert.equal(await editor.innerText(),draft+"\n"+prompt+"\nSpoken paragraph");
      assert.equal(requests.length,2);
      console.log("Saved text, scheduled model request, cancellation, full tab, focus and dictation passed.");
    } catch(e) {
      console.log((await page.locator("body").innerText()).slice(-690),requests.length);
      throw e;
    }
  });
}, {models:[{id:"example/text",name:"Text",reasoning_efforts:["low","medium","high"]}]}).catch(e=>{console.error(e.stack?.slice(0,690));process.exitCode=1});
