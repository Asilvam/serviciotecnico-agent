const assert = require('node:assert/strict');
const { access, readFile } = require('node:fs/promises');
const { test } = require('node:test');
const spooler = require('../dist/printing/default-printer.js');
const { printSystemPdf } = require('../dist/printing/system-pdf-printer.js');

test('sends the same PDF bytes and paper size to the spooler and removes the temporary file', async (t) => {
  const pdf = Buffer.from('%PDF-1.3\nDocumento de prueba\n%%EOF', 'utf8');
  let printedFile;
  const send = t.mock.method(spooler, 'sendPdfToDefaultPrinter', async (filename, options) => {
    printedFile = filename;
    assert.deepEqual(await readFile(filename), pdf);
    assert.deepEqual(options, { jobTitle: 'Orden OT-PRUEBA', paperSize: 'LETTER', scale: 'fit' });
  });
  await printSystemPdf({ printerProfile: 'system_pdf', orderNumber: 'OT-PRUEBA', paperSize: 'LETTER', pdf });
  assert.equal(send.mock.callCount(), 1);
  await assert.rejects(access(printedFile), { code: 'ENOENT' });
});

test('sends the prepared thermal PDF at actual size using the configured CUPS media', async (t) => {
  const previousSize = process.env.THERMAL_PAPER_SIZE;
  process.env.THERMAL_PAPER_SIZE = 'Roll80';
  t.after(() => {
    if (previousSize === undefined) delete process.env.THERMAL_PAPER_SIZE;
    else process.env.THERMAL_PAPER_SIZE = previousSize;
  });

  const pdf = Buffer.from('%PDF-1.3\nTicket preparado\n%%EOF', 'utf8');
  const send = t.mock.method(spooler, 'sendPdfToDefaultPrinter', async (filename, options) => {
    assert.deepEqual(await readFile(filename), pdf);
    assert.deepEqual(options, { jobTitle: 'Ticket OT-PRUEBA', paperSize: 'Roll80', scale: 'noscale' });
  });
  await printSystemPdf({ printerProfile: 'thermal_escpos', orderNumber: 'OT-PRUEBA', pdf });
  assert.equal(send.mock.callCount(), 1);
});
