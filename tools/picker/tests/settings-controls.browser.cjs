// Exercise the installed settings pages with a synthetic host and tabs.
const assert = require("node:assert/strict");
const {chromium} = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs");

async function check() {
  const context = await chromium.launchPersistentContext("", {
    executablePath: require("../../chromium-path.cjs"), headless:true, hasTouch:true,
    args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const page = await context.newPage();
    const base = "chrome-extension://"+new URL(worker.url()).host+"/providers/providers.html?embed=1";
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await worker.evaluate(()=>chrome.storage.local.set({sidepanel_language:"en"}));
    await page.addInitScript(()=>{
      const send=chrome.runtime.sendMessage.bind(chrome.runtime);
      window.jobReads=0;
      let disconnected=location.hash==="#reconnect";
      window.visibleTabs=[{tabId:12,title:"Club minutes",origin:"https://library.invalid",active:true}];
      chrome.runtime.sendMessage=async message=>{
        if(message.type==="KI_NATIVE" && message.op==="status") {
          if (disconnected) {
            disconnected=false;
            return {ok:false,error:"Native host not installed."};
          }
          return {ok:true,result:{platform:"win32",node:"v24",features:["command_jobs"],home:"Local profile"}};
        }
        if(message.type==="KI_WORKSPACE" && message.op==="jobs") {
          window.jobReads++;
          return {ok:true,result:{available:true,jobs:[]}};
        }
        if(message.type==="KI_CSP" && message.op==="tabs")return {ok:true,result:window.visibleTabs};
        return send(message);
      };
    });
    const navigate=async (section,width=350,theme="dark")=>{
      await page.setViewportSize({width,height:690});
      await page.goto(base+"&theme="+theme+"&section="+section);
      await page.locator("main:not([inert])").waitFor();
    };
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
      "The settings page must fit its panel");
    await navigate("tools",320);
    await page.locator("#permissions-groups .permission-group").first().waitFor();
    assert.equal(await page.locator("details").count(),0);
    const rules=page.getByRole("button",{name:"About tool rules"});
    const tip=page.getByRole("tooltip");
    await rules.hover();
    await tip.waitFor();
    assert.match(await tip.innerText(),/Always ask/);
    const bounds=await tip.boundingBox();
    assert.ok(bounds.x>=0 && bounds.y>=0 && bounds.x+bounds.width<=320 && bounds.y+bounds.height<=690);
    await page.keyboard.press("Escape");
    await tip.waitFor({state:"hidden"});
    await page.mouse.move(0,0);
    await rules.hover();
    await tip.waitFor();
    await page.getByLabel("Search tools").focus();
    await tip.waitFor({state:"hidden"});
    await page.mouse.move(0,0);
    await rules.focus();
    await tip.waitFor();
    await page.keyboard.press("Escape");
    await tip.waitFor({state:"hidden"});
    await page.getByRole("button",{name:"About CSP"}).tap();
    await tip.waitFor();
    assert.match(await tip.innerText(),/origin/);
    await page.locator("#permissions-search").tap();
    await tip.waitFor({state:"hidden"});
    await page.getByText("https://library.invalid",{exact:true}).waitFor();
    assert.equal(await page.getByLabel("CSP tab").isVisible(),false);
    const browser=page.locator(".permission-group").filter({has:page.getByLabel("Browser permission",{exact:true})});
    const expand=browser.getByRole("button",{name:/Browser.*tools/});
    await expand.click();
    await browser.getByLabel("List browser tabs permission",{exact:true}).waitFor();
    await fits();
    await expand.click();
    await page.getByLabel("Search tools").fill("list_browser_tabs");
    await page.getByLabel("List browser tabs permission",{exact:true}).waitFor();
    assert.equal(await page.locator(".permission-row").count(),1,
      "an exact name should not include another tool that mentions it");
    await page.getByLabel("Search tools").fill("tabs");
    assert.ok(await page.locator(".permission-row").count()>1,"partial searches still include related tools");
    await page.getByLabel("Search tools").fill("");
    assert.equal(await expand.getAttribute("aria-expanded"),"false");
    await page.evaluate(()=>window.visibleTabs.push({tabId:13,title:"Catalog",origin:"https://books.invalid"}));
    const picker=page.getByLabel("CSP tab",{exact:true});
    await picker.waitFor();
    assert.equal(await picker.inputValue(),"12");
    await picker.selectOption("13");
    assert.equal(await picker.inputValue(),"13");
    await fits();

    await navigate("mcp",340,"light");
    await page.getByRole("heading",{name:"Postman (US)"}).waitFor();
    const openImport=page.getByRole("button",{name:"Import configuration"});
    const input=page.locator("#mcp-import-json");
    assert.equal(await input.isVisible(),false);
    await openImport.click();
    await page.locator("#mcp-import-json:focus").waitFor();
    const destination=page.getByRole("group",{name:"Import into"});
    assert.equal(await destination.count(),1,"choose where imported MCP entries should go");
    const remote=destination.getByRole("radio",{name:"Remote",exact:true});
    const local=destination.getByRole("radio",{name:"Local",exact:true});
    const both=destination.getByRole("radio",{name:"Both",exact:true});
    assert.ok(await remote.isChecked());
    const source=JSON.stringify({mcpServers:{
      Library:{url:"https://books.invalid/mcp"},Notes:{command:"fixture-command",args:[]},
    }});
    await input.fill(source);
    await page.getByRole("button",{name:"Preview import"}).click();
    const selected=page.locator("#mcp-import-list .import-row:visible input:checked:enabled");
    await selected.waitFor();
    assert.equal(await selected.count(),1);
    assert.ok(await page.locator("#mcp-import-list").getByText(/Library/).isVisible());
    await local.check();
    assert.equal(await selected.count(),1);
    assert.ok(await page.locator("#mcp-import-list").getByText(/Notes/).isVisible());
    assert.equal(await page.locator("#mcp-import-list").getByText(/Library/).isVisible(),false);
    await both.check();
    assert.equal(await selected.count(),2);
    await remote.check();
    await page.keyboard.press("Escape");
    assert.ok(await openImport.evaluate(el=>el===document.activeElement));
    await openImport.click();
    assert.equal(await input.inputValue(),source);
    await page.locator("#mcp-import-save").click();
    await page.getByText("Added 1 · skipped 0 existing").waitFor();
    await page.locator("#mcp-list h3").filter({hasText:"Library"}).waitFor();
    assert.equal(await page.locator("#mcp-import-dialog").isVisible(),false);
    const saved=()=>worker.evaluate(()=>chrome.storage.local.get(["ki_mcp_servers","ki_native_settings"]));
    const firstSave=await saved();
    assert.deepEqual(firstSave.ki_mcp_servers.map(s=>s.label),["Library"]);
    assert.equal(firstSave.ki_native_settings?.servers?.length||0,0);
    await openImport.click();
    await local.check();
    await input.fill(source);
    await page.locator("#mcp-import-preview").click();
    assert.equal(await selected.count(),1);
    await page.locator("#mcp-import-save").click();
    await page.locator("#local-list").getByText("Notes",{exact:true}).waitFor();
    const secondSave=await saved();
    assert.deepEqual(secondSave.ki_mcp_servers,firstSave.ki_mcp_servers);
    assert.deepEqual(secondSave.ki_native_settings.servers.map(s=>s.label),["Notes"]);
    assert.ok(!secondSave.ki_native_settings.enabled,"import does not enable local access");
    await fits();

    await navigate("workspaces");
    await page.getByRole("button",{name:"New workspace"}).click();
    await page.getByText("Pinned files & pages",{exact:true}).click();
    const pinChoice=page.getByLabel("Page to pin",{exact:true});
    await page.getByText("Open a web page to pin it here.").waitFor();
    assert.equal(await pinChoice.isVisible(),false);
    const reference=async title=>{
      const tab=await context.newPage();
      await tab.route("**/*",route=>route.fulfill({contentType:"text/html",body:"<title>"+title+"</title>"}));
      await tab.goto("https://club.invalid/"+title);
      await page.bringToFront();
      return tab;
    };
    const first=await reference("Meeting");
    await page.locator(".context-page-label").filter({hasText:"Meeting"}).waitFor();
    assert.equal(await pinChoice.isVisible(),false);
    const second=await reference("Diary");
    await pinChoice.selectOption({label:"Diary"});
    await page.getByRole("button",{name:"Pin page"}).click();
    await page.locator(".context-pins").getByText("Diary",{exact:true}).waitFor();
    await second.close();
    await first.close();
    await page.getByText("Open a web page to pin it here.").waitFor();
    const customize=page.getByRole("switch",{name:"Customize tools",exact:true});
    assert.equal(await customize.count(),1,"a binary preference belongs on the workspace editor");
    assert.equal(await customize.getAttribute("aria-checked"),"false");
    await customize.click();
    const group=page.locator(".context-custom summary").filter({hasText:/^Browser$/});
    await group.click();
    const enabled=page.getByRole("switch",{name:"Enable browser",exact:true});
    await enabled.click();
    const before=await enabled.getAttribute("aria-checked");
    await customize.click();
    assert.equal(await enabled.isVisible(),false);
    await customize.click();
    assert.equal(await enabled.getAttribute("aria-checked"),before);
    await customize.click();
    const customizeRules=page.getByRole("switch",{name:"Customize permissions",exact:true});
    assert.equal(await customizeRules.getAttribute("aria-checked"),"false");
    await customizeRules.press("Space");
    await page.locator(".context-custom:not([hidden]) summary").first().waitFor();
    await customizeRules.press("Space");
    await fits();
    await page.getByLabel("Name",{exact:true}).fill("Book club");
    const mcp = page.getByRole("group",{name:"MCP connections"});
    assert.ok(await mcp.getByRole("radio",{name:"Profile default"}).isChecked());
    await mcp.getByRole("radio",{name:"All servers"}).check();
    await customize.click();
    await page.getByRole("button",{name:"Save",exact:true}).click();
    await page.getByRole("heading",{name:"Book club",exact:true}).waitFor();
    await page.reload();
    await page.getByRole("button",{name:"Edit",exact:true}).click();
    assert.equal(await customize.getAttribute("aria-checked"),"true");
    assert.equal(await customizeRules.getAttribute("aria-checked"),"false");
    assert.ok(await mcp.getByRole("radio",{name:"All servers"}).isChecked());
    await group.click();
    assert.equal(await enabled.getAttribute("aria-checked"),before);
    await page.getByRole("button",{name:"Cancel",exact:true}).click();
    await navigate("browser");
    const address=page.locator("#browser-url");
    const defaultButton=page.locator("#browser-default");
    await page.locator("#browser-connect:enabled").waitFor();
    const originalAddress=await address.inputValue();
    assert.equal(await defaultButton.isVisible(),false);
    await address.fill("ws://127.0.0.1:19999/ws");
    await defaultButton.click();
    assert.equal(await address.inputValue(),originalAddress);
    assert.equal(await defaultButton.isVisible(),false);
    assert.ok(await address.evaluate(el=>document.activeElement===el));
    await navigate("local");
    await page.locator("#native-status").filter({hasText:/^Connected$/}).waitFor();
    assert.ok(await page.locator("#native-setup").isHidden());
    assert.ok(await page.locator("#native-check").isHidden());
    assert.ok(await page.getByText("Connection",{exact:true}).isHidden());
    assert.ok(await page.locator("#native-access-status").isHidden());
    assert.equal(await page.locator("details").count(),0);
    assert.equal(await page.evaluate(()=>window.jobReads),0);
    await page.getByRole("button",{name:"Background jobs",exact:true}).click();
    await page.getByText("No background commands yet.").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#jobs-section").isVisible(),false);
    await page.getByRole("button",{name:"Setup",exact:true}).click();
    await page.locator("#native-copy").waitFor();
    await fits();
    await page.goto(base+"&section=local#reconnect");
    await page.locator("#native-status").filter({hasText:"Setup needed"}).waitFor();
    await page.locator("#native-error").filter({hasText:"Native host not installed."}).waitFor();
    await page.getByRole("button",{name:"Check",exact:true}).click();
    await page.locator("#native-status").filter({hasText:/^Connected$/}).waitFor();
    assert.ok(await page.locator("#native-check").isHidden());
    assert.ok(await page.locator("#native-error").isHidden());
    assert.ok(await page.locator("#native-setup").isHidden());
    for (const section of ["local","mcp","tools","browser","health"]) {
      for (const width of [300,720]) {
        await navigate(section,width,width===300?"dark":"light");
        assert.equal(await page.locator("details:visible").count(),0,section);
        await fits();
      }
    }
    assert.deepEqual(errors,[]);
    console.log("Settings help, single and multiple tabs, tool groups, import, setup, jobs and narrow layouts passed.");
  } finally { await context.close(); }
}
check().catch(error=>{console.error(error);process.exitCode=1;});
