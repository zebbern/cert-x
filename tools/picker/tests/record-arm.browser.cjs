// Macro recording follows its tabs: a recorded page that loads asks RECORD_QUERY and
// is armed; a tab opened in the recording's tab group is adopted; activating a tab
// in another window pauses the recording, and coming back resumes it. Both paths go through the recording's tab-scope check, which the
// vendor bundle had replaced with a script string (a scope clash, see scope-check.mjs),
// so the query was never answered and tab switches threw.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require("../../playwright-module.cjs");
const root = require("./extension-root.cjs"), temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cert-x-record-arm-'));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const summaries = [];
const server = http.createServer(async (req, res) => {
  if (req.url.endsWith('/chat/completions')) {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    if (!raw) return res.writeHead(400).end();
    const {model,tools,messages}=JSON.parse(raw);
    const summary=tools?.some(tool=>tool.function.name==='emit_skill');
    if(summary) summaries.push({path:req.url,model,hasImage:messages.some(m=>Array.isArray(m.content) &&
      m.content.some(part=>part.type==="image_url" && part.image_url.url.startsWith("data:image/")))});
    const delta = summary ? {tool_calls:[{
      type:'function',index:0,id:'description',function:{
        name:'emit_skill',arguments:JSON.stringify({
          name:'Library button',description:'Open the library view',prompt:'Open the library view',
          inputs:[],steps:[{description:'Select go'}],notes:'',
        })
      }
    }]} : {content:'<description>Select go</description>'};
    const event=JSON.stringify({model,choices:[{index:0,delta,finish_reason:summary?'tool_calls':'stop'}]});
    res.writeHead(200,{'content-type':'text/event-stream'});
    return res.end('data: '+event+'\n\ndata: [DONE]\n\n');
  }
  if (req.url.endsWith('/models')) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: 'mock/record', name: 'Record', context_length: 128000, architecture: {input_modalities:['text','image']} }] })); }
  res.setHeader('Content-Type', 'text/html'); res.end('<title>record</title><button>go</button>');
});

