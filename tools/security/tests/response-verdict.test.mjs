import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self = globalThis;
const { responseVerdict } = await import('../../../security/engine/response-verdict.mjs');
const { dastEngine } = await import('../../../security/ptk/background/dast/dastEngine.js');
const { actionableCoverage } = await import('../../../security/engine/coverage.mjs');

const header = (name, value) => ({ name, value });
const datadome = { statusCode: 403, headers: [header('Set-Cookie', 'datadome=abc; Path=/; HttpOnly')], body: '<html>DataDome captcha</html>' };

test('a bot defense with a blocking status is a challenge that names the defense; on a served page it only names it', () => {
  const verdict = responseVerdict(datadome);
  assert.deepEqual(verdict, { status: 'challenge', waf: 'DataDome', hint: verdict.hint });
  assert.match(verdict.hint, /DataDome answered with a challenge.*withSession:true/);
  assert.deepEqual(responseVerdict({ ...datadome, statusCode: 200 }), { status: 'ok', waf: 'DataDome' }, 'the DataDome tag on a served page is not a block');
  assert.equal(responseVerdict({ statusCode: 403, headers: [header('cf-mitigated', 'challenge')], body: '' }).waf, 'Cloudflare');
  assert.equal(responseVerdict({ statusCode: 403, headers: [], body: 'Press & Hold to confirm you are a human' }).waf, 'PerimeterX (HUMAN)');
  assert.equal(responseVerdict({ statusCode: 200, headers: [header('cf-mitigated', 'challenge')], body: '' }).status, 'challenge', 'a challenge header counts on any status');
  assert.deepEqual(responseVerdict({ statusCode: 200, headers: [header('Set-Cookie', '_abck=xyz~-1~Y; Path=/, bm_sz=1; Path=/')], body: '<html>ok</html>' }), { status: 'ok', waf: 'Akamai Bot Manager' });
});

test('status verdicts that no retry of the same request changes', () => {
  assert.equal(responseVerdict({ statusCode: 429, headers: [], body: '' }).status, 'rate_limited');
  assert.equal(responseVerdict({ statusCode: 401, headers: [], body: '' }).status, 'auth_required');
  assert.equal(responseVerdict({ statusCode: 403, headers: [], body: 'Forbidden' }).status, 'blocked');
  assert.equal(responseVerdict({ statusCode: 404, headers: [], body: '' }).status, 'not_found');
  assert.deepEqual(responseVerdict({ statusCode: 200, headers: [header('Content-Type', 'text/html')], body: 'hello' }), { status: 'ok' });
  assert.equal(responseVerdict({ statusCode: 403, headers: { 'set-cookie': 'datadome=1; Path=/, other=2' }, body: 'x' }).waf, 'DataDome', 'header objects are read too');
  assert.equal(responseVerdict({ statusCode: 403, headers: [header('Set-Cookie', 'session=1; Path=/')], body: 'Forbidden' }).status, 'blocked', 'an ordinary cookie names no defense');
  assert.equal(responseVerdict().status, 'ok', 'no response is no verdict');
});

test('a redirect the request was told not to follow is the answer itself, with where it points', () => {
  const verdict = responseVerdict({ statusCode: 302, unfollowed: true, headers: [header('Location', '/dashboard'), header('Set-Cookie', 'session=abc; Path=/; HttpOnly')], body: '' });
  assert.deepEqual(verdict, { status: 'unfollowed_redirect', location: '/dashboard', hint: verdict.hint });
  assert.match(verdict.hint, /follow_redirect:true to follow it/);
  assert.equal(responseVerdict({ statusCode: 302, headers: [header('Location', '/dashboard')] }).status, 'ok', 'a redirect on the way to a followed answer is no verdict of its own');
});

test('the DAST engine counts the probes a bot defense answered and names the defense', () => {
  const engine = Object.create(dastEngine.prototype);
  Object.assign(engine, { _buildAttackClassification: () => ({}), _resolveAttackPtkMeta: () => ({}), _compactRequestForStorage: () => null, _compactResponseForStorage: response => response,
    scanStats: {}, activeCount: 0, settings: {}, inProgress: false, isRunning: false, _taskQueueCount: () => 0, _captureProgressSnapshot: () => ({}), _pendingHtmlLinkDiscoveryCount: () => 0, _writeTaskQueue: () => 0, _appendRuntimeEvent() {} });
  const record = { attacks: [] };
  const blocked = engine._attachAttackToRecord(record, { success: false, response: { ...datadome } });
  const served = engine._attachAttackToRecord(record, { success: false, response: { statusCode: 200, headers: [], body: 'ok' } });
  assert.equal(blocked.verdict, 'challenge'); assert.equal(served.verdict, undefined);
  assert.equal(record.attacks.length, 2);
  const progress = engine._buildProgressSnapshot();
  assert.equal(progress.botDefenseBlocks, 1); assert.deepEqual(progress.botDefenses, ['DataDome']);
});

test('a scan whose probes a bot defense answered reports a coverage gap, not a clean result', () => {
  const gap = actionableCoverage({ dast: { botDefenseBlocks: 12, botDefenses: ['DataDome'] } }, { state: 'completed' }).actionableGaps.find(item => item.code === 'probes_blocked_by_bot_defense');
  assert.ok(gap); assert.equal(gap.sampledOccurrences, 1); assert.deepEqual(gap.examples, [{ blocked: 12 }]);
  assert.match(gap.recovery.instruction, /DataDome answered these probes with a challenge.*withSession:true/);
  assert.equal(actionableCoverage({ dast: { botDefenseBlocks: 0, botDefenses: [] } }, { state: 'completed' }).actionableGaps.some(item => item.code === 'probes_blocked_by_bot_defense'), false);
});
