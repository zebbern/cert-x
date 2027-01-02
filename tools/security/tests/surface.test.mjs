import test from 'node:test';
import assert from 'node:assert/strict';
import { surfaceOfRequest, surfacesOfRequests, surfacesOfInventory } from '../../../security/surface.mjs';

const names = surface => surface?.params.map(param => param.name + ':' + param.in + (param.value ? '=' + param.value : ''));

test('a request is its route with the inputs it carries, whichever encoding carries them', () => {
  const query = surfaceOfRequest({ method: 'get', url: 'https://app.test/api/Orders/12?id=5&sort=asc&id=7' });
  assert.equal(query.method, 'GET'); assert.equal(query.path, '/api/Orders/{n}'); assert.equal(query.origin, 'https://app.test');
  assert.deepEqual(names(query), ['id:query=5', 'sort:query=asc'], 'the first value of a repeated input is the example');
  assert.deepEqual(names(surfaceOfRequest({ method: 'POST', url: 'https://app.test/login', body: 'user=ann&pass=x&csrf_token=abc' })), ['user:body=ann', 'pass:body', 'csrf_token:body'], 'a credential keeps no example value');
  assert.deepEqual(names(surfaceOfRequest({ method: 'PUT', url: 'https://app.test/api/profile', body: '{"id": 5, "role": "admin", "tags": [1], "more": {"a": 1}}' })), ['id:json=5', 'role:json=admin', 'tags:json=[…]', 'more:json={…}']);
  assert.deepEqual(names(surfaceOfRequest({ method: 'POST', url: 'https://app.test/upload', body: '--x\r\nContent-Disposition: form-data; name="file"; filename="a.txt"\r\n\r\nhi\r\n--x\r\nContent-Disposition: form-data; name="kind"\r\n\r\navatar\r\n--x--' })), ['file:body', 'kind:body']);
  assert.deepEqual(names(surfaceOfRequest({ method: 'POST', url: 'https://app.test/soap', body: '<soap:Envelope/>' })), [], 'other bodies are the route itself');
  assert.deepEqual(names(surfaceOfRequest({ url: 'https://app.test/reset?apiKey=abc&session_id=s1&email=ann@test' })), ['apiKey:query', 'session_id:query', 'email:query=ann@test'], 'a word that names a credential hides the value, wherever it stands in the name');
  assert.equal(surfaceOfRequest({ method: 'GET', url: 'https://app.test/orders/3f2a9c1d7e5b4a6f8d0c2e4f6a8b9c1d/items/2e1f4a6b-9c3d-4e5f-8a7b-1c2d3e4f5a6b' }).path, '/orders/{hex}/items/{uuid}');
});

test('a recorded request carries its body as webRequest hands it', () => {
  assert.deepEqual(names(surfaceOfRequest({ url: 'https://app.test/a', method: 'POST', body: { raw: [{ bytes: new TextEncoder().encode('{"a":1}') }] } })), ['a:json=1']);
  assert.deepEqual(names(surfaceOfRequest({ url: 'https://app.test/b', method: 'POST', body: { formData: { q: ['z', 'w'], user: 'ann' } } })), ['q:body=z', 'user:body=ann'], 'form data is one value each, as the wire has it');
  assert.deepEqual(names(surfaceOfRequest({ url: 'https://app.test/c', method: 'POST', body: {} })), []);
  assert.deepEqual(names(surfaceOfRequest({ url: 'https://app.test/d', method: 'POST', body: 'x'.repeat(70000) + '=1' })), [], 'a body over 64 KiB is not read');
});

test('static assets, other schemes and unreadable URLs are no surface', () => {
  for (const request of [{ url: 'https://app.test/logo.png' }, { url: 'https://app.test/app.js?v=3' }, { url: 'https://app.test/f/x', type: 'font' }, { url: 'https://app.test/a', type: 'image' }, { url: 'chrome-extension://abc/x.js' }, { url: 'wss://app.test/ws' }, { url: 'not a url' }]) assert.equal(surfaceOfRequest(request), null, request.url);
  assert.equal(surfaceOfRequest({ url: 'https://app.test/robots.txt' }).path, '/robots.txt');
});

test('a request first seen while the agent ran is the agent\'s; what the application sends is not', () => {
  const requests = [{ url: 'https://app.test/a?x=1', at: 100 }, { url: 'https://app.test/b?x=2', at: 250 }, { url: 'https://app.test/c?x=3', at: 900 }];
  assert.deepEqual(surfacesOfRequests(requests, { within: [200, 300] }).map(surface => surface.path + (surface.agent ? '*' : '')), ['/a', '/b*', '/c']);
  assert.deepEqual(surfacesOfRequests(requests).map(surface => surface.agent), [false, false, false], 'with no window nothing is the agent\'s');
  assert.deepEqual(surfacesOfRequests(requests, { within: [200, 300], agent: [{ method: 'POST', url: 'https://app.test/replay', body: 'k=v' }] }).map(surface => surface.path + (surface.agent ? '*' : '')), ['/a', '/b*', '/c', '/replay*']);
  assert.deepEqual(surfacesOfRequests([{ url: 'https://cdn.test/app.js', at: 250 }], { within: [200, 300] }), []);
});

test('the links and forms a page offers are routes with their inputs', () => {
  const surfaces = surfacesOfInventory({ links: [{ url: 'https://app.test/orders/7', queryKeys: ['page', 'q'] }, { url: 'bad' }], forms: [{ url: 'https://app.test/login', method: 'post', fields: [{ name: 'user', type: 'text' }, { name: 'pass', type: 'password' }] }] });
  assert.deepEqual(surfaces.map(surface => [surface.method + ' ' + surface.path, names(surface)]), [['GET /orders/{n}', ['page:query', 'q:query']], ['POST /login', ['user:body', 'pass:body']]]);
  assert.deepEqual(surfacesOfInventory(null), []);
});
