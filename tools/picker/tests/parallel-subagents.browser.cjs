// Subagents of one turn run at once, through the real side panel against a
// scripted provider (production build).
// - together: three subagents that each take 2 s start within a second of each
//   other, and the turn takes about 2 s, not 6.
// - same: two subagents each click four times on one tab, at the top and at the
//   bottom of a long page. Every click lands: a click scrolls, measures, then
//   dispatches, and another subagent's scroll in between would spoil it.
// - twotabs: evaluations on different tabs overlap.
// - mixed: an agent call and a browser call in one turn do not overlap.
// - args: through the same wrapper, a tab named by a unique piece of its URL is
//   that tab, a misnamed argument comes back with the call renamed, an
//   ambiguous tab name comes back with the tabs that match, and one that
//   matches nothing with the open tabs.
// In one turn the scheduler runs agent calls together (they declare a shared
// read) and everything else one at a time (`all`); calls on one tab take turns
// in kiPolicyWrap, the wrapper every tool goes through, which also checks each
// call against the tool's schema, since the bundle does not.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require("../../playwright-module.cjs");
const root = path.resolve(__dirname, '../../..'), temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cert-x-parallel-subagents-'));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// Long enough that serial and parallel are far apart, short enough for a quick check.
const HOLD_MS = 2000;
const sub = { wait: [], mixed: [] }, delivered = {}, pageErrors = [];

const text = content => typeof content === 'string' ? content : (content || []).map(part => part.text || '').join('');
const chunk = delta => 'data: ' + JSON.stringify({ id: 'parallel', object: 'chat.completion.chunk', model: 'mock/parallel', choices: [{ index: 0, delta, finish_reason: null }] }) + '\n\n';
const finish = reason => 'data: ' + JSON.stringify({ id: 'parallel', object: 'chat.completion.chunk', model: 'mock/parallel', choices: [{ index: 0, delta: {}, finish_reason: reason }] }) + '\n\ndata: [DONE]\n\n';
const call = (index, id, name, args) => ({ index, id, type: 'function', function: { name, arguments: JSON.stringify(args) } });
// The evaluate tool runs this on a fixture page: it holds for `ms` and records what was in flight.
const probe = (ms, tag) => `(() => { const p = window.probe ??= { inflight: 0, peak: 0, count: 0, spans: [] }; p.inflight++; p.count++; p.peak = Math.max(p.peak, p.inflight); const start = Date.now(); return new Promise(done => setTimeout(() => { p.inflight--; p.spans.push({ start, end: Date.now(), tag: ${JSON.stringify(tag)} }); done(p.peak); }, ${ms})); })()`;
// A long page: the two buttons are never both in view, so each click scrolls first.
const page = name => '<!doctype html><title>' + name + '</title><body style="margin:0"><div style="height:300px"></div><button id="top" onclick="clicks.push(\'top\')">top</button><div style="height:1600px"></div><button id="bottom" onclick="clicks.push(\'bottom\')">bottom</button><div style="height:800px"></div><script>window.clicks = [];</script></body>';
// What each subagent does, one tool call per turn of its own, on the tab its brief names.
const plan = {
  same_a: Array.from({ length: 4 }, () => ['mouse_click', tab => ({ tab, selector: '#top' })]),
  same_b: Array.from({ length: 4 }, () => ['mouse_click', tab => ({ tab, selector: '#bottom' })]),
  diff_a: [['evaluate', tab => ({ tab, code: probe(1000, 'diff_a') })]],
  diff_b: [['evaluate', tab => ({ tab, code: probe(1000, 'diff_b') })]],
};
const overlap = (a, b) => a.start < b.end && b.start < a.end;
// Tool results of the current turn only: the ones after the last user message.
const turnTools = messages => messages.slice(messages.findLastIndex(m => m.role === 'user') + 1).filter(m => m.role === 'tool');

