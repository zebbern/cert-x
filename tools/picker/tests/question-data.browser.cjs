// End-to-end reading-club fixture. No personal profile, external provider or disk download.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA, "npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root = path.resolve(__dirname, "../../..");
const errors = [], responses = [];
const samples = [
  ["ask_user", { questions: [{ question: "Day?", options: ["Friday", "Saturday"] }, { question: "Venue?" }] }],
  ["present_table", { title: "Inventory", columns: ["Book", "Change", "Shelf", "Loaned"], rows: Array.from({length:1200}, (_,i) =>
    ["Book "+String(i+1).padStart(4,"0"), [-10,-2,"-5"][i%3], "Bay "+(i%9+1), i%2===0]) }],
  ["present_chart", { title: "Monthly totals", type: "line", labels: ["May","June","July"], series: [{name:"Seats",values:[4,7,8]}] }],
];
function respond(request,res) {
  const round = responses.length;
  const answer = request.messages.find(item => item.role === "tool" && item.tool_call_id === "sample-0");
  responses.push(answer?.content);
  const { model } = request;
  const group = round === 0 ? [0] : round === 1 ? [1,2] : [];
  const entries = group.map((i,index) => ({index, id:"sample-"+i,type:"function",function:{name:samples[i][0],arguments:JSON.stringify(samples[i][1])}}));
  const finish = entries.length ? "tool_calls" : "stop";
  const delta = entries.length ? {tool_calls:entries} : {content:"Inventory ready"};
  res.writeHead(200,{"Content-Type":"text/event-stream"});
  for (const [part,reason] of [[{role:"assistant"},null],[delta,null],[{},finish]]) {
    res.write("data: "+JSON.stringify({id:"local-"+round,model,object:"chat.completion.chunk",choices:[{index:0,delta:part,finish_reason:reason}]})+"\n\n");
  }
  res.end("data: [DONE]\n\n");
}
const server=http.createServer(async(req,res)=>{
  res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Headers","*");
  if(req.method==="OPTIONS") return res.end();
  if(req.url.endsWith("/models"))return res.end(JSON.stringify({data:[{id:"example/text",name:"Text"}]}));
  if(!req.url.endsWith("/chat/completions"))return res.writeHead(404).end();
  const parts=[];for await(const part of req)parts.push(part);
  respond(JSON.parse(Buffer.concat(parts).toString()),res);
});
async function check(context){
  const worker=context.serviceWorkers()[0]||await context.waitForEvent("serviceworker");
  const page=await context.newPage(),base="chrome-extension://"+new URL(worker.url()).host;
  page.setDefaultTimeout(13000);
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto(base+"/pages/options.html");
  await worker.evaluate(host=>chrome.storage.local.set({sidepanel_language:"en",sidepanel_connections:[
    {id:"local",label:"Local",presetId:"local",apiKey:"",host}
  ]}),"http://127.0.0.1:"+server.address().port+"/v1");
  await page.addInitScript(()=>{
    const prev=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if(!this.download?.endsWith(".csv"))return prev.call(this);
      fetch(this.href).then(r=>r.text()).then(text=>window.csv=text);
    };
    window.savedView = {};
    chrome.storage.session.onChanged.addListener(changes=>{
      for (const [key, change] of Object.entries(changes)) {
        if (key.startsWith("ki_chart:") || key.startsWith("ki_table:") || key.startsWith("ki_answer:")) window.savedView[key] = change.newValue;
      }
    });
  });
  const button=(where,name)=>where.getByRole("button",{name,exact:true});
  const editor=page.locator(".wb-editor").first();
  await page.goto(base+"/pages/sidepanel.html");
  await page.locator(".wb-model-name").filter({hasText:"Text"}).waitFor();
  await editor.fill("Help with the reading club inventory.");
  await editor.press("Enter");
  const form=page.locator(".ki-question"), fields=form.locator('input[type="text"]');
  await form.waitFor();
  await page.locator(".ki-sr-only[role=status]").filter({hasText:"Answer needed"}).waitFor();
  const review=page.locator(".ki-live-row");
  await review.focus();await review.press("Enter");
  assert.ok(await form.evaluate(node=>node.contains(document.activeElement)));
  await fields.first().fill("Saturday before noon");
  await form.getByRole("radio",{name:"Friday"}).check();
  await form.getByRole("radio",{name:"Friday"}).press("Tab");
  assert.ok(await form.getByRole("radio",{name:"Friday"}).isChecked());
  assert.ok(await fields.last().evaluate(el=>el===document.activeElement));
  assert.equal(await fields.first().inputValue(),"Saturday before noon");
  await page.waitForFunction(()=>Object.values(window.savedView).some(v=>v?.[0]?.choice==="Friday"&&v[0].text==="Saturday before noon"));
  await page.reload();
  await form.getByRole("radio",{name:"Friday"}).waitFor();
  await page.waitForFunction(()=>document.querySelector(".ki-question input[type=radio]")?.checked);
  await form.getByRole("radio",{name:"Other"}).check();
  assert.equal(await fields.first().inputValue(),"Saturday before noon");
  await editor.fill("Send the prices later");
  await editor.press("Enter");
  assert.equal(await page.locator(".wb-queue-row").count(),0);
  await button(page,"Queue separately").click();
  await page.locator(".wb-queue-row").filter({hasText:"Send the prices later"}).waitFor();
  await page.locator(".wb-queue-icon--delete").click();
  await editor.fill("Maple Hall");
  await button(page,"Use as answer").click();
  assert.equal(await fields.last().inputValue(),"Maple Hall");
  assert.equal(await editor.innerText(),"");
  assert.equal(responses.length,1);
  await button(form,"Send answer").click();
  await page.getByText("Inventory ready",{exact:true}).first().waitFor();
  const result=responses[1];
  const text=typeof result==="string"?result:result.map(part=>part.text).join("");
  assert.deepEqual(JSON.parse(text).answers,["Saturday before noon","Maple Hall"]);
  assert.equal(responses.length,3);
  assert.ok(await editor.evaluate(el=>document.activeElement===el));
  assert.equal(await page.evaluate(async()=> (await chrome.storage.session.getKeys()).filter(key=>key.startsWith("ki_answer:")).length),0);
  const card=name=>page.locator('[data-presentation="'+name+'"]');
  const table=card("present_table"), chart=card("present_chart");
  const inventory=samples[1][1].rows;
  const byChange=(a,b)=>Number(a[1])-Number(b[1]);
  const matching=inventory.filter(row=>row[0].includes("Book 119")).sort(byChange);
  async function expectDownload(trigger,rows){
    await page.evaluate(()=>{window.csv=null;});
    await trigger.click();await page.waitForFunction(()=>!!window.csv);
    const lines=(await page.evaluate(()=>window.csv)).trimEnd().split(/\r?\n/);
    const expected=rows.map(([book,change,shelf,loaned])=>[
      '"'+book+'"',change==="-5"?'"\'-5"':change,'"'+shelf+'"',loaned,
    ].join(","));
    assert.deepEqual(lines,['"Book","Change","Shelf","Loaned"',...expected]);
  }
  assert.ok((await table.locator("tbody tr").count())<1200);
  const first=table.getByRole("checkbox",{name:"Select row 1",exact:true});
  await first.press("Space");
  assert.ok(await first.isChecked());
  await button(table,"Next page").press("Enter");
  await table.getByText(/^Page 2 of /).waitFor();
  await button(table,"Next page").press("End");
  const last=table.getByRole("checkbox",{name:"Select row 1200",exact:true});
  await table.locator("tbody tr:last-child input:focus").waitFor();
  assert.ok(await last.evaluate(el=>el===document.activeElement));
  await last.press("Space");
  const subset=table.getByRole("button",{name:/Download selected CSV/});
  await expectDownload(subset,[inventory[0],inventory.at(-1)]);
  await last.press("Home");
  await table.locator("tbody tr:first-child input:focus").waitFor();
  assert.ok(await first.isChecked());
  const csv=button(table,"Download CSV");
  await expectDownload(csv,inventory);
  const input=table.getByLabel("Search table");
  await input.fill("Book 119");
  const column=table.getByLabel("Search column");
  await column.selectOption({label:"Shelf"});
  assert.equal(await table.locator(".ki-data-count").textContent(),"0 of 1200 rows");
  assert.ok(await csv.isDisabled());
  await column.selectOption({label:"Book"});
  assert.equal(await table.locator("td mark").count(),10);
  assert.equal(await table.locator("td mark").first().textContent(),"Book 119");
  assert.equal(await input.getAttribute("aria-describedby"),await table.locator(".ki-data-count").getAttribute("id"));
  assert.ok(await subset.isDisabled(),"Selections outside the filter must not be exported");
  await table.locator("th button").nth(1).click();
  await first.check();
  const filter=table.getByRole("button",{name:"-10",exact:true}).first();
  await filter.press("Enter");
  assert.equal(await filter.getAttribute("aria-pressed"),"true");
  assert.equal(await table.locator(".ki-data-count").textContent(),"3 of 1200 rows");
  await expectDownload(csv,matching.filter(row=>row[1]===-10));
  await expectDownload(subset,[matching[0]]);
  await filter.click();
  assert.equal(await table.locator("tbody tr").count(),10);
  await filter.click();
  await table.locator(".ki-card-fold").click();
  assert.equal(await table.locator("tbody tr").count(),0);
  await table.locator(".ki-card-fold").click();
  assert.equal(await input.inputValue(),"Book 119");
  assert.equal(await table.locator("tbody tr").count(),3);
  await table.getByRole("button",{name:/Clear filter · Change/}).click();
  assert.deepEqual(await table.locator("tbody tr td:nth-child(2)").allTextContents(),["-10","-10","-10","-5","-5","-5","-2","-2","-2","-2"]);
  await expectDownload(csv,matching);
  await expectDownload(subset,[matching[0]]);
  await button(chart,"Next data point").click();
  await chart.locator("summary").click();
  const chartQuery=chart.getByLabel("Search table");
  await chartQuery.fill("July");
  await chart.locator("summary").click();
  await chart.locator(".ki-card-fold").click();
  await chart.locator(".ki-card-fold").click();
  assert.equal(await chart.locator(".ki-data-nav strong").innerText(),"June");
  await chart.locator("summary").click();
  assert.equal(await chartQuery.inputValue(),"July");
  assert.equal(await column.inputValue(),"0");
  // The UI commits synchronously. Wait for the matching browser-session
  // storage event before closing the page that initiated the asynchronous write.
  await page.waitForFunction(()=>{
    const values=Object.values(window.savedView);
    return values.some(v=>v?.point===1&&v.expanded) && values.some(v=>v?.query==="July") && values.some(v=>v?.query==="Book 119"&&v.sort?.column===1&&v.selected?.length===3);
  });
  await page.mouse.move(1,1);
  await page.reload();
  await page.waitForFunction(()=>document.querySelector(".ki-data-table input")?.value==="Book 119"&&document.querySelector(".ki-data-chart input")?.value==="July");
  assert.equal(await chart.locator(".ki-data-nav strong").innerText(),"June");
  assert.equal(await chartQuery.inputValue(),"July");
  assert.ok(await first.isChecked());
  await expectDownload(subset,[matching[0]]);
  await input.fill("");
  await expectDownload(subset,[inventory[0],matching[0],inventory.at(-1)].sort(byChange));
  await button(table,"Clear selection").click();
  assert.equal(await subset.count(),0);
  assert.deepEqual(errors,[]);
  console.log("Question review, explicit reply versus queue, draft recovery, paging, sorted CSV, folding and reload passed.");
}
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const context=await chromium.launchPersistentContext("",{headless:true,executablePath:require("../../chromium-path.cjs"),
    viewport:{width:390,height:812},args:["--disable-extensions-except="+root,"--load-extension="+root,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"]});
  try {await check(context);} finally {await context.close();}
})().catch(err=>{console.error(err.stack.slice(0,900));process.exitCode=1;}).finally(()=>server.close());
