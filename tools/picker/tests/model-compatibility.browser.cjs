// A provider's model metadata changes what is sent, not the user's chosen ID.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");
const connection = {id:"reader",label:"Reader",presetId:"openrouter",apiKey:"fixture"};
const plain = {id:"library/reader",name:"Library: Reader",context_length:64000,
  architecture:{input_modalities:["text"]},supported_parameters:["temperature"]};
const models = [{...plain,id:plain.id+":batch",name:"Batch"},plain,
  {id:"library/assistant",name:"Library: Assistant",supported_parameters:["tools"]}];

withProfile(async open=>open(false,async (page,respond,requests)=>{
  const picker = page.locator(".wb-composer-model .wb-mode-toggle");
  const editor = page.locator(".wb-editor").first();
  const send = async (prompt,answer) => {
    respond(answer);
    await editor.fill(prompt);
    await page.locator(".wb-send:enabled").click();
    await page.getByText(answer,{exact:true}).waitFor();
    await page.locator(".ki-profile-control > button:enabled").waitFor();
    return requests.at(-1);
  };
  await picker.filter({hasText:"Reader"}).waitFor();
  assert.match(await editor.getAttribute("data-placeholder"),/chat only/i);
  const body = await send("Choose a novel.","Pride and Prejudice.");
  assert.equal(body.model,plain.id);
  assert.ok(!body.tools,"a chat-only model should receive no tool definitions");
  assert.doesNotMatch(JSON.stringify(body.messages),/browser_environment/);
  await picker.click();
  assert.equal(await page.locator(".ki-mm-list [role=menuitemradio]").count(),2);
  await page.locator(".ki-mm-list").getByText("Chat only",{exact:true}).waitFor();
  await page.keyboard.press("Escape");
  console.log("Batch exclusion and chat-only routing passed.");
}),{connection,models}).catch(error=>{console.error(error);process.exitCode=1;});