async function subagent(name, res, request) {
  const brief = request.messages.filter(m => m.role === 'user').map(m => text(m.content)).find(u => /SUB-(\w+)/.test(u));
  const tab = Number(brief.match(/tab=(\d+)/)?.[1]), results = turnTools(request.messages);
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  if (plan[name]) {
    if (results.length < plan[name].length) {
      const [tool, args] = plan[name][results.length];
      if (!request.tools.some(offered => offered.function?.name === tool)) throw Error('the subagent is not offered ' + tool);
      return res.end(chunk({ role: 'assistant', tool_calls: [call(0, 'call-' + name + '-' + results.length, tool, args(tab))] }) + finish('tool_calls'));
    }
    // The answer counts failed tool results and quotes the last one.
    const failed = results.filter(m => /<system>ERROR/.test(text(m.content))).length;
    return res.end(chunk({ role: 'assistant', content: 'SUB-OK-' + name + ' failed=' + failed + ' last=' + text(results.at(-1).content).slice(0, 200) }) + finish('stop'));
  }
  // Headers and keep-alive comments while the model works, as OpenRouter sends them.
  res.flushHeaders();
  const started = Date.now();
  for (const end = started + HOLD_MS; Date.now() < end && !res.destroyed;) { res.write(': OPENROUTER PROCESSING\n\n'); await sleep(200); }
  sub[name].push({ started, ended: Date.now() });
  res.end(chunk({ role: 'assistant', content: 'SUB-OK-' + name }) + finish('stop'));
}

function orchestrator(scenario, tabs, request, res) {
  const done = turnTools(request.messages).length;
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  if (!scenario) return res.end(chunk({ role: 'assistant', content: 'Parallel' }) + finish('stop'));
  const agent = (index, id, name, brief = '') => call(index, 'call-' + id, 'agent', { description: 'Parallel ' + name, prompt: 'SUB-' + name + ': answer in one line.' + brief });
  if (scenario === 'setup' && done === 0) return res.end(chunk({ role: 'assistant', tool_calls: [call(0, 'nav-one', 'navigate', { url: ORIGIN + '/one.html', newTab: true })] }) + finish('tool_calls'));
  if (scenario === 'setup' && done === 1) return res.end(chunk({ role: 'assistant', tool_calls: [call(0, 'nav-two', 'navigate', { url: ORIGIN + '/two.html', newTab: true })] }) + finish('tool_calls'));
  if (done === 0) {
    if (scenario === 'together') return res.end(chunk({ role: 'assistant', tool_calls: [agent(0, 'w1', 'wait'), agent(1, 'w2', 'wait'), agent(2, 'w3', 'wait')] }) + finish('tool_calls'));
    if (scenario === 'same') return res.end(chunk({ role: 'assistant', tool_calls: [agent(0, 's1', 'same_a', ' tab=' + tabs[0]), agent(1, 's2', 'same_b', ' tab=' + tabs[0])] }) + finish('tool_calls'));
    if (scenario === 'twotabs') return res.end(chunk({ role: 'assistant', tool_calls: [agent(0, 'd1', 'diff_a', ' tab=' + tabs[0]), agent(1, 'd2', 'diff_b', ' tab=' + tabs[1])] }) + finish('tool_calls'));
    if (scenario === 'mixed') return res.end(chunk({ role: 'assistant', tool_calls: [agent(0, 'm1', 'mixed'), call(1, 'eval-one', 'evaluate', { tab: tabs[0], code: probe(1500, 'main') })] }) + finish('tool_calls'));
    if (scenario === 'args') return res.end(chunk({ role: 'assistant', tool_calls: [call(0, 'named', 'evaluate', { tab: 'one.html', code: '1 + 1' }), call(1, 'renamed', 'evaluate', { expression: '2 + 2' }), call(2, 'ambiguous', 'evaluate', { tab: 'html' }), call(3, 'unmatched', 'evaluate', { tab: 'nomatch.invalid', code: '1 + 1' })] }) + finish('tool_calls'));
  }
  delivered[scenario] = turnTools(request.messages).map(m => text(m.content));
  res.end(chunk({ role: 'assistant', content: 'MAIN-DONE-' + scenario }) + finish('stop'));
}

