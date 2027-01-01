// Paid live check of the Z.ai provider through the real side panel against
// https://api.z.ai. It is in no suite. The key comes from ZAI_API_KEY or the
// ignored .env.local and is written only to a disposable profile. The browser
// can reach that host and this check's own local page, nothing else.
//   node tools/picker/tests/zai-live.browser.cjs [--dist] [--preset zai|zai-standard] [--model glm-5.3-flash]
// It checks that the picker lists the preset's models, that a turn which must
// read the tab answers from the page, that the context meter knows the window,
// and that an attached picture is described. With --search it also saves Z.ai's
// Web Search MCP server (part of the Coding Plan) and asks something only a
// search can answer; the search must then appear in the timeline as a tool call.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), zlib = require('node:zlib');
const assert = require('node:assert/strict');
const { parseEnv, parseArgs } = require('node:util');
const { chromium } = require('../../playwright-module.cjs');
const root = path.resolve(__dirname, '../../..'), temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cert-x-zai-live-'));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const HEADING = 'violet-ibis-17';

const site = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.end('<!doctype html><title>Zai live check</title><h1>' + HEADING + '</h1><p>A local page for the cert-x Z.ai live check.</p>');
});

// A 256px picture of a red square on white, written without a library.
function redSquarePng() {
  const size = 256, row = Buffer.alloc(1 + size * 3), rows = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) row.set(x > 27 && x < 228 && y > 27 && y < 228 ? [220, 30, 30] : [255, 255, 255], 1 + x * 3);
    rows.push(Buffer.from(row));
  }
  const chunk = (type, data) => {
    const length = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4);
    length.writeUInt32BE(data.length); crc.writeUInt32BE(zlib.crc32(body) >>> 0);
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

