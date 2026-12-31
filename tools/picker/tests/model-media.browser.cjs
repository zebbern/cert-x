const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");
const connection = {id:"library",label:"Library",apiKey:"fixture",presetId:"openrouter"};
const models = [
  {id:"library/text",name:"Books: Text",architecture:{input_modalities:["text"]}},
  {id:"library/media",name:"Books: Multimedia",architecture:{input_modalities:["text","image","file","audio","video"]}},
];

function silentWave() {
  const wav = Buffer.alloc(844,128);
  wav.write("RIFF",0); wav.writeUInt32LE(836,4);
  wav.write("WAVEfmt ",8); wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(8000,24); wav.writeUInt32LE(8000,28);
  wav.writeUInt16LE(1,32); wav.writeUInt16LE(8,34);
  wav.write("data",36); wav.writeUInt32LE(800,40);
  return wav;
}
async function videoClip(page) {
  const bytes=await page.evaluate(async()=>{
    const canvas=document.createElement("canvas");
    const surface=canvas.getContext("2d");
    const stream=canvas.captureStream(0);
    const recorder=new MediaRecorder(stream,{mimeType:"video/webm"});
    const complete=new Promise(resolve=>{recorder.ondataavailable=event=>resolve(event.data);});
    recorder.start();
    for (const x of [0,30,60]) {
      surface.fillRect(x,0,20,20);
      stream.getVideoTracks()[0].requestFrame();
      await new Promise(requestAnimationFrame);
    }
    recorder.stop();
    const clip=await complete;
    stream.getTracks().forEach(t=>t.stop());
    return Array.from(new Uint8Array(await clip.arrayBuffer()));
  });
  assert.ok(bytes.length);
  return Buffer.from(bytes);
}