let ORIGIN;
const provider = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://fixture');
  if (url.pathname.endsWith('/models')) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: 'mock/parallel', name: 'Parallel', context_length: 128000 }] })); }
  const fixture = url.pathname.match(/\/(one|two)\.html$/);
  if (fixture) { res.setHeader('Content-Type', 'text/html'); return res.end(page(fixture[1] + '.html')); }
  if (!url.pathname.endsWith('/chat/completions')) { res.writeHead(404); return res.end(); }
  let body = ''; req.on('data', part => body += part); req.on('end', () => {
    const request = JSON.parse(body), users = request.messages.filter(m => m.role === 'user').map(m => text(m.content));
    const brief = users.find(u => /SUB-(\w+)/.test(u));
    if (brief) return subagent(brief.match(/SUB-(\w+)/)[1], res, request).catch(() => res.destroy());
    // Orchestrator: RUN-<scenario> starts a scripted turn; the next one reports what came back.
    const user = users.findLast(u => /RUN-\w+/.test(u)) || '';
    try { orchestrator(user.match(/RUN-(\w+)/)[1], (user.match(/(\d+)\s+(\d+)/) || []).slice(1).map(Number), request, res); } catch (error) { res.destroy(); }
  });
});

async function main() {
  let browser;
  try {
    await new Promise(resolve => provider.listen(0, '127.0.0.1', resolve));
    ORIGIN = 'http://127.0.0.1:' + provider.address().port;
    browser = await chromium.launchPersistentContext(temp, { headless: true, viewport: { width: 720, height: 1000 }, executablePath: require('../../chromium-path.cjs'), args: ['--disable-extensions-except=' + root, '--load-extension=' + root] });
    const worker = browser.serviceWorkers()[0] || await browser.waitForEvent('serviceworker', { timeout: 15000 });
    const base = 'chrome-extension://' + new URL(worker.url()).host, host = ORIGIN + '/api/v1';
    for (let i = 0; i < 8; i++) {
      await worker.evaluate(h => chrome.storage.local.set({ sidepanel_language: 'en', sidepanel_approval_mode: 'full_access', sidepanel_connections: [{ id: 'mock', label: 'Mock', presetId: 'openrouter', apiKey: 'fixture', host: h }] }), host);
      await sleep(300);
      if ((await worker.evaluate(() => chrome.storage.local.get('sidepanel_connections'))).sidepanel_connections?.length) break;
    }
    const target = await browser.newPage(); await target.goto('about:blank');
    const tabId = await worker.evaluate(() => chrome.tabs.query({}).then(tabs => Math.max(...tabs.map(t => t.id))));
    const panel = await browser.newPage(); panel.on('pageerror', error => pageErrors.push(error.message));
    await panel.goto(base + '/pages/sidepanel.html?tabId=' + tabId);
    await panel.waitForFunction(() => document.querySelector('[aria-label="Profile"]')?.disabled === false);
    const send = async message => {
      const started = Date.now();
      await panel.locator('.wb-editor').first().click();
      await panel.keyboard.type(message);
      await panel.keyboard.press('Enter');
      await panel.getByText('MAIN-DONE-' + message.match(/RUN-(\w+)/)[1], { exact: true }).waitFor({ timeout: 90000 });
      const seconds = (Date.now() - started) / 1000;
      await panel.waitForFunction(() => document.querySelector('[aria-label="Profile"]')?.disabled === false);
      return seconds;
    };

    // The chat opens two tabs of its own, as a session does; the subagents then act on them by tab id.
    await send('RUN-setup');
    const tabs = await worker.evaluate(() => chrome.tabs.query({}).then(all => all.filter(t => /\/(one|two)\.html$/.test(t.url || '')).sort((a, b) => a.url.localeCompare(b.url)).map(t => t.id)));
    assert.equal(tabs.length, 2, 'the chat opened two tabs');
    let pageOne, pageTwo;
    for (let i = 0; i < 25 && !(pageOne && pageTwo); i++) { [pageOne, pageTwo] = [browser.pages().find(p => p.url().endsWith('/one.html')), browser.pages().find(p => p.url().endsWith('/two.html'))]; if (pageOne && pageTwo) break; await sleep(200); }
    assert.ok(pageOne && pageTwo, 'both tabs are reachable');

    sub.wait = [];
    const together = await send('RUN-together');
    assert.equal(sub.wait.length, 3, 'three subagents ran');
    const starts = sub.wait.map(s => s.started), apart = Math.max(...starts) - Math.min(...starts), span = Math.max(...sub.wait.map(s => s.ended)) - Math.min(...starts);
    console.log('together', together.toFixed(1) + 's', 'subagents start ' + apart + 'ms apart, span ' + span + 'ms');
    assert.ok(apart < 1000, 'the three subagents start together: ' + apart + 'ms apart');
    assert.ok(span < HOLD_MS + 2500, 'the turn takes about one subagent, not three: ' + span + 'ms');
    assert.equal(delivered.together.filter(result => /SUB-OK-wait/.test(result)).length, 3, 'every subagent answer reaches the orchestrator');

    await send('RUN-same ' + tabs.join(' '));
    const clicks = await pageOne.evaluate(() => window.clicks);
    console.log('same', 'clicks ' + clicks.join(','), JSON.stringify(delivered.same.map(result => result.slice(0, 60))));
    assert.deepEqual(clicks.sort(), ['bottom', 'bottom', 'bottom', 'bottom', 'top', 'top', 'top', 'top'], 'every click lands on its own button');
    assert.deepEqual(delivered.same.map(result => result.match(/failed=(\d+)/)?.[1]), ['0', '0'], 'no click was spoiled by the other subagent');

    await send('RUN-twotabs ' + tabs.join(' '));
    const one = (await pageOne.evaluate(() => window.probe)).spans.at(-1), two = (await pageTwo.evaluate(() => window.probe)).spans.at(-1);
    console.log('twotabs', JSON.stringify([one, two]));
    assert.ok(overlap(one, two), 'calls on different tabs overlap');

    sub.mixed = [];
    await send('RUN-mixed ' + tabs.join(' '));
    const evaluation = (await pageOne.evaluate(() => window.probe)).spans.at(-1);
    console.log('mixed', JSON.stringify({ subagent: sub.mixed[0], evaluation }));
    assert.equal(sub.mixed.length, 1, 'the subagent ran');
    assert.ok(!overlap(sub.mixed[0], evaluation), 'a browser call in the same turn waits for the subagents');

    await send('RUN-args');
    const [named, renamed, ambiguous] = delivered.args.map(result => JSON.parse(result.slice(result.indexOf("{"))));
    console.log('args', JSON.stringify(delivered.args.map(result => result.slice(0, 150))));
    assert.equal(named.value, 2, 'a tab named by a unique piece of its URL is that tab');
    assert.deepEqual(renamed.example, { code: '2 + 2' }, 'a misnamed argument comes back with the call renamed');
    assert.equal(renamed.problems[0], 'code is required; expression is not an argument of evaluate');
    assert.equal(ambiguous.expected.tabs.length, 2, 'an ambiguous tab name comes back with the tabs that match');
    assert.deepEqual(ambiguous.example, { tab: '<tabId>', code: '<value>' });
    const unmatched = JSON.parse(delivered.args[3].slice(delivered.args[3].indexOf("{")));
    assert.equal(unmatched.problems[0], 'tab "nomatch.invalid" names no open tab');
    assert.ok(['one.html', 'two.html'].every(name => unmatched.expected.tabs.some(tab => tab.url.endsWith('/' + name))), 'a tab name that matches nothing comes back with the open tabs');
    assert.deepEqual(pageErrors, [], 'no page errors');
    console.log('PARALLEL-SUBAGENTS-PASS');
  } catch (error) {
    console.error('PARALLEL-SUBAGENTS-FAIL', error.message);
    console.error('DEBUG', JSON.stringify({ sub, delivered: Object.fromEntries(Object.entries(delivered).map(([k, v]) => [k, v.map(r => r.slice(0, 300))])) }));
    process.exitCode = 1;
  } finally {
    try { await Promise.race([browser?.close(), sleep(5000)]); } catch {}
    provider.close(); fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    process.exit(process.exitCode || 0);
  }
}
main();
