// Real replay, panel and storage, with local replies and a throwaway profile.
const assert = require("node:assert/strict");
const fixture = require("./chat-ui-fixture.cjs");

fixture.withProfile(async open => {
  await open(false, async (page, reply) => {
    page.setDefaultTimeout(15000);
    const button = name => page.getByRole("button", {name, exact:true});
    const search = page.getByLabel("Search chats", {exact:true});
    const editor = page.locator(".wb-editor").first();
    const history = page.locator(".wb-history-page");
    async function send(question, response) {
      reply(response);
      await editor.fill(question);
      await page.locator(".wb-send:enabled").click();
      await page.locator(".wb-assistant-body").filter({hasText:response}).waitFor();
      await page.locator(".ki-profile-control > button:enabled").waitFor();
    }
    async function next() {
      await button("New task").click();
      const welcome = page.locator(".wb-welcome-prompt").first(), confirm = button("Start new task");
      await welcome.or(confirm).first().waitFor();
      if (await confirm.isVisible()) await confirm.click();
      await welcome.waitFor();
    }
    async function jump(message) {
      await button("Chat history").click();
      await search.fill("no matching word");
      await history.getByText("No matching chats").waitFor();
      await search.fill("CLOUDBERRY");
      await history.getByText("2 chats · 3 messages").waitFor();
      await history.locator(".ki-history-results button").filter({hasText:message}).click();
      await history.waitFor({state:"hidden"});
      await page.locator(".wb-stream [data-wb-item]:focus").filter({hasText:message}).waitFor();
    }
    await send("Morning meeting","Cloudberry pie on Monday");
    await send("Afternoon meeting","Cloudberry tea on Tuesday");
    await next();
    await send("Evening meeting","Cloudberry jam on Wednesday");
    // Hold actual worker deliveries, so a fast machine still exercises the
    // title-only, partial-message and complete render states independently.
    await button("Chat history").click();
    await page.evaluate(()=>{
      const connect=chrome.runtime.connect.bind(chrome.runtime);
      chrome.runtime.connect=(...args)=>{
        const port=connect(...args);
        if (port.name!=="ki-history-search") return port;
        chrome.runtime.connect=connect;
        const batches=window.historyBatches=[];
        return {
          postMessage:row=>port.postMessage(row), disconnect:()=>port.disconnect(), onDisconnect:port.onDisconnect,
          onMessage:{addListener:fn=>port.onMessage.addListener(row=>batches.push(()=>fn(row)))},
        };
      };
    });
    await search.fill("meeting");
    const newest = history.locator(".wb-history-open").filter({hasText:/evening/i});
    await newest.focus();
    await page.waitForFunction(()=>window.historyBatches?.length===3);
    await page.evaluate(()=>window.historyBatches.shift()());
    const partial=history.locator(".ki-history-results button").filter({hasText:/evening/i});
    await partial.waitFor();
    assert.ok(await newest.evaluate(node=>node===document.activeElement),"Title keeps focus when its hits arrive");
    assert.equal(await history.locator(".ki-history-results button").count(),1);
    assert.ok(await history.getByText("Searching…").isVisible());
    await partial.focus();
    await page.evaluate(()=>window.historyBatches.splice(0).forEach(deliver=>deliver()));
    await history.getByText("2 chats · 3 messages").waitFor();
    assert.ok(await partial.evaluate(node=>node===document.activeElement),"New matches keep the active hit focused");
    await partial.press("Enter");
    await page.locator(".wb-stream [data-wb-item]:focus").filter({hasText:"Evening meeting"}).waitFor();
    await jump("Cloudberry jam on Wednesday"); // already active
    await jump("Cloudberry pie on Monday"); // earlier chat, not its latest answer
    await next();
    await send("Lunch","Bring the picnic basket");
    await button("Chat history").click();
    const rows = history.locator(".wb-history-row");
    const remove = term => rows.filter({hasText:term}).locator(".wb-history-action.is-danger").press("Enter");
    await remove(/morning/i);
    await remove(/evening/i);
    await history.locator(".ki-history-trash summary").filter({hasText:"2"}).waitFor();
    await history.locator(".ki-history-trash summary").click();
    await history.locator(".ki-history-banner").filter({hasText:/morning/i}).getByRole("button",{name:"Restore",exact:true}).click();
    await rows.filter({hasText:/morning/i}).waitFor();
    assert.equal(await rows.count(),2);
    await remove(/morning/i);
    await button("Restore all").click();
    await rows.filter({hasText:/evening/i}).waitFor();
    assert.equal(await rows.count(),3);
    await history.locator(".ki-history-trash").waitFor({state:"detached"});
    await search.fill("cloudberry");
    await history.getByText("2 chats · 3 messages").waitFor();
    await history.locator(".wb-settings-back").click();
    const restored = await page.evaluate(()=>chrome.runtime.sendMessage({
      type:"KI_CHAT_BACKUP", op:"restore", data:{format:"cert-x.chats",version:1,chats:[{
        id:"old-minutes",title:"Archived meeting",date:Date.now(),kept:true,
        messages:[{role:"user",text:"Book club venue?"},{role:"assistant",text:"Juniper Room"}],
      }]},
    }));
    assert.equal(restored.restored,1);
    await button("Chat history").click();
    await search.fill("juniper");
    await history.getByText("1 chat · 1 message").waitFor();
    await history.locator(".ki-history-results button").click();
    await history.locator(".ki-archive-reader [data-wb-item=archive-1]:focus").filter({hasText:"Juniper Room"}).waitFor();
    assert.equal(fixture.answers,4);
  });
  console.log("Search across chats, exact message focus, delayed recovery and individual/bulk restore passed.");
}).catch(error=>{ console.error(error); process.exitCode=1; });
