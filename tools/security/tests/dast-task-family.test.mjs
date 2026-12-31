import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const { dastEngine } = await import('../../../security/ptk/background/dast/dastEngine.js');

const context = {
  _moduleTaxonomy: module => module?.metadata?.taxonomy || {},
  _moduleRuntimeMode: () => 'standard',
};
function family(id, vulnId, tags = [], selectorFamily = 'sqli') {
  const task = { moduleId:id, module:{ id, metadata:{ taxonomy:{ vulnId, tags } }, _selectorFamily:() => selectorFamily } };
  return dastEngine.prototype._taskFamilyKey.call(context, task);
}

test('command injection uses its own scheduler family even when PTK parameter ranking falls back to SQLi', () => {
  assert.equal(family('os_command_injection','command_injection',['command','injection']), 'command');
  assert.equal(family('os_command_injection_blind','command_injection_blind',['command']), 'command');
  assert.equal(family('sql_injection','sql_injection',['sql']), 'sqli');
  assert.equal(family('xss','reflected_xss',['xss'],'xss'), 'xss');
  assert.equal(dastEngine.prototype._familyConcurrencyQuota('command'), 2);
  assert.equal(dastEngine.prototype._familyConcurrencyQuota('sqli'), 1);
});

test('Thorough gives a newly ready request-module group one representative turn before deep repeats', () => {
  const engine = Object.create(dastEngine.prototype);
  engine.settings = { schedulerBreadthFirst:true };
  engine._taskQueueGroupPriority = new Map([['repeated-xss',700],['new-command',0]]);
  engine._taskGroupDispatchCounts = new Map([['repeated-xss',1]]);
  engine._taskReadyGroups = ['repeated-xss'];
  engine._insertReadyGroup('new-command');
  assert.deepEqual(engine._taskReadyGroups,['new-command','repeated-xss']);
  engine.settings.schedulerBreadthFirst = false;
  engine._taskReadyGroups = ['repeated-xss'];
  engine._insertReadyGroup('new-command');
  assert.deepEqual(engine._taskReadyGroups,['repeated-xss','new-command'],'PTK defaults preserve priority ordering');
});

function queuedGroups(engine, groups) {
  engine._taskQueueGroups = new Map(Object.entries(groups).map(([key, methods]) => [key, methods.map(method => ({ planId:key, payload:{ request:{ method } } }))]));
}
test('a state-changing probe waits behind every read probe whatever its priority', () => {
  const engine = Object.create(dastEngine.prototype);
  engine._taskQueueGroupPriority = new Map([['login-post',2200],['profile-put',700],['search-get',-400]]);
  queuedGroups(engine, {'login-post':['POST'],'profile-put':['PUT'],'search-get':['GET']});
  engine._taskReadyGroups = ['login-post'];
  engine._insertReadyGroup('search-get');
  assert.deepEqual(engine._taskReadyGroups,['search-get','login-post'],'a low-priority read goes before a high-priority write');
  engine._insertReadyGroup('profile-put');
  assert.deepEqual(engine._taskReadyGroups,['search-get','login-post','profile-put'],'writes keep their own priority order');
  engine.settings = { schedulerBreadthFirst:true };
  engine._taskGroupDispatchCounts = new Map([['search-get',1]]);
  engine._taskReadyGroups = ['profile-put'];
  engine._insertReadyGroup('search-get');
  assert.deepEqual(engine._taskReadyGroups,['search-get','profile-put'],'the breadth-first bonus cannot lift a write above a read');
  assert.equal(engine._writeTaskQueue(),2);
});
test('a task changes state by its own request method or its plan’s, and GET, HEAD and OPTIONS never do', () => {
  const engine = Object.create(dastEngine.prototype);
  engine._activePlans = new Map([['plan-1',{ original:{ request:{ method:'patch' } } }]]);
  for (const method of ['GET','HEAD','OPTIONS']) assert.equal(engine._isStateChangingTask({ payload:{ request:{ method } } }),false,method);
  for (const method of ['POST','PUT','PATCH','DELETE']) assert.equal(engine._isStateChangingTask({ payload:{ request:{ method } } }),true,method);
  assert.equal(engine._isStateChangingTask({ planId:'plan-1' }),true,'the plan’s request speaks when the task carries none');
  assert.equal(engine._isStateChangingTask({ planId:'missing' }),false,'an unknown method defers nothing');
});
test('a state-changing probe also waits for captured requests that are not planned yet', () => {
  const engine = Object.create(dastEngine.prototype);
  const task = (planId, method, url) => ({ planId, moduleId:'xss', moduleAsync:true, payload:{ request:{ method, url } } });
  const ready = (key, items) => {
    engine._taskQueueGroups = new Map([[key, items]]); engine._taskQueueLength = items.length;
    engine._taskQueueGroupPriority = new Map([[key, 0]]); engine._taskReadyGroups = [key]; engine._taskReadyGroupSet = new Set([key]);
  };
  engine._activePlans = new Map([['p1', { id:'p1' }], ['p2', { id:'p2' }]]); engine._moduleLocks = new Set(); engine._planLocks = new Set();
  const write = task('p1', 'POST', 'https://fixture.test/submit');
  ready('submit', [write]); engine._requestQueue = { size: () => 1 };
  assert.equal(engine._dequeueRunnableTaskInternal(true), null, 'a queued write yields while a captured request is unplanned');
  assert.deepEqual(engine._taskReadyGroups, ['submit'], 'and its group stays ready');
  engine._requestQueue = { size: () => 0 }; engine._plansBuilding = 1;
  assert.equal(engine._dequeueRunnableTaskInternal(true), null, 'a plan still being built counts the same way');
  engine._plansBuilding = 0;
  assert.equal(engine._dequeueRunnableTaskInternal(true), write, 'with nothing left to plan, the write goes');
  const read = task('p2', 'GET', 'https://fixture.test/search');
  ready('search', [read]); engine._requestQueue = { size: () => 1 };
  assert.equal(engine._dequeueRunnableTaskInternal(true), read, 'a read never waits for the planner');
});
