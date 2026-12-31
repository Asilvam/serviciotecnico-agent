const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:net');
const { once } = require('node:events');
const { resolveWindowsStatus } = require('../dist/printing/windows-printer-status');

test('Windows preserves queue reports and rejects incomplete TCP targets', async () => {
  for (const state of ['online', 'offline', 'unknown']) {
    assert.equal(await resolveWindowsStatus(state + '\r\n'), state);
  }
  for (const output of ['', '{', '{}', '{"host":"","port":9100}', '{"host":"localhost","port":65536}']) {
    assert.equal(await resolveWindowsStatus(output), 'unknown');
  }
});

test('Windows probes only the configured RAW port without sending data', async () => {
  let bytes = 0;
  let connections = 0;
  const server = createServer(socket => {
    connections++;
    socket.on('data', chunk => { bytes += chunk.length; });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const output = JSON.stringify({ host: '127.0.0.1', port: server.address().port });
  try {
    assert.equal(await resolveWindowsStatus(output), 'online');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
  assert.equal(connections, 1);
  assert.equal(bytes, 0);
  assert.equal(await resolveWindowsStatus(output), 'offline');
});
