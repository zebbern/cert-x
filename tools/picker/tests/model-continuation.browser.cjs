// The worker owns continuation data. Check the next actual request and a
// history restore in another Chrome process without inspecting the chat DB.
const assert = require("node:assert/strict");
const {withProfile} = require("./chat-ui-fixture.cjs");
const connection = {id:"library",label:"Library",presetId:"openrouter",apiKey:"fixture"};
const models = [{id:"~library/latest",name:"Library Reader",context_length:128000,supported_parameters:["tools"],alias_target:{slug:"library/expected"},
  expiration_date:"2099-11-09",top_provider:{max_completion_tokens:8192},architecture:{input_modalities:["text","image"]}}];
const details = [{type:"reasoning.encrypted",data:"opaque-library-fixture",id:"s",index:0}];
async function send(page, prompt, reply) {
  await page.locator(".wb-model-name").filter({hasText:"Library Reader"}).waitFor();
  await page.locator(".wb-editor").first().fill(prompt);
  await page.locator(".wb-send:enabled").click();
  await page.getByText(reply,{exact:true}).first().waitFor();
  await page.locator(".ki-profile-control > button:enabled").waitFor();
  assert.doesNotMatch(await page.locator("body").textContent(),/opaque-library-fixture/);
}

async function checkUsage(page) {
  const served = page.locator(".wb-feedback .ki-served-model").first();
  assert.equal(await served.textContent({timeout:5000}),"library/edition-1");
  const meter = page.locator(".wb-context-indicator");
  await meter.hover();
  const tip = meter.getByRole("tooltip");
  await tip.waitFor();
  const text = await tip.innerText();
  assert.match(text,/library\/edition-1/);
  assert.match(text,/\$0\.0045\b/);
  assert.match(text,/150 cached/i);
  assert.match(text,/27 reasoning/i);
  assert.match(text,/2 requests/);
  assert.match(text,/Context used: 18%/,"the final 23,000-token provider receipt survives reloading the chat");
  assert.match(text,/23,000 of 128,000/,"keep exact counts, including the provider's window");
  await page.mouse.move(0,0);
}

function checkReceipt(body) {
  const assistant = body.messages.find(message=>message.tool_calls?.[0]?.id==="reading-list");
  assert.deepEqual(assistant?.reasoning_details, details);
  assert.ok(body.messages.some(message=>message.tool_call_id==="reading-list"));
  assert.equal(body.messages.filter(m=>m.reasoning_details).length,1);
}

withProfile(async open=>{
  await open(false, async (page, respond, requests)=>{
    await page.locator(".wb-composer-model .wb-mode-toggle").filter({hasText:"Library Reader"}).click();
    const card=page.locator(".ki-mm-card");
    await card.getByText("library/expected",{exact:true}).waitFor({timeout:5000});
    assert.match(await card.innerText(),/8K tokens/);
    assert.match(await card.innerText(),/Images/);
    await page.keyboard.press("Escape");
    await page.locator(".ki-model-expiry").filter({hasText:"2099"}).waitFor();
    respond((body,index)=>index===1 ? {
      role:"assistant", reasoning_details:details, servedModel:"library/edition-1",
      usage:{prompt_tokens:600,completion_tokens:100,cost:0.003,
        prompt_tokens_details:{cached_tokens:50},completion_tokens_details:{reasoning_tokens:20}},
      tool_calls:[{type:"function",index:0,id:"reading-list",function:{name:"list_tabs",arguments:"{}"}}],
    } : {role:"assistant",content:"Reading list ready.",servedModel:"library/edition-1",
      usage:{prompt_tokens:22910,completion_tokens:90,cost:0.0015,
        prompt_tokens_details:{cached_tokens:100},completion_tokens_details:{reasoning_tokens:7}}});
    await send(page,"List my reading tabs.","Reading list ready.");
    assert.equal(requests.length,2);
    checkReceipt(requests[1]);
    await checkUsage(page);
  });
  await open(true, async (page, respond, requests)=>{
    await page.getByRole("button",{name:"Chat history",exact:true}).click();
    await page.locator(".wb-history-open").first().click();
    await page.getByText("Reading list ready.",{exact:true}).waitFor();
    await checkUsage(page);
    respond("Saved.");
    await send(page,"What did we do?","Saved.");
    assert.equal(requests.length,3);
    checkReceipt(requests[2]);
  });
  console.log("Same-model continuation survived tool execution and a Chrome restart.");
},{models,connection}).catch(error=>{console.error(error);process.exitCode=1;});
