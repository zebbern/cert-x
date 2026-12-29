// Load only the status labels. No extension worker, remote controller, or live
// connection is involved. The test clock drives only the existing status read.
const assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.APPDATA,"npm/node_modules/@playwright/cli/node_modules/playwright-core"));
const root = path.resolve(__dirname,"../../..");
const read = name => fs.readFileSync(path.join(root,name),"utf8");

function fixture(lang) {
  const form = read("providers/providers.html").match(/<section id="browser-section"[\s\S]*?<\/section>/)[0];
  const settings = read("tools/picker/src/ki-settings.js");
  return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><div id="home"></div>'+form+'<script type="module">'+
    'import {o as wrap} from "/chunks/chunk-vqPEJQhX.js"; import {i as dom,o as react,t as jsx} from "/chunks/globals-Ckd05O8u.js";'+
    'import {kiSettingsDirectory} from "/providers/settings-directory.js";'+
    'const _=wrap(react()),A=jsx(),views=wrap(dom(),1);'+
    'const NO=()=>undefined,LO=async()=>false,zO=()=>()=>{},f=(lang,id)=>id,ht=()=>null,_t=ht,yt=ht,vt=ht,bt=ht,xk=ht,qe=ht,MO=ht,Sk=ht,Ht=ht;'+
    'window.tick=[];window.setInterval=f=>tick.push(f);window.reads=[];window.calls=[];window.mode="fail";'+
    'const chrome=window.chrome;chrome.runtime={onMessage:{addListener(){},removeListener(){}},sendMessage:msg=>{'+
    'calls.push(msg); if(msg.op!=="status"||msg.type!=="KI_BROWSER_CONTROL")throw Error("Unexpected test message");'+
    'if(mode==="fail")return Promise.reject(Error("Unavailable"));if(mode==="invalid")return Promise.resolve({ok:true,result:{}});'+
    'const reply={ok:true,result:{url:"sample",state:mode,controller:mode==="connected"?{name:"Reader",version:"1"}:null,connected:mode==="connected"}};'+
    'return mode==="delay"?new Promise(resolve=>reads.push(resolve)):Promise.resolve(reply)}};'+
    settings+';await import("/providers/browser-control.js");views.createRoot(document.getElementById("home")).render('+
    'A.jsx(KiSettingsHome,{lang:document.documentElement.lang,theme:"system",zoom:1}));'+
    '</script>';
}

async function check(browser,lang){
  const page=await browser.newPage(),errors=[];
  page.setDefaultTimeout(5000);
  page.on("pageerror",err=>errors.push(err.message));
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.origin!=="https://status.test")return route.abort();
    if(url.pathname==="/")return route.fulfill({contentType:"text/html",body:fixture(lang)});
    if(url.pathname==="/providers/permission-requests.js")return route.fulfill({contentType:"text/javascript",body:""});
    if(/^\/(chunks\/[\w.-]+|providers\/(?:browser-control|settings-directory))\.js$/.test(url.pathname))
      return route.fulfill({path:path.join(root,url.pathname.slice(1))});
    return route.abort();
  });
  const [missing,connected,disconnected,pending,confirmed]=lang==="zh-CN"?
    ["状态不可用","已连接","未连接","正在连接…","上次确认"]:["Status unavailable","Connected","Not connected","Connecting…","Last confirmed"];
  const expect=async text=>{
    await page.waitForFunction(text=>["#browser-status","[data-settings-row=browser] .wb-set-row-value"].every(sel=>document.querySelector(sel)?.textContent===text),text);
    assert.equal(await page.locator("#browser-status").evaluate(e=>e.classList.contains("connection-ok")),text===connected);
  };
  const readState=mode=>page.evaluate(mode=>{window.mode=mode;tick[0]();window.dispatchEvent(new Event("focus"))},mode);
  await page.goto("https://status.test/");
  await expect(missing);
  const info=page.locator("#browser-controller");
  assert.equal(await info.textContent(),"");
  await readState("connected");await expect(connected);
  assert.match(await info.textContent(),/Reader/);
  await readState("fail");await expect(missing);
  assert.ok((await info.textContent()).startsWith(confirmed+" "+connected));
  assert.match(await info.textContent(),/\d+:\d+/);
  await page.locator("#browser-url").evaluate(el=>el.dispatchEvent(new Event("input")));
  await expect(missing);
  await readState("connecting");await expect(pending);
  await readState("delay");
  assert.equal(await page.evaluate(()=>reads.length),2);
  await readState("disconnected");await expect(disconnected);
  await page.evaluate(()=>reads.forEach(res=>res({ok:true,result:{connected:true,url:"older"}})));
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await expect(disconnected);
  assert.equal(await info.textContent(),"");
  assert.equal(await page.locator("#browser-error").textContent(),"");
  await readState("invalid");await expect(missing);
  await readState("connected");await expect(connected);
  assert.equal(await page.locator("#browser-error").textContent(),"");
  assert.ok(await page.evaluate(()=>calls.length>0&&calls.every(m=>m.op==="status"&&m.type==="KI_BROWSER_CONTROL")));
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:require("../../chromium-path.cjs")});
  try{for(const lang of ["en","zh-CN"])await check(browser,lang);}
  finally{await browser.close();}
  console.log("Read-only status fixtures passed in both languages, including rejection, recovery and stale reads.");
})().catch(e=>{console.error(e);process.exitCode=1;});