async function main() {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launchPersistentContext(temp, { headless: true, executablePath: require('../../chromium-path.cjs'), args: ['--disable-extensions-except=' + root, '--load-extension=' + root] });
    const worker = browser.serviceWorkers()[0] || await browser.waitForEvent('serviceworker', { timeout: 15000 });
    // Recording needs a usable model; a local catalog is enough.
    for (let i = 0; i < 8; i++) {
      await worker.evaluate(h => chrome.storage.local.set({ sidepanel_language: 'en', sidepanel_connections: [{ id: 'mock', label: 'Mock', presetId: 'openrouter', apiKey: 'fixture', host: h + '/api/v1' }] }), origin);
      await sleep(300);
      if ((await worker.evaluate(() => chrome.storage.local.get('sidepanel_connections'))).sidepanel_connections?.length) break;
    }
    const recorded = await browser.newPage(); await recorded.goto(origin + '/recorded');
    const tabOf = url => worker.evaluate(u => chrome.tabs.query({}).then(tabs => tabs.find(t => t.url === u).id), url);
    const tabId = await tabOf(origin + '/recorded');
    const ext = await browser.newPage(); await ext.goto('chrome-extension://' + new URL(worker.url()).host + '/pages/sidepanel.html?tabId=' + tabId);
    let started; for (let i = 0; i < 10 && !started?.ok; i++) { started = await ext.evaluate(id => chrome.runtime.sendMessage({ type: 'START_RECORDING', tabId: id }), tabId); if (!started?.ok) await sleep(500); }
    assert.equal(started?.ok, true, 'recording starts: ' + JSON.stringify(started));
    async function waitForStored(key, ready) {
      // A screenshot, provider response and committed review can arrive in
      // separate events. Allow 15s for the local fixture, never a fixed sleep.
      const deadline = Date.now()+15000;
      while(Date.now()<deadline){
        const value=await worker.evaluate(async name=>(await chrome.storage.session.get(name))[name],key);
        if(ready(value)) return value;
        await sleep(50);
      }
      throw Error("Timed out waiting for "+key);
    }
    const waitForClick = () => waitForStored("recording_session",s=>s?.steps.some(step=>step.type==="click"));
    const status = () => worker.evaluate(() => chrome.storage.session.get('recording_session').then(v => v.recording_session?.status));
    // What record.js asks when a page in the tab loads, from that tab's isolated world.
    const query = id => worker.evaluate(t => chrome.scripting.executeScript({ target: { tabId: t }, world: 'ISOLATED', func: () => Promise.race([chrome.runtime.sendMessage({ type: 'RECORD_QUERY' }), new Promise(r => setTimeout(() => r('no answer in 3 s'), 3000))]) }).then(([r]) => r.result), id);
    const activate = async id => { await worker.evaluate(t => chrome.tabs.update(t, { active: true }), id); await sleep(800); };

    assert.deepEqual(await query(tabId), { armed: true }, 'a recorded tab is armed when it asks');
    await recorded.bringToFront();
    await recorded.getByRole("button",{name:"go"}).click();
    const clicks=(await waitForClick()).steps.filter(step=>step.type==="click");
    assert.equal(clicks.length,1,"one click must reach the worker exactly once");
    assert.match(JSON.stringify(clicks[0]),/\bgo\b/,"the recorded click identifies the visible button");
    // A tab opened next to the recorded one joins its tab group, so the recording adopts it.
    const joined = await browser.newPage(); await joined.goto(origin + '/joined');
    const joinedId = await tabOf(origin + '/joined');
    await activate(joinedId);
    assert.equal(await status(), 'recording', 'a tab in the recording\'s group keeps it recording');
    assert.deepEqual(await query(joinedId), { armed: true }, 'and is armed');
    // A tab in another window is outside the recording.
    await worker.evaluate(u => chrome.windows.create({ url: u, focused: true }), origin + '/elsewhere'); await sleep(1500);
    const otherId = await tabOf(origin + '/elsewhere');
    await activate(otherId);
    assert.equal(await status(), 'paused', 'activating a tab outside the recording pauses it');
    assert.deepEqual(await query(otherId), { armed: false }, 'a tab outside the recording is not armed');
    await worker.evaluate(t => chrome.tabs.get(t).then(tab => chrome.windows.update(tab.windowId, { focused: true })), tabId);
    await activate(tabId);
    assert.equal(await status(), 'recording', 'coming back to the recorded tab resumes it');
    assert.deepEqual(await query(tabId), { armed: true }, 'and arms it again');
    await ext.evaluate(() => chrome.runtime.sendMessage({ type: 'CANCEL_RECORDING' }));
    assert.equal(await status(),undefined);
    // A local provider can be configured without an API key. The recording
    // review must use the same profile preference as a regular message.
    const gate=await ext.evaluate(async ({origin,id})=>{
      const {sidepanel_connections,ki_contexts:state} =
        await chrome.storage.local.get(['sidepanel_connections','ki_contexts']);
      const modelId='mock/record';
      await chrome.storage.local.set({
        sidepanel_connections:[...sidepanel_connections,{id:'local',label:'Text',apiKey:'',presetId:'local',host:origin+'/local/v1'}],
        sidepanel_last_model_v2:{connectionId:'mock',modelId},
        ki_contexts:{...state,profiles:{...state?.profiles,default:{
          ...state?.profiles?.default,name:'Default',model:{connectionId:'local',modelId}
        }}}
      });
      return chrome.runtime.sendMessage({type:'START_RECORDING',tabId:id});
    },{origin,id:tabId});
    assert.equal(gate.ok,true,JSON.stringify(gate));
    await recorded.bringToFront();
    await recorded.getByRole('button',{name:'go'}).click();
    await waitForStored('recording_session',s=>s?.steps.some(step=>step.type==='click' && step.screenshotRef));
    const stopped=await ext.evaluate(()=>chrome.runtime.sendMessage({type:'STOP_RECORDING'}));
    assert.equal(stopped.ok,true);
    const review=await waitForStored('recording_review',draft=>draft?.status==='ready');
    assert.deepEqual(summaries,[{path:'/local/v1/chat/completions',model:'mock/record',hasImage:true}]);
    assert.equal(review.prompt,'Open the library view');
    console.log('Recording, cancellation, tab changes and profile-selected keyless review passed.');
  } catch (error) {
    const state = await browser?.serviceWorkers()[0]?.evaluate(async () => ({ session: (await chrome.storage.session.get('recording_session')).recording_session, tabs: (await chrome.tabs.query({})).map(t => ({ id: t.id, url: t.url, active: t.active, windowId: t.windowId, groupId: t.groupId })) })).catch(e => e.message);
    console.log(JSON.stringify({ recordArm: 'fail', failures: [error.message], state: { status: state?.session?.status, scope: state?.session?.scope, tabs: state?.session?.tabs, all: state?.tabs } }));
    process.exitCode = 1;
  } finally {
    try { await Promise.race([browser?.close(), sleep(5000)]); } catch {}
    server.close(); fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    process.exit(process.exitCode || 0);
  }
}
main();
