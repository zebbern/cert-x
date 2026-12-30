const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

withProfile(async open => open(false,async(page,respond,requests)=>{
  const editor = page.locator(".wb-editor").first();
  const stop = page.locator(".wb-stop-button");
  const resume = page.getByRole("button",{name:"Resume queue",exact:true});
  const queued = page.locator(".wb-queue-text");
  const wait = text => page.getByText(text,{exact:true}).first().waitFor();
  async function submit(text) {
    await editor.fill(text);
    await editor.press("Enter");
  }
  async function hold(text, reply) {
    const gate = Promise.withResolvers();
    const started = Promise.withResolvers();
    respond(async () => {
      started.resolve();
      await gate.promise;
      return reply;
    });
    await submit(text);
    await stop.waitFor();
    await started.promise;
    return gate.resolve;
  }
  const release = await hold("List three books.",{role:"assistant",content:"Cancelled."});
  try {
    await submit("Count the titles.");
    await queued.first().waitFor();
    await page.locator(".wb-file-input").setInputFiles({
      name:"books.txt",mimeType:"text/plain",buffer:Buffer.from("Reading group notes"),
    });
    await page.locator(".wb-att-tray").waitFor();
    await submit("Read the note.");
    await queued.nth(1).waitFor();
    respond(body=>({role:"assistant",content:JSON.stringify(body.messages.at(-1)).includes("Read the note.") ?
      "Notes read." : "No titles yet."}));
    await stop.click();
    await resume.or(page.getByText("No titles yet.",{exact:true})).first().waitFor();
    assert.equal(requests.length,1,"Stop must not send a dependent message");
    assert.deepEqual(await queued.allInnerTexts(),["Count the titles.","Read the note."]);
    await resume.click();
    await wait("Notes read.");
    assert.equal(requests.length,3);
    assert.match(JSON.stringify(requests[1].messages),/Count the titles/);
    assert.doesNotMatch(JSON.stringify(requests[1].messages),/Reading group notes/);
    assert.match(JSON.stringify(requests[2].messages),/Reading group notes/);
    assert.equal(await queued.count(),0);
  } finally {release();}

  const close = await hold("Start another list.",res=>{
    res.writeHead(200,{"content-type":"text/event-stream"});
    res.end('data: {"choices":[{"index":0,"delta":{"content":"First, Emma."},"finish_reason":null}]}\n\n');
  });
  await submit("Who wrote those?");
  await queued.first().waitFor();
  respond("Jane Austen.");
  close();
  await resume.waitFor();
  await page.getByRole("button",{name:"Continue",exact:true}).waitFor();
  assert.equal(requests.length,4);
  await page.locator(".wb-queue").getByRole("button",{name:"Delete",exact:true}).click();
  await queued.waitFor({state:"hidden"});
  assert.equal(await resume.count(),0);
  assert.equal(requests.length,4);
  respond(()=>res=>{
    res.writeHead(200,{"content-type":"text/event-stream"});
    res.write('data: {"choices":[{"index":0,"delta":{"content":"A partial reading list."},"finish_reason":null}]}\n\n');
  });
  await submit("List some short stories.");
  await wait("A partial reading list.");
  await submit("Rank the short stories.");
  await queued.first().waitFor();
  await stop.click();
  await resume.waitFor();
  assert.equal(await page.getByRole("button",{name:"Continue",exact:true}).count(),1,
    "Stop retains a way to continue already visible text");
  assert.equal(requests.length,5);
  respond("The list is now complete.");
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  await wait("The list is now complete.");
  await resume.waitFor();
  assert.equal(requests.length,6);
  assert.doesNotMatch(JSON.stringify(requests[5].messages),/Rank the short stories/);
  assert.match(JSON.stringify(requests[5].messages),/A partial reading list/);
  respond("Ranked.");
  await resume.click();
  await wait("Ranked.");
  assert.equal(requests.length,7);
  assert.match(JSON.stringify(requests[6].messages),/Rank the short stories/);
  console.log("Stop and interruptions held the queue. Explicit resume drained messages and files once in order.");
})).catch(error=>{console.error(error);process.exitCode=1;});
