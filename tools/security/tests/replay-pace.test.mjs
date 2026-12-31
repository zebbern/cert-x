import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPLAY_PACE_AT, replayPaceHint, replayPaceKey } from '../../../src/security/engine/replay-pace.mjs';

test('one input is one key whatever the payload: method, origin, path and parameter names, never values', () => {
  const base = { method: 'POST', url: 'https://shop.example/search?q=a&sort=price', body: 'csrf=1&note=hello' };
  assert.equal(replayPaceKey(base, 'chat'), replayPaceKey({ ...base, url: 'https://shop.example/search?sort=price&q=%27%20OR%201%3D1--', body: 'csrf=2&note=<script>' }, 'chat'));
  assert.notEqual(replayPaceKey(base, 'chat'), replayPaceKey({ ...base, url: 'https://shop.example/search?q=a' }, 'chat'), 'another parameter set is another input');
  assert.notEqual(replayPaceKey(base, 'chat'), replayPaceKey({ ...base, method: 'GET' }, 'chat'));
  assert.notEqual(replayPaceKey(base, 'chat'), replayPaceKey({ ...base, url: 'https://shop.example/results?q=a&sort=price' }, 'chat'));
  assert.notEqual(replayPaceKey(base, 'chat'), replayPaceKey(base, 'other-chat'), 'chats keep their own tally');
  // JSON bodies name their keys; an unparsable body is one input with no field names.
  const json = { method: 'PUT', url: 'https://shop.example/api/cart', body: '{"sku":7,"qty":1}' };
  assert.equal(replayPaceKey(json, 'c'), replayPaceKey({ ...json, body: '{"qty":9,"sku":7}' }, 'c'));
  assert.equal(replayPaceKey({ ...json, body: '{not json' }, 'c'), replayPaceKey({ ...json, body: '{also not' }, 'c'));
});

test(`the ${REPLAY_PACE_AT}rd identical answer is spent; a changed answer starts the count over`, () => {
  const answer = (statusCode, body) => ({ statusCode, body });
  let record;
  for (const [at, response] of [answer(200, 'no results'), answer(200, 'no results'), answer(200, 'no results')].entries()) {
    const step = replayPaceHint(record, response);
    record = step.record;
    assert.equal(step.hint !== null, at === REPLAY_PACE_AT - 1, `hint on answer ${at + 1} only`);
  }
  assert.match(replayPaceHint(record, answer(200, 'no results')).hint, /switch class, or move to the next input/);
  // A different size, a different status, or an error is new information, not repetition.
  for (const response of [answer(200, 'no results at all'), answer(500, 'no results'), undefined]) {
    const step = replayPaceHint(record, response);
    assert.equal(step.record.n, 1);
    assert.equal(step.hint, null);
  }
});
