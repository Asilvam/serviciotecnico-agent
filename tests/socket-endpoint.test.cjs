const assert = require('node:assert/strict');
const { test } = require('node:test');
const { io } = require('socket.io-client');
const { socketEndpoint } = require('../dist/connection/socket-endpoint.js');

for (const [url, origin, path] of [
  ['http://localhost:3500', 'http://localhost:3500', '/socket.io'],
  ['https://api-st.serviciosasm.cl/', 'https://api-st.serviciosasm.cl', '/socket.io'],
  ['https://luzinterior.org/api-st-v2', 'https://luzinterior.org', '/api-st-v2/socket.io'],
  ['https://luzinterior.org/api-st-v2/', 'https://luzinterior.org', '/api-st-v2/socket.io'],
  ['https://example.org:8443/st/api/', 'https://example.org:8443', '/st/api/socket.io'],
]) {
  test(`uses the root namespace and correct transport for ${url}`, () => {
    const endpoint = socketEndpoint(url);
    assert.deepEqual(endpoint, { origin, path });
    const socket = io(endpoint.origin, { path: endpoint.path, autoConnect: false, forceNew: true });
    assert.equal(socket.nsp, '/');
    assert.equal(socket.io.opts.path, path);
    socket.close();
  });
}

test('rejects malformed URLs and unsupported protocols', () => {
  assert.throws(() => socketEndpoint('not a URL'));
  assert.throws(() => socketEndpoint('file:///tmp/api'));
});
