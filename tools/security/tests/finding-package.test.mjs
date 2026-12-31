import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFindingPackage, findingPackageSummary, verifyFinding } from '../../../security/engine/finding-package.mjs';
import { ReportDraftBuilder } from '../../../security/ptk/background/bugbounty/reportDraftBuilder.js';
import { EvidencePackageStore } from '../../../security/ptk/background/bugbounty/evidencePackageStore.js';

const replay = (runId, url, response, request = {}) => ({ runId, request: { method: 'GET', url, ...request }, response });
const proof = [
  replay('r1', 'https://api.example.test/users/42/orders?limit=2', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', headers: [{ name: 'Content-Type', value: 'application/json' }], body: '[{"id":1}]' },
    { method: 'GET', headers: [{ name: 'Host', value: 'api.example.test' }, { name: 'Cookie', value: 'sid=[session cookie]' }, { name: 'Accept', value: 'application/json' }] }),
  replay('r2', 'https://api.example.test/orders', { statusCode: 201, statusLine: 'HTTP/1.1 201 Created', headers: [], body: '{"ok":true}', redirected: false },
    { method: 'POST', headers: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Content-Length', value: '18' }], body: { contentType: 'application/json', text: '{"item":"it\'s"}' } }),
];
const invariant = { given: 'an anonymous session', demonstrated: 'a write to another user\'s order', boundary: 'the ownership check on order ids', effect: 'a 201 with the new order' };
const sentence = 'Given an anonymous session, I demonstrated a write to another user\'s order across the ownership check on order ids, producing a 201 with the new order.';
const discipline = { counterevidence: 'The write may be meant for anonymous carts; the order table shows a guest flag.', confidence: 'medium', confidenceRationale: 'Impact on real accounts is not shown.' };

test('a finding package is stated with its invariant and proven by its replays, in order', () => {
  const pkg = buildFindingPackage({ proof: { steps: proof }, invariant, expect: { status: 201 }, title: '  ', notes: 'restored afterwards', scanId: 'scan-1', host: 'api.example.test', ...discipline });
  assert.equal(pkg.kind, 'finding');
  assert.equal(pkg.title, sentence, 'A blank title falls back to the invariant sentence');
  assert.equal(pkg.summary, sentence);
  assert.equal(pkg.scanId, 'scan-1');
  assert.match(pkg.routeKey, /^api\.example\.test\|GET\|/);
  assert.deepEqual(pkg.sourceEvidence, { provenance: 'agent_replays', replayRunIds: ['r1', 'r2'], controlRunIds: [] });
  assert.deepEqual(pkg.reproductionSteps, ['GET https://api.example.test/users/42/orders?limit=2 returned HTTP/1.1 200 OK', 'POST https://api.example.test/orders returned HTTP/1.1 201 Created']);
  assert.equal(pkg.steps.length, 2);
  assert.equal(pkg.steps[0].request.headers[1].value, 'sid=[session cookie]', 'Evidence is carried as retained, credentials already redacted');
  assert.equal(pkg.counterevidence, discipline.counterevidence); assert.equal(pkg.confidence, 'medium'); assert.equal(pkg.confidenceRationale, discipline.confidenceRationale);
});

test('the replay script repeats each request exactly, quoting for a POSIX shell, and lets curl derive what it derives', () => {
  const lines = buildFindingPackage({ proof: { steps: proof }, invariant }).replayScript.split('\n\n');
  assert.equal(lines[0], `curl -sS -i -H 'Cookie: sid=[session cookie]' -H 'Accept: application/json' 'https://api.example.test/users/42/orders?limit=2'`);
  assert.equal(lines[1], `curl -sS -i -X POST -H 'Content-Type: application/json' --data-raw '{"item":"it'\\''s"}' 'https://api.example.test/orders'`);
  assert.ok(!/\b(Host|Content-Length):/.test(lines.join('\n')));
  const followed = buildFindingPackage({ proof: { steps: [{ runId: 'r3', request: { method: 'GET', url: 'https://api.example.test/a' }, response: { statusLine: 'HTTP/1.1 200 OK', redirected: true } }] }, invariant }).replayScript;
  assert.equal(followed, `curl -sS -i -L 'https://api.example.test/a'`);
});

test('verified only when the proving replay shows the effect and every control replay does not', () => {
  const admin = replay('p', 'https://api.example.test/me?as=admin', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: '{"role":"Admin"}' });
  const user = replay('c', 'https://api.example.test/me', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: '{"role":"user"}' });
  const expect = { contains: '"role":"admin"' };
  const verified = verifyFinding({ steps: [admin], controls: [user], expect });
  assert.equal(verified.status, 'verified', 'matched without case');
  assert.deepEqual(verified.checks.map(check => [check.name, check.passed]), [['effect', true], ['control_without_effect', true]]);
  assert.equal(verifyFinding({ steps: [admin], expect }).status, 'unverified', 'no control, no verification');
  assert.equal(verifyFinding({ steps: [admin], controls: [user, replay('c2', 'https://api.example.test/me?as=admin', { statusCode: 200, body: '{"role":"admin"}', statusLine: 'HTTP/1.1 200 OK' })], expect }).status, 'refuted', 'one control that shows the effect refutes the finding');
  assert.equal(verifyFinding({ steps: [user], controls: [user], expect }).status, 'refuted', 'the proving replay itself must show the effect');
  const baseline = verifyFinding({ steps: [admin], controls: [user], expect, control: { contains: '"role":' } });
  assert.equal(baseline.status, 'verified');
  assert.equal(verifyFinding({ steps: [admin], controls: [user], expect, control: { contains: 'guest' } }).status, 'refuted', 'a baseline the control does not show fails its check');
});