async function main() {
  const { values: opts } = parseArgs({ options: { dist: { type: 'boolean' }, preset: { type: 'string', default: 'zai' },
    model: { type: 'string', default: 'glm-5.3-flash' }, search: { type: 'boolean' }, help: { type: 'boolean' } } });
  if (opts.help) return console.log('Paid live check with ZAI_API_KEY. Run node tools/picker/tests/zai-live.browser.cjs [--dist] [--preset zai|zai-standard] [--model glm-5.3-flash] [--search]');
  assert(['zai', 'zai-standard'].includes(opts.preset), 'Unknown preset. See --help');
  const local = path.join(root, '.env.local');
  const key = process.env.ZAI_API_KEY || (fs.existsSync(local) && parseEnv(fs.readFileSync(local, 'utf8')).ZAI_API_KEY);
  assert(key, 'Set ZAI_API_KEY in the environment or ignored .env.local');
  const extension = opts.dist ? path.join(root, 'dist') : root;
  let browser, panel;
  const pageErrors = [], outcome = { preset: opts.preset, model: opts.model, listed: [], states: [], replies: [] };
  try {
    await new Promise(resolve => site.listen(0, '127.0.0.1', resolve));
    browser = await chromium.launchPersistentContext(temp, { headless: true, viewport: { width: 720, height: 1000 },
      executablePath: require('../../chromium-path.cjs'),
      args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension,
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE api.z.ai'] });
    const worker = browser.serviceWorkers()[0] || await browser.waitForEvent('serviceworker', { timeout: 15000 });
    const base = 'chrome-extension://' + new URL(worker.url()).host;
    const connection = { id: 'zai-live', label: 'Z.ai', presetId: opts.preset, apiKey: key, catalogRevision: 'zai-live-1' };
    const search = { id: 'zaisearch', label: 'Z.ai Web Search', url: 'https://api.z.ai/api/mcp/web_search_prime/mcp', token: key };
    for (let i = 0; i < 8; i++) {
      // The key travels as an argument, never inside a script string.
      await worker.evaluate(([c, saved, mcp]) => chrome.storage.local.set({ sidepanel_language: 'en', sidepanel_approval_mode: 'full_access',
        sidepanel_connections: [c], sidepanel_last_model_v2: saved, ...(mcp && { ki_mcp_servers: [mcp] }) }),
      [connection, { connectionId: connection.id, modelId: opts.model }, opts.search ? search : null]);
      await sleep(300);
      if ((await worker.evaluate(() => chrome.storage.local.get('sidepanel_connections'))).sidepanel_connections?.length) break;
    }
    const target = await browser.newPage();
    await target.goto('http://127.0.0.1:' + site.address().port + '/');
    const tabId = await worker.evaluate(() => chrome.tabs.query({}).then(tabs => Math.max(...tabs.map(t => t.id))));
    panel = await browser.newPage();
    panel.on('pageerror', error => pageErrors.push(error.message));
    await panel.goto(base + '/pages/sidepanel.html?tabId=' + tabId);
    const idle = () => panel.waitForFunction(() => document.querySelector('[aria-label="Profile"]')?.disabled === false, null, { timeout: 60000 });
    const send = async text => { await panel.locator('.wb-editor').first().click(); await panel.keyboard.type(text); await panel.keyboard.press('Enter'); };
    await idle();

    await panel.locator('.wb-composer-model .wb-mode-toggle').click();
    await panel.locator('.ki-mm-list .ki-mm-row').first().waitFor({ timeout: 30000 });
    outcome.listed = await panel.locator('.ki-mm-list .ki-mm-row').allInnerTexts();
    await panel.locator('.ki-mm-search').press('Escape');
    const text = outcome.listed.join('\n');
    for (const id of ['glm-5.4', 'glm-5.3-flash', 'glm-5.3']) assert.match(text, new RegExp(id.replace('.', '\\.') + '(?!x)'), 'the picker lists ' + id);
    if (opts.preset === 'zai') {
      assert.equal(outcome.listed.length, 3, 'the Coding Plan lists only the three models that answer');
    } else assert.match(outcome.listed[0], /glm-5\.4(?!x)/, 'the standard endpoint lists its newest model first');

    const live = panel.locator('.wb-composer > .ki-sr-only[role=status]');
    await live.evaluate(el => {
      window.replyStates = [];
      new MutationObserver(() => window.replyStates.push(el.textContent)).observe(el, { subtree: true, characterData: true, childList: true });
    });
    const finished = async () => {
      await panel.waitForFunction(() => {
        const states = window.replyStates, last = states.lastIndexOf('Responding…');
        return last >= 0 && states.slice(last).some(state => state !== 'Responding…');
      }, null, { timeout: 240000 });
      await idle();
      const states = await panel.evaluate(() => window.replyStates.splice(0));
      outcome.states.push(states.at(-1));
      assert.equal(states.at(-1), 'Response complete', JSON.stringify(states));
    };

    await send('What is the main heading of the page open in this tab? Reply with only the heading.');
    await finished();
    outcome.replies.push(await panel.locator('body').innerText());
    assert.match(outcome.replies[0], new RegExp(HEADING), 'the answer came from the page, through a tool');
    assert.equal(await panel.locator('.wb-notice-error').count(), 0, 'no failure notice');
    // The meter is a meter only when the window is known; its label then names the window.
    const meter = panel.locator('.wb-context-indicator[role=meter]');
    await meter.waitFor({ timeout: 10000 });
    outcome.context = await meter.getAttribute('aria-label');
    assert.match(outcome.context, /of 1,000,000/, 'the context meter knows the window');

    await panel.locator('.wb-file-input').setInputFiles({ name: 'square.png', mimeType: 'image/png', buffer: redSquarePng() });
    // The card's remove button is shown on hover only, so wait for the card, not for visibility.
    await panel.locator('.wb-att-carousel').first().waitFor({ state: 'attached', timeout: 30000 });
    await send('What color is the large square in the attached picture? Answer with one word.');
    await finished();
    outcome.replies.push(await panel.locator('body').innerText());
    assert.match(outcome.replies[1], /red/i, 'the picture was read');
    assert.equal(await panel.locator('.wb-notice-error').count(), 0, 'no failure notice');

    if (opts.search) {
      await send('What is the latest LTS version of Node.js right now? Answer in one sentence.');
      await finished();
      outcome.replies.push(await panel.locator('body').innerText());
      assert.match(outcome.replies[2], /web[_ ]search[_ ]prime/i, 'the search ran as a tool call, so it is listed in the timeline');
      assert.match(outcome.replies[2], /\d+\.\d+\.\d+/, 'the answer carries a current version number');
      assert.equal(await panel.locator('.wb-notice-error').count(), 0, 'no failure notice');
    }
    assert.deepEqual(pageErrors, [], 'no page errors');
    console.log('ZAI-LIVE-PASS ' + JSON.stringify({ preset: opts.preset, model: opts.model, listed: outcome.listed.length, context: outcome.context,
      ...(opts.search && { search: outcome.replies[2].slice(-700) }) }));
  } catch (error) {
    console.error('ZAI-LIVE-FAIL ' + error.message);
    const notices = await panel?.locator('.wb-notice-text').allInnerTexts().catch(() => []);
    const composer = await panel?.locator('.wb-composer').first().evaluate(el =>
      [...new Set([...el.querySelectorAll('[class]')].map(e => e.getAttribute('class')))].filter(c => /att|file|image/i.test(c))).catch(() => []);
    console.error('DEBUG ' + JSON.stringify({ listed: outcome.listed, states: outcome.states, notices, pageErrors, composer,
      tail: outcome.replies.at(-1)?.slice(-600) }).replaceAll(key, '[redacted]'));
    process.exitCode = 1;
  } finally {
    await browser?.close();
    site.close();
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    process.exit(process.exitCode || 0);
  }
}
main();
