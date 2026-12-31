const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");

const hasImage = request => request.messages.some(message => Array.isArray(message.content) &&
  message.content.some(part => part.type === "image_url"));
const rejectImage = res => {
  res.writeHead(400,{"content-type":"application/json"});
  res.end(JSON.stringify({error:{type:"invalid_request_error",message:"Unsupported image format"}}));
};
const models = [{id:"reader",name:"Reader"},{id:"other",name:"Other"}];
const images = request => request.messages.flatMap(m => Array.isArray(m.content)
  ? m.content.filter(p=>p.type==="image_url").map(p=>p.image_url.url) : []);

withProfile(async open=>{
  await open(false,async (page,respond,requests)=>{
    const editor = page.locator(".wb-editor").first();
    const send = async (text) => {
      await editor.fill(text);
      await page.locator(".wb-send:enabled").click();
    };
    const png = await page.evaluate(()=>{
      const canvas=document.createElement("canvas");
      canvas.getContext("2d").fillRect(4,4,10,10);
      return canvas.toDataURL().split(",")[1];
    });
    await page.locator(".wb-file-input").setInputFiles({name:"cover.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    respond(body=>hasImage(body) ? rejectImage : {role:"assistant",content:"I did not see a cover."});
    await send("Describe the cover.");
    const edit=page.getByRole("button",{name:"Edit this turn",exact:true});
    await edit.or(page.getByText("I did not see a cover.",{exact:true})).first().waitFor();
    assert.equal(requests.length,1,"never silently answer a new request without its file");
    assert.ok(hasImage(requests[0]));
    await page.locator(".wb-notice").filter({hasText:"cover.png"}).waitFor();
    assert.equal(await page.locator(".wb-notice").count(),1,"show one actionable file error");
    await edit.click();
    // Editing now waits for the worker to accept the original turn ID.
    await page.locator(".wb-att-tray img").first().waitFor();
    assert.equal(await editor.innerText(),"Describe the cover.");
    respond("A red cover.");
    await page.locator(".wb-send:enabled").click();
    await page.getByText("A red cover.",{exact:true}).waitFor();
    assert.ok(hasImage(requests[1]));
    respond(body=>hasImage(body) ? rejectImage : {role:"assistant",content:"The hours are nine to five."});
    await send("What are the library hours?");
    await page.getByText("The hours are nine to five.",{exact:true}).waitFor();
    assert.equal(requests.length,4);
    assert.ok(!hasImage(requests[3]));
    assert.match(JSON.stringify(requests[3].messages),/image omitted/i);
    await page.locator(".wb-notice").filter({hasText:/Earlier.*cover\.png/i}).waitFor();
    respond(body=>hasImage(body) ? rejectImage : {role:"assistant",content:"Open Saturday."});
    await send("And Saturday?");
    await page.getByText("Open Saturday.",{exact:true}).waitFor();
    assert.equal(requests.length,5,"do not resend a known unsupported older image");
    assert.ok(!hasImage(requests.at(-1)));
  });
  await open(true,async (page,respond,requests)=>{
    await page.getByRole("button",{name:"Chat history",exact:true}).click();
    await page.locator(".wb-history-open").first().click();
    await page.getByText("The hours are nine to five.",{exact:true}).waitFor();
    await page.locator(".wb-notice").filter({hasText:/Earlier.*cover\.png/i}).waitFor();
    respond(body=>hasImage(body) ? rejectImage : {role:"assistant",content:"Closed on Sunday."});
    await page.locator(".wb-editor").first().fill("And Sunday?");
    await page.locator(".wb-send:enabled").click();
    await page.getByText("Closed on Sunday.",{exact:true}).waitFor();
    assert.equal(requests.length,6);
    assert.ok(!hasImage(requests.at(-1)));
    assert.match(JSON.stringify(requests.at(-1).messages),/image omitted/i);
    assert.equal(await page.locator(".wb-notice").filter({hasText:/Earlier.*cover\.png/i}).count(),1);
    const send = async (text,answer) => {
      respond(answer);
      await page.locator(".wb-editor").first().fill(text);
      await page.locator(".wb-send:enabled").click();
      await page.getByText(answer,{exact:true}).waitFor();
      await page.locator(".ki-profile-control > button:enabled").waitFor();
      return requests.at(-1);
    };
    // Reattaching a file with the same name is a new decision, even when
    // the historical copy cannot be sent to this model.
    const different = await page.evaluate(()=>{
      const canvas=document.createElement("canvas");
      canvas.width=60;
      canvas.getContext("2d").fillRect(0,0,60,60);
      return canvas.toDataURL().split(",")[1];
    });
    await page.locator(".wb-file-input").setInputFiles({name:"cover.png",mimeType:"image/png",buffer:Buffer.from(different,"base64")});
    const fresh = await send("Look at the replacement.","Replacement received.");
    assert.equal(images(fresh).length,1);
    assert.notEqual(images(fresh)[0],images(requests[1])[0]);
    // The picker starts a new task. Retry with is the same-chat model switch.
    respond(()=>res=>{
      res.writeHead(404,{"content-type":"application/json"});
      res.end(JSON.stringify({error:{message:"No endpoints found for reader"}}));
    });
    await page.locator(".wb-editor").first().fill("Can you use the first cover?");
    await page.locator(".wb-send:enabled").click();
    const retryWith = page.getByRole("button",{name:/Retry with .*other/i});
    await retryWith.waitFor();
    respond("The first cover is available.");
    await retryWith.click();
    await page.getByText("The first cover is available.",{exact:true}).waitFor();
    assert.deepEqual(images(requests.at(-1)),[images(requests[1])[0],images(fresh)[0]]);
    const alternate = await send("Compare both covers.","I received both.");
    assert.equal(alternate.model,"other");
    assert.deepEqual(images(alternate),[images(requests[1])[0],images(fresh)[0]],"switching models restores the original bytes");
  });
  console.log("Rejected media stayed scoped to one historical file and model across restarts.");
},{models}).catch(error=>{console.error(error);process.exitCode=1;});