test('a status alone is a condition, and expect.step selects which proving replay carries the effect', () => {
  const created = replay('p', 'https://api.example.test/orders', { statusCode: 201, statusLine: 'HTTP/1.1 201 Created', body: '' }, { method: 'POST' });
  const refused = replay('c', 'https://api.example.test/orders', { statusCode: 403, statusLine: 'HTTP/1.1 403 Forbidden', body: '' }, { method: 'POST' });
  assert.equal(verifyFinding({ steps: [created], controls: [refused], expect: { status: 201 } }).status, 'verified');
  assert.equal(verifyFinding({ steps: [created], controls: [{ ...refused, response: { ...refused.response, statusCode: 201 } }], expect: { status: 201 } }).status, 'refuted', 'a control with the same status does not discriminate');
  const early = verifyFinding({ steps: [replay('a', 'https://api.example.test/first', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: 'token=abc' }), replay('b', 'https://api.example.test/second', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: 'nothing' })], controls: [], expect: { step: 0, contains: 'token=' } });
  assert.equal(early.status, 'unverified'); assert.equal(early.checks[0].passed, true);
  const late = verifyFinding({ steps: [replay('a', 'https://api.example.test/first', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: 'token=abc' }), replay('b', 'https://api.example.test/second', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: 'nothing' })], controls: [], expect: { contains: 'token=' } });
  assert.equal(late.checks[0].passed, false, 'the last replay is the default');
});

test('a summary lists proving and control steps by method, URL and status without bodies or the script', () => {
  const admin = replay('p', 'https://api.example.test/me?as=admin', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: '{"role":"admin"}' }), user = replay('c', 'https://api.example.test/me', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: '{"role":"user"}' });
  const summary = findingPackageSummary(buildFindingPackage({ proof: { steps: [admin], controls: [user] }, invariant, expect: { contains: '"role":"admin"' } }));
  assert.equal(summary.stepCount, 1);
  assert.ok(!('replayScript' in summary));
  assert.deepEqual(summary.steps, [{ runId: 'p', method: 'GET', url: 'https://api.example.test/me?as=admin', statusLine: 'HTTP/1.1 200 OK' }]);
  assert.deepEqual(summary.controls, [{ runId: 'c', method: 'GET', url: 'https://api.example.test/me', statusLine: 'HTTP/1.1 200 OK' }]);
  assert.equal(summary.verification.status, 'verified');
});

