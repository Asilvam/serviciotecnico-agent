const assert = require('node:assert/strict');
const test = require('node:test');
const { createServer } = require('node:net');
const { once } = require('node:events');
const { socketDestination, sendEscpos } = require('../dist/printing/mac-thermal');

test('only selects the default socket queue, ignoring other destinations', () => {
  const listing = 'system default destination: ST\ndevice for Other: socket://other:9100\ndevice for ST: ';
  assert.equal(socketDestination(listing + 'socket://printer:9200').port, '9200');
  for (const uri of ['usb://printer', 'ipp://printer', 'dnssd://printer']) {
    assert.equal(socketDestination(listing + uri), undefined);
  }
  assert.equal(socketDestination('no system default destination'), undefined);
});

test('sends binary ticket once, preserving QR and cut, and reports connection refusal', async () => {
  const ticket = Buffer.from([27,64,29,40,107,255,29,86,65,0]);
  const received = [];
  const server = createServer(client => client.on('data', chunk => received.push(chunk)));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const target = new URL('socket://127.0.0.1:' + server.address().port);
  try {
    await sendEscpos(target, ticket);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
  assert.deepEqual(Buffer.concat(received), ticket);
  await assert.rejects(sendEscpos(target, ticket), {code: 'THERMAL_TCP_FAILED', outcomeUncertain: false});
});

test('macOS status checks the thermal port once without sending bytes', async () => {
  const { readMacPrinterStatus } = require('../dist/printing/mac-thermal');
  let bytes = 0;
  let connections = 0;
  const server = createServer(client => {
    connections++;
    client.on('data', chunk => { bytes += chunk.length; });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const target = new URL('socket://127.0.0.1:' + server.address().port);
  const current = async () => target;
  try {
    assert.equal(await readMacPrinterStatus(undefined), 'unknown');
    assert.equal(await readMacPrinterStatus(target, async () => undefined), 'unknown');
    assert.equal(await readMacPrinterStatus(new URL('socket://other'), current), 'unknown');
    assert.equal(await readMacPrinterStatus(target, async () => { throw Error('CUPS'); }), 'unknown');
    assert.equal(await readMacPrinterStatus(target, current), 'online');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
  assert.equal(connections, 1);
  assert.equal(bytes, 0);
  assert.equal(await readMacPrinterStatus(target, current), 'offline');
});
