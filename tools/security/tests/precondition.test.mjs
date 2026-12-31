import test from 'node:test';
import assert from 'node:assert/strict';
import { precondition } from '../../../security/engine/precondition.mjs';
import { createCandidateWorkflows } from '../../../security/engine/candidates.mjs';

const store = seed => { const data = new Map(Object.entries(structuredClone(seed || {}))); return { getItem: async key => structuredClone(data.get(key) || {}), setItem: async (key, value) => data.set(key, structuredClone(value)) }; };
const key = 'cert_x_investigation:a:source-a';

test('a precondition error is retryable and names the state it found and the one action that changes it', () => {
  const error = precondition('E', { a: 1 }, 'Do X.', { userAction: true });
  assert.ok(error instanceof Error); assert.equal(error.message, 'E');
  assert.equal(error.code, 'precondition_not_met'); assert.equal(error.retryable, true); assert.equal(error.recovery, 'Do X.');
  assert.deepEqual(error.state, { a: 1 }); assert.equal(error.userAction, true);
  assert.equal(precondition('E', {}, 'Do X.').userAction, false);
});

test('candidate work on a run without a native scan names the run and the scan to start instead', async () => {
  const workflows = createCandidateWorkflows({ privateStore: store() }), context = { owner: 'a', sourceRun: { runId: 'source-a', engines: ['SAST'] } };
  await assert.rejects(workflows.invoke('candidate', { action: 'list' }, context, null), error => error.code === 'precondition_not_met' && error.retryable === true && error.state.runId === 'source-a' && error.state.engines[0] === 'SAST' && /Start a DAST or SAST scan/.test(error.recovery) && error.userAction === false);
});

test('what only the user can change is marked as a user action', async () => {
  const saved = { [key]: { owner: 'a', runId: 'source-a', snapshotId: 'snap', scan: { scanId: 'scan-1', analysis: { candidates: [{ id: 'c1' }] } }, suppressed: [], packages: {} } };
  const workflows = createCandidateWorkflows({ privateStore: store(saved) }), context = { owner: 'a', sourceRun: { runId: 'source-a' } };
  await assert.rejects(workflows.invoke('candidate', { action: 'status', jobId: 'job-1' }, context, null), error => error.code === 'precondition_not_met' && error.userAction === true && error.state.localExecutor === 'disconnected' && /turn on local access/.test(error.recovery));
  await assert.rejects(workflows.invoke('candidate', { action: 'draft', candidateId: 'c1', baselineSessionProfileId: 'b', comparisonSessionProfileId: 'c' }, context, null), error => error.code === 'precondition_not_met' && error.userAction === true && error.state.accountReferences === 'unavailable' && /save both accounts/.test(error.recovery));
});
