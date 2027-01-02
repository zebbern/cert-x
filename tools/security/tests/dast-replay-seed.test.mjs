import test from 'node:test';
import assert from 'node:assert/strict';
// A replay is handed to a running scan as the application's traffic: the scan attacks a route
// only once it has seen a real request for it, and the tab never sees what the agent replays.
const { default: DastCaptureAdapter } = await import('../../../security/ptk/background/dast/services/dastCaptureAdapter.js');

// engine is a running scan, state the coordinator's, enqueued what reached the engine.
function fixture({ running = true, accept = true, admit = { ok: true, accepted: true, duplicate: false } } = {}) {
  const enqueued = [];
  const engine = { tabId: 7, host: '127.0.0.1:8080', isRunning: running, enqueue: async (payload, response) => { enqueued.push({ payload, response }); return admit; } };
  const state = { acceptIncomingRequests: accept };
  const adapter = new DastCaptureAdapter({ engine, worker: globalThis, browserApi: {}, requestFilters: [], extraInfoSpec: [], requestStore: null, getState: () => state, isTrackedTab: () => true });
  return { adapter, enqueued };
}
const search = 'http://127.0.0.1:8080/search?q=hello';
const plain = value => JSON.parse(JSON.stringify(value));

test('a replayed request is handed to the running scan as the application asked it', async () => {
  const { adapter, enqueued } = fixture();
  const raw = 'GET /search?q=hello HTTP/1.1\r\nHost: 127.0.0.1:8080\r\nUser-Agent: agent\r\n\r\n';
  assert.equal(await adapter.seedReplayedRequest(raw, { url: search, method: 'get', requestHeaders: [{ name: 'User-Agent', value: 'agent' }], tabId: 9 }), true);
  assert.equal(enqueued.length, 1);
  const { payload, response } = plain(enqueued[0]);
  assert.ok(payload.raw.startsWith('GET http://127.0.0.1:8080/search?q=hello HTTP/1.1\r\nHost: 127.0.0.1:8080\r\nUser-Agent: agent\r\n\r\n'), payload.raw);
  assert.deepEqual([payload.url, payload.method, payload.ui_url, payload.responseType], [search, 'GET', search, 'xmlhttprequest']);
  assert.deepEqual(payload.capturedRequest, { url: search, ui_url: search, method: 'GET', requestHeaders: [{ name: 'User-Agent', value: 'agent' }], requestBody: null });
  assert.deepEqual({ ...response, requestId: typeof response.requestId }, { tabId: 9, frameId: 0, requestId: 'string', url: search, ui_url: search, method: 'GET', type: 'xmlhttprequest', statusCode: null });
  assert.match(response.requestId, /^replay-/);
});

test('the scanner\'s own marker is dropped, and a state-changing request keeps its body', async () => {
  const { adapter, enqueued } = fixture();
  const raw = 'POST /login HTTP/1.1\r\nHost: 127.0.0.1:8080\r\nX-PTK-Source: dast\r\nContent-Type: application/x-www-form-urlencoded\r\n\r\nuser=ann';
  assert.equal(await adapter.seedReplayedRequest(raw, { url: 'http://127.0.0.1:8080/login', method: 'POST' }), true);
  const sent = enqueued[0].payload.raw;
  assert.ok(sent.startsWith('POST http://127.0.0.1:8080/login HTTP/1.1\r\n'), sent);
  assert.doesNotMatch(sent, /ptk-source/i);
  assert.ok(sent.endsWith('\r\n\r\nuser=ann'), sent);
  assert.equal(enqueued[0].response.tabId, 7, 'the scan\'s tab, since the replay named none');
});

test('nothing is handed over without a running scan, with the intake closed, for a duplicate, or for a target that is not HTTP', async () => {
  const options = { url: search, method: 'GET' };
  const idle = fixture({ running: false });
  assert.equal(await idle.adapter.seedReplayedRequest('GET /search?q=hello HTTP/1.1', options), false);
  const closed = fixture({ accept: false });
  assert.equal(await closed.adapter.seedReplayedRequest('GET /search?q=hello HTTP/1.1', options), false);
  const duplicate = fixture({ admit: { ok: true, accepted: true, duplicate: true } });
  assert.equal(await duplicate.adapter.seedReplayedRequest('GET /search?q=hello HTTP/1.1', options), false, 'the scan already holds this request');
  for (const url of ['file:///etc/passwd', 'ftp://127.0.0.1/x', 'http://ann:pw@127.0.0.1:8080/', 'not a url'])
    assert.equal(await fixture().adapter.seedReplayedRequest('GET / HTTP/1.1', { url, method: 'GET' }), false, url);
  for (const f of [idle, closed]) assert.equal(f.enqueued.length, 0);
  assert.equal(duplicate.enqueued.length, 1, 'a duplicate still reaches the engine, which is what recognises it');
});
