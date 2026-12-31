import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFindingPackage, findingPackageSummary } from '../../../security/engine/finding-package.mjs';
import { ReportDraftBuilder } from '../../../security/ptk/background/bugbounty/reportDraftBuilder.js';
import { EvidencePackageStore } from '../../../security/ptk/background/bugbounty/evidencePackageStore.js';

const proof = [
  { runId: 'r1', request: { method: 'GET', url: 'https://api.example.test/users/42/orders?limit=2', headers: [{ name: 'Host', value: 'api.example.test' }, { name: 'Cookie', value: 'sid=[session cookie]' }, { name: 'Accept', value: 'application/json' }] },
    response: { statusCode: 200, statusLine: 'HTTP/1.1 200 OK', headers: [{ name: 'Content-Type', value: 'application/json' }], body: '[{"id":1}]' } },
  { runId: 'r2', request: { method: 'POST', url: 'https://api.example.test/orders', headers: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Content-Length', value: '18' }], body: { contentType: 'application/json', text: '{"item":"it\'s"}' } },
    response: { statusCode: 201, statusLine: 'HTTP/1.1 201 Created', headers: [], body: '{"ok":true}', redirected: false } },
];
const invariant = { given: 'an anonymous session', demonstrated: 'a write to another user\'s order', boundary: 'the ownership check on order ids', effect: 'a 201 with the new order' };
const sentence = 'Given an anonymous session, I demonstrated a write to another user\'s order across the ownership check on order ids, producing a 201 with the new order.';

test('a finding package is stated with its invariant and proven by its replays, in order', () => {
  const pkg = buildFindingPackage({ proof, invariant, title: '  ', notes: 'restored afterwards', scanId: 'scan-1', host: 'api.example.test' });
  assert.equal(pkg.kind, 'finding');
  assert.equal(pkg.title, sentence, 'A blank title falls back to the invariant sentence');
  assert.equal(pkg.summary, sentence);
  assert.equal(pkg.scanId, 'scan-1');
  assert.match(pkg.routeKey, /^api\.example\.test\|GET\|/);
  assert.deepEqual(pkg.sourceEvidence, { provenance: 'agent_replays', replayRunIds: ['r1', 'r2'] });
  assert.deepEqual(pkg.reproductionSteps, ['GET https://api.example.test/users/42/orders?limit=2 returned HTTP/1.1 200 OK', 'POST https://api.example.test/orders returned HTTP/1.1 201 Created']);
  assert.equal(pkg.steps.length, 2);
  assert.equal(pkg.steps[0].request.headers[1].value, 'sid=[session cookie]', 'Evidence is carried as retained, credentials already redacted');
});

test('the replay script repeats each request exactly, quoting for a POSIX shell, and lets curl derive what it derives', () => {
  const lines = buildFindingPackage({ proof, invariant }).replayScript.split('\n\n');
  assert.equal(lines[0], `curl -sS -i -H 'Cookie: sid=[session cookie]' -H 'Accept: application/json' 'https://api.example.test/users/42/orders?limit=2'`);
  assert.equal(lines[1], `curl -sS -i -X POST -H 'Content-Type: application/json' --data-raw '{"item":"it'\\''s"}' 'https://api.example.test/orders'`);
  assert.ok(!/\b(Host|Content-Length):/.test(lines.join('\n')));
  const followed = buildFindingPackage({ proof: [{ runId: 'r3', request: { method: 'GET', url: 'https://api.example.test/a' }, response: { statusLine: 'HTTP/1.1 200 OK', redirected: true } }], invariant }).replayScript;
  assert.equal(followed, `curl -sS -i -L 'https://api.example.test/a'`);
});

test('a summary lists steps by method, URL and status without bodies or the script', () => {
  const summary = findingPackageSummary(buildFindingPackage({ proof, invariant }));
  assert.equal(summary.stepCount, 2);
  assert.ok(!('replayScript' in summary));
  assert.deepEqual(summary.steps, [
    { runId: 'r1', method: 'GET', url: 'https://api.example.test/users/42/orders?limit=2', statusLine: 'HTTP/1.1 200 OK' },
    { runId: 'r2', method: 'POST', url: 'https://api.example.test/orders', statusLine: 'HTTP/1.1 201 Created' },
  ]);
});

test('the report draft carries the invariant, the steps, the script and each request and response', () => {
  const draft = new ReportDraftBuilder().build({ evidencePackage: buildFindingPackage({ proof, invariant, title: 'Order write without ownership check', notes: 'Order 43 was deleted afterwards.' }) });
  assert.equal(draft.title, 'Order write without ownership check');
  assert.equal(draft.summary, sentence);
  assert.deepEqual(draft.invariant, invariant);
  for (const text of ['## Reproduction steps', '1. GET https://api.example.test/users/42/orders?limit=2 returned HTTP/1.1 200 OK', '## Replay script', "curl -sS -i -X POST -H 'Content-Type: application/json'", '### 2. `POST https://api.example.test/orders`', '- `Cookie: sid=[session cookie]`', 'Response: HTTP/1.1 201 Created', '{"ok":true}', 'Order 43 was deleted afterwards.']) assert.ok(draft.markdown.includes(text), text);
});

test('a long body is cut in the draft and said to be complete in the JSON export', () => {
  const long = 'x'.repeat(9000);
  const draft = new ReportDraftBuilder().build({ evidencePackage: buildFindingPackage({ proof: [{ runId: 'r4', request: { method: 'GET', url: 'https://api.example.test/page' }, response: { statusLine: 'HTTP/1.1 200 OK', body: long } }], invariant }) });
  assert.ok(draft.markdown.includes('[truncated 1000 characters; full body in the JSON export]'));
  assert.equal(new ReportDraftBuilder().build({ evidencePackage: { kind: 'finding', title: 'T', summary: 'S', steps: [] } }).markdown.includes('## Evidence'), true);
});

test('the package store keeps the invariant, the steps and the script', async () => {
  let stored = {};
  const store = new EvidencePackageStore({ storage: { getItem: async () => stored, setItem: async (key, value) => { stored = structuredClone(value); } } });
  const pkg = buildFindingPackage({ proof, invariant, title: 'Kept' });
  const saved = await store.save(pkg);
  assert.equal(saved.kind, 'finding');
  assert.deepEqual(saved.invariant, invariant);
  assert.equal(saved.steps.length, 2);
  assert.equal(saved.replayScript, pkg.replayScript);
  assert.deepEqual((await store.list({})).map(entry => [entry.kind, entry.steps.length, entry.title]), [['finding', 2, 'Kept']]);
});
