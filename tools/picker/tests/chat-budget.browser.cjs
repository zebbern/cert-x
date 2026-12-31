const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

const models=[{id:"reader",name:"Library",context_length:65536,
  top_provider:{max_completion_tokens:4096},supported_parameters:["temperature"]}];
const summary = body => JSON.stringify(body.messages.at(-1)).includes("about to run out of context");
const notes = "The reading list is final. ".repeat(2350);
withProfile(async open=>open(false,async(page,respond,requests)=>{
  await page.locator(".wb-model-name").filter({hasText:"Library"}).waitFor();
  const editor=page.locator(".wb-editor").first();
  const meter=page.locator(".wb-context-indicator");
  async function readMeter() {
    await meter.focus();
    const tooltip=await meter.getByRole("tooltip").innerText();
    await page.keyboard.press("Escape");
    return tooltip;
  }
  const send=async(text,answer)=>{
    await editor.fill(text);
    await page.locator(".wb-send:enabled").click();
    await page.getByText(answer,{exact:true}).waitFor();
    await page.locator(".ki-profile-control > button:enabled").waitFor();
  };
  respond(body=>({role:"assistant",content:summary(body)?"Saved the list.":"List checked."}));
  await editor.fill(notes);
  const projected=await readMeter();
  assert.match(projected,/Next request ≈ 2[45]%/,"typed text should affect the ring before sending");
  assert.match(projected,/0% of context used/,"separate past use from the draft");
  assert.ok(Number(await meter.getAttribute("aria-valuenow"))>=24);
  await editor.fill("");
  assert.equal(await meter.getAttribute("aria-valuenow"),"0");
  await send("Check this list. "+notes,"List checked.");
  assert.equal(requests.length,1,"a fresh question has no previous work to summarize");
  assert.ok(JSON.stringify(requests[0].messages).includes(notes.trim()));
  respond(body=>({role:"assistant",content:summary(body)?"Saved the list.":"Yes, it is final."}));
  await send("Is it final?","Yes, it is final.");
  assert.equal(requests.length,2,"the 64K model still has room for its 4K reply");
  assert.equal(requests.filter(summary).length,0);
  // Two valid files below the individual file limit overflow this model together.
  await page.locator(".wb-file-input").setInputFiles(["books","minutes"].map(name=>({
    name:name+".txt",mimeType:"text/plain",buffer:Buffer.from(name+" "+notes.repeat(2)),
  })));
  await page.locator(".wb-att-tray").waitFor();
  await page.locator(".wb-send:enabled").waitFor();
  const fileEstimate=await readMeter();
  assert.match(fileEstimate,/Next request ≈ 1\d\d%/);
  assert.match(fileEstimate,/over the context window/i);
  assert.equal(await meter.getAttribute("aria-valuenow"),"100","the meter remains in range when the draft overflows");
  assert.equal(requests.length,2,"the preview is local");
  // Now exercise real automatic compaction in the panel. Clear the two
  // oversized files, then keep enough prior output to justify a summary.
  const remove = page.locator(".wb-att-tray").getByRole("button",{name:"Remove attachment"});
  await remove.first().click();
  await remove.first().click();
  await page.locator(".wb-att-tray").waitFor({state:"hidden"});
  const png=await page.evaluate(()=>{
    const canvas=document.createElement("canvas");
    canvas.getContext("2d").fillRect(0,0,4,4);
    return canvas.toDataURL().split(",")[1];
  });
  await page.locator(".wb-file-input").setInputFiles({name:"cover.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  const pending="Review the final proof. "+notes.repeat(3);
  respond(body=>summary(body) ? {role:"assistant",content:"The list was checked."} : res=>{
    res.writeHead(400,{"content-type":"application/json"});
    res.end(JSON.stringify({error:{message:"Unsupported image format"}}));
  });
  await editor.fill(pending);
  await page.locator(".wb-send:enabled").click();
  const edit=page.getByRole("button",{name:"Edit this turn",exact:true});
  await edit.waitFor();
  assert.equal(requests.filter(summary).length,1,"the full history should compact once");
  const condensed=JSON.stringify(requests.find(summary).messages);
  assert.doesNotMatch(condensed,/Review the final proof|image_url/,"only earlier work belongs in the summary");
  assert.match(JSON.stringify(requests.at(-1).messages),/Review the final proof/);
  assert.match(JSON.stringify(requests.at(-1).messages),/image_url/);
  await editor.fill("I need to edit that message.");
  const afterFailure=await readMeter();
  assert.match(afterFailure,/Next request ≈ 7\d%/,"estimate the failed question retained after compaction");
  await editor.fill("");
  await edit.click();
  await page.locator(".wb-att-tray img").waitFor();
  assert.equal((await editor.innerText()).trim(),pending.trim(),"a summary can't block editing a rejected message");
  assert.equal(await page.locator(".wb-compaction").count(),1);
  const revised = "Use the replacement file.";
  respond(()=>({role:"assistant",content:"The replacement works.",usage:{prompt_tokens:62000,completion_tokens:100}}));
  await send(revised,"The replacement works.");
  const finalBody = JSON.stringify(requests.at(-1).messages);
  assert.equal(requests.filter(summary).length,1);
  assert.match(finalBody,/The list was checked/);
  assert.match(finalBody,/Use the replacement file/);
  assert.doesNotMatch(finalBody,/Review the final proof/);
  // The provider measured more context than the local estimate. The meter
  // and the next turn must both start from that measurement.
  await editor.fill("Anything else?");
  assert.match(await readMeter(),/Next request ≈ 95%/);
  respond(body=>({role:"assistant",content:summary(body)?"The replacement was accepted.":"All done."}));
  await send("Anything else?","All done.");
  assert.equal(requests.filter(summary).length,2,"a near-full measured window should compact on the next turn");
  assert.ok(!JSON.stringify(requests.at(-2).messages).includes("Anything else?"));
  console.log("Projected text and file context, overflow and model-aware compaction passed.");
}),{models}).catch(error=>{console.error(error);process.exitCode=1;});