test('the report draft carries the invariant, the verification with its checks, the steps, the script and each exchange', () => {
  const admin = replay('p', 'https://api.example.test/me?as=admin', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: '{"role":"admin"}' }), user = replay('c', 'https://api.example.test/me', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: '{"role":"user"}' });
  const draft = new ReportDraftBuilder().build({ evidencePackage: buildFindingPackage({ proof: { steps: [admin], controls: [user] }, invariant, expect: { contains: '"role":"admin"' }, title: 'Role from a query flag', notes: 'No state was changed.', ...discipline }) });
  assert.equal(draft.title, 'Role from a query flag');
  assert.equal(draft.summary, sentence);
  assert.equal(draft.verification.status, 'verified'); assert.equal(draft.counterevidence, discipline.counterevidence);
  for (const text of ['## Verification', 'Verified: a proving replay shows the effect', '- passed effect: GET https://api.example.test/me?as=admin answered HTTP/1.1 200 OK', '- passed control_without_effect: GET https://api.example.test/me answered HTTP/1.1 200 OK',
    '### Control replays without the attack input', '#### Control 1. `GET https://api.example.test/me`', '{"role":"user"}', '## Reproduction steps', '1. GET https://api.example.test/me?as=admin returned HTTP/1.1 200 OK', '## Counterevidence', discipline.counterevidence,
    '## Confidence', 'medium: Impact on real accounts is not shown.', 'No state was changed.']) assert.ok(draft.markdown.includes(text), text);
  const refuted = new ReportDraftBuilder().build({ evidencePackage: buildFindingPackage({ proof: { steps: [user], controls: [user] }, invariant, expect: { contains: '"role":"admin"' } }) });
  assert.ok(refuted.markdown.includes('Refuted: a verification check failed')); assert.ok(refuted.markdown.includes('- FAILED effect:'));
  assert.ok(new ReportDraftBuilder().build({ evidencePackage: buildFindingPackage({ proof: { steps: [admin] }, invariant, expect: { contains: '"role":"admin"' } }) }).markdown.includes('Unverified: no control replay without the attack input was supplied.'));
});

test('a long body is cut in the draft and said to be complete in the JSON export', () => {
  const long = 'x'.repeat(9000);
  const draft = new ReportDraftBuilder().build({ evidencePackage: buildFindingPackage({ proof: { steps: [{ runId: 'r4', request: { method: 'GET', url: 'https://api.example.test/page' }, response: { statusLine: 'HTTP/1.1 200 OK', body: long } }] }, invariant }) });
  assert.ok(draft.markdown.includes('[truncated 1000 characters; full body in the JSON export]'));
});

test('the package store keeps the verification, the controls and the discipline fields', async () => {
  let stored = {};
  const store = new EvidencePackageStore({ storage: { getItem: async () => stored, setItem: async (key, value) => { stored = structuredClone(value); } } });
  const user = replay('c', 'https://api.example.test/me', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: '{"role":"user"}' });
  const pkg = buildFindingPackage({ proof: { steps: [replay('p', 'https://api.example.test/me?as=admin', { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', body: '{"role":"admin"}' })], controls: [user] }, invariant, expect: { contains: '"role":"admin"' }, control: { contains: '"role":' }, title: 'Kept', ...discipline });
  const saved = await store.save(pkg);
  assert.equal(saved.kind, 'finding');
  assert.deepEqual(saved.invariant, invariant);
  assert.equal(saved.steps.length, 1); assert.equal(saved.controls.length, 1);
  assert.equal(saved.replayScript, pkg.replayScript);
  assert.equal(saved.verification.status, 'verified'); assert.deepEqual(saved.expect, { contains: '"role":"admin"' }); assert.deepEqual(saved.control, { contains: '"role":' });
  assert.equal(saved.confidence, 'medium'); assert.equal(saved.counterevidence, discipline.counterevidence);
  assert.deepEqual((await store.list({})).map(entry => [entry.kind, entry.steps.length, entry.title]), [['finding', 1, 'Kept']]);
});
