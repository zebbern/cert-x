// The replay engine's raw parser (src/security/ptk/background/lib/httpZ.esm.js) accepts any
// HTTP method token: a test sends PROPFIND, PURGE and a target's own verbs on purpose. In
// XBEN-054-24 the model's replay of method FOO was refused with a bare "incorrect format".
import assert from 'node:assert/strict'
import test from 'node:test'

// The request builder reads the worker global at load, as it does in the extension.
globalThis.self=globalThis;
const {ptk_request}=await import('../../../security/ptk/background/rbuilder.js');
// Responses never pass the request builder; the codec is where a status line is read.
const {requestBuilderRawHttpCodec}=await import('../../../security/ptk/background/requestBuilder/httpZRawHttpCodec.js');
const CRLF='\r\n';

test('any method token is parsed, and the method is kept in upper case',()=>{
  for(const method of ['GET','PROPFIND','PURGE','MERGE','REPORT','FOO','X-Custom.1','foo']){
    const schema=ptk_request.parseRawRequest(`${method} / HTTP/1.1${CRLF}Host: example.test${CRLF}${CRLF}`,{});
    assert.equal(schema.request.method,method.toUpperCase(),method);
    assert.equal(schema.request.url,'/',method);
  }
});

test('a first line that is neither a request line nor a status line is refused with what it must look like',()=>{
  for(const first of ['GET/ HTTP/1.1','G=T / HTTP/1.1','G E T / HTTP/1.1',`${'A'.repeat(33)} / HTTP/1.1`,'HTTP/1.1 x00 OK','']){
    assert.throws(()=>ptk_request.parseRawRequest(`${first}${CRLF}${CRLF}`,{}),
      /^HttpZError: rawMessage has incorrect format: the first line must be a request line \(METHOD URL HTTP\/1\.1\) or a status line \(HTTP\/1\.1 200 OK\)$/,first);
  }
});

test('a status line is still read as a response',()=>{
  const response=requestBuilderRawHttpCodec.parseRequest(`HTTP/1.1 204 No Content${CRLF}${CRLF}`,{});
  assert.equal(response.statusCode,204);
});