const videoState = [{type:"reasoning.encrypted",id:"video-part",index:0,data:"opaque-clip-context"}];
withProfile(async open=>{
  await open(false,async(page,respond,requests)=>{
    const files = page.locator(".wb-file-input"), editor = page.locator(".wb-editor").first();
    const model = page.locator(".wb-composer-model .wb-mode-toggle");
    const send = page.locator(".wb-send");
    // Finish printing before staging a draft. The extension follows Chrome's active tab.
    const source = await page.context().newPage();
    await source.setContent("<p>Local copy of library minutes.</p>");
    const pdf = await source.pdf();
    await source.close();
    await page.bringToFront();
    await page.waitForFunction(()=>document.visibilityState==="visible");
    const art = await page.evaluate(()=>{
      const canvas=document.createElement("canvas");
      canvas.getContext("2d").fillRect(5,5,20,20);
      return canvas.toDataURL().split(",")[1];
    });
    await model.filter({hasText:"Text"}).waitFor();
    const attachmentHelp = async () => {
      await page.locator(".ki-plus").click();
      const description = await page.locator(".wb-command-action").filter({has:page.locator(".wb-composer-glyph--clip")}).innerText();
      await page.keyboard.press("Escape");
      return description;
    };
    assert.doesNotMatch(await attachmentHelp(),/image|audio|video/i);
    assert.equal((await editor.innerText()).trim(),"");
    await editor.fill("/");
    await editor.press("Escape");
    assert.equal(await editor.innerText(),"/","manually typed slashes are content");
    await editor.fill("Describe these files.");
    await files.setInputFiles({name:"art.png",mimeType:"image/png",buffer:Buffer.from(art,"base64")});
    await page.locator(".wb-att-tray").waitFor();
    await page.locator(".ki-media-note").filter({hasText:"art.png"}).waitFor({timeout:5000});
    assert.ok(await send.isDisabled());
    await editor.press("Enter");
    assert.equal(await editor.innerText(),"Describe these files.");
    assert.equal(requests.length,0);
    await model.click();
    await page.locator(".ki-mm-list").getByRole("menuitemradio",{name:/Multimedia/}).click();
    await model.filter({hasText:"Multimedia"}).waitFor();
    await page.locator(".ki-media-note").waitFor({state:"hidden"});
    assert.match(await attachmentHelp(),/Images.*Audio.*Video/i);
    assert.equal(await editor.innerText(),"Describe these files.");
    // Closing a temporary tab sends its own empty snapshot. It must not
    // hide the restored chat or discard the draft and its attachment.
    const temporary = await page.context().newPage();
    await temporary.setContent("<p>Temporary document</p>");
    await temporary.pdf();
    await temporary.close();
    await page.bringToFront();
    await page.waitForFunction(()=>document.visibilityState==="visible" &&
      document.querySelector(".wb-editor")?.innerText==="Describe these files.");
    await model.filter({hasText:"Multimedia"}).waitFor();
    await page.locator(".wb-att-tray").waitFor();
    await page.setViewportSize({width:1000,height:850});
    const mediaEstimate = async () => {
      const meter = page.locator(".wb-context-indicator");
      await meter.focus();
      const text = await meter.getByRole("tooltip").innerText();
      await page.keyboard.press("Escape");
      const match = text.match(/Draft media ≈ ([0-9,]+) tokens/);
      assert.ok(match,text);
      return Number(match[1].replaceAll(",",""));
    };
    const thumbnail = await mediaEstimate();
    assert.ok(thumbnail > 0 && thumbnail < 1000,"a thumbnail should not reserve 2,000 tokens");
    const wav = silentWave(), video = await videoClip(page);
    await files.setInputFiles([
      {name:"clip.wav",mimeType:"audio/wav",buffer:wav},
      {name:"clip.webm",mimeType:"video/webm",buffer:video},
      {name:"minutes.pdf",mimeType:"application/pdf",buffer:pdf},
    ]);
    await page.getByText("clip.wav",{exact:true}).first().waitFor({timeout:5000});
    await page.getByText("clip.webm",{exact:true}).first().waitFor({timeout:5000});
    assert.equal(await page.locator(".ki-attachment-failures").count(),0);
    await page.getByRole("button",{name:/Review minutes.pdf/}).waitFor();
    await page.locator(".ki-media-source").filter({hasText:"Original PDF"}).waitFor({timeout:5000});
    await page.locator(".wb-send:enabled").waitFor();
    const mixed = await mediaEstimate();
    assert.ok(mixed > thumbnail && mixed < 8000,"the short clips and single page should use measured metadata");
    respond(()=>({role:"assistant",content:"Media accepted.",reasoning_details:videoState}));
    await send.click();
    await page.getByText("Media accepted.",{exact:true}).waitFor();
    assert.equal(requests[0].model,"library/media");
    const content=requests[0].messages.findLast(m=>m.role==="user" && Array.isArray(m.content)).content;
    assert.match(content.find(p=>p.type==="image_url").image_url.url,/^data:image\//);
    assert.deepEqual(content.find(p=>p.type==="input_audio").input_audio,{format:"wav",data:wav.toString("base64")});
    assert.equal(content.find(p=>p.type==="video_url").video_url.url,"data:video/webm;base64,"+video.toString("base64"));
    assert.deepEqual(content.find(p=>p.type==="file")?.file,{filename:"minutes.pdf",file_data:"data:application/pdf;base64,"+pdf.toString("base64")});
    assert.doesNotMatch(JSON.stringify(content.filter(p=>p.type==="text")),/UklGR|base64,|Local copy of library minutes/);
  });
  await open(true,async(page,respond,requests)=>{
    await page.getByRole("button",{name:"Chat history",exact:true}).click();
    await page.locator(".wb-history-open").first().click();
    await page.getByText("Media accepted.",{exact:true}).waitFor();
    const next = async (prompt,reply) => {
      respond(reply);
      await page.locator(".wb-editor").first().fill(prompt);
      await page.locator(".wb-send:enabled").click();
      await page.getByText(reply,{exact:true}).waitFor({timeout:10000});
      await page.locator(".ki-profile-control > button:enabled").waitFor();
      return requests.at(-1).messages;
    };
    const same = await next("What format is the clip?","WebM.");
    const original = requests[0].messages.find(m=>m.role==="user" && Array.isArray(m.content));
    const restored = same.find(m=>m.role==="user" && Array.isArray(m.content));
    assert.deepEqual(restored.content,original.content);
    assert.deepEqual(same.find(m=>m.role==="assistant" && m.content==="Media accepted.")?.reasoning_details,videoState);
    assert.doesNotMatch(await page.locator("body").textContent(),/opaque-clip-context/);
    // The provider can remove an input type after a conversation began.
    // Continue from readable text without retrying unsupported binary parts.
    models[1].architecture.input_modalities=["text"];
    await page.locator(".wb-composer-model .wb-mode-toggle").click();
    await page.locator(".ki-mm-card").getByText("Text",{exact:true}).waitFor();
    await page.keyboard.press("Escape");
    const changed = await next("What does the PDF say?","Library minutes.");
    assert.match(JSON.stringify(changed),/Local copy of library minutes/);
    assert.doesNotMatch(JSON.stringify(changed),/image_url|input_audio|video_url|file_data|base64,/);
  });
  console.log("Model-aware attachments, restored media and text fallback passed.");
},{models,connection}).catch(error=>{console.error(error);process.exitCode=1;});
