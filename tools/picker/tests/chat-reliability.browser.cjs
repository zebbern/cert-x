const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

let pending, loads = 0;
function catalog(req, res) {
  loads++;
  const reply = () => res.end(JSON.stringify({data:[{id:"books",name:loads>1 ? "Reader revised" : "Reader",context_length:64000}]}));
  if (!pending) return reply();
  const gate = pending;
  gate.started.resolve();
  res.on("close",()=>{if (!res.writableEnded) gate.cancelled.resolve();});
  return gate.release.promise.then(reply);
}
function holdCatalog() {
  return pending = {started:Promise.withResolvers(),
    release:Promise.withResolvers(),cancelled:Promise.withResolvers()};
}
function release(gate) { pending=undefined; gate.release.resolve(); }

withProfile(async open=>open(false,async (page,respond,requests)=>{
  const model = page.locator(".wb-composer-model .wb-mode-toggle");
  const editor = page.locator(".wb-editor").first();
  const stop = page.locator(".wb-stop-button");
  const send = async text => {
    await editor.fill(text);
    await page.locator(".wb-send:enabled").click();
  };
  const idle = () => stop.waitFor({state:"hidden",timeout:5000});
  await model.filter({hasText:"Reader"}).waitFor();
  const startup=loads;
  respond("Library opens today.");
  await send("Is the library open?");
  await page.getByText("Library opens today.",{exact:true}).waitFor();
  await idle();
  assert.equal(loads,startup,"a ready model must not re-fetch the catalog on every send");

  const warm = holdCatalog();
  try {
    await model.click();
    await page.locator(".ki-mm-search").waitFor();
    await page.waitForFunction(()=>!!document.querySelector(".ki-mm-list button"));
    await page.keyboard.press("Escape");
    respond("At nine.");
    await send("When?");
    await page.getByText("At nine.",{exact:true}).waitFor({timeout:5000});
    await idle();
    assert.equal(loads,startup+1,"the picker revalidates in the background");
  } finally { release(warm); }
  assert.equal(requests.length,2);
  await model.filter({hasText:"Reader revised"}).waitFor();

  // Remove only the fixture's saved metadata. The open panel can still
  // compose, but the worker must await a cold catalog for the next turn.
  await page.evaluate(()=>chrome.storage.local.remove("sidepanel_catalog_cache"));
  const cold = holdCatalog();
  try {
    await send("Cancel this one.");
    await stop.waitFor();
    // A cold miss must issue a lookup before the user cancels it.
    await Promise.race([cold.started.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error("missing cold lookup")),5000))]);
    await stop.click();
    await idle();
    assert.equal(requests.length,2);
    assert.ok(await Promise.race([cold.cancelled.promise.then(()=>true),
      new Promise(r=>setTimeout(()=>r(false),2000))]),"the abandoned provider fetch must close");
  } finally { release(cold); }
  respond("Recovered.");
  await send("New question.");
  await page.getByText("Recovered.",{exact:true}).waitFor();
  assert.equal(requests.length,3);
  await idle();
  await page.evaluate(()=>chrome.storage.local.remove("sidepanel_catalog_cache"));
  const compact = holdCatalog();
  try {
    await editor.click();
    await page.keyboard.type("/compact");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await stop.waitFor();
    await Promise.race([compact.started.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error("missing summary lookup")),5000))]);
    await stop.click();
    await idle();
    assert.equal(requests.length,3,"a cancelled summary must not reach the model");
    assert.ok(await Promise.race([compact.cancelled.promise.then(()=>true),new Promise(r=>setTimeout(()=>r(false),2000))]));
  } finally { release(compact); }
  const started=Promise.withResolvers(), closed=Promise.withResolvers();
  const mcp = require("node:http").createServer((req,res)=>{
    req.resume();
    res.once("close",()=>closed.resolve());
    started.resolve();
  });
  await new Promise(done=>mcp.listen(0,"127.0.0.1",done));
  try {
    await page.evaluate(url=>chrome.storage.local.set({
      ki_mcp_servers:[{id:"library",label:"Books",url}],
    }),"http://127.0.0.1:"+mcp.address().port+"/mcp");
    await send("Stop during tool setup.");
    await stop.waitFor();
    await Promise.race([started.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error("server was not queried")),5000))]);
    await stop.click();
    await idle();
    assert.ok(await Promise.race([closed.promise.then(()=>true),new Promise(r=>setTimeout(()=>r(false),2000))]),
      "an abandoned MCP initialization must release its HTTP request");
    assert.equal(requests.length,3);
  } finally {
    mcp.closeAllConnections();
    mcp.close();
  }
  console.log("Cached sends, revalidation, cancellation during discovery, compaction, MCP and recovery passed.");
}),{models:catalog}).catch(error=>{console.error(error);process.exitCode=1;});
