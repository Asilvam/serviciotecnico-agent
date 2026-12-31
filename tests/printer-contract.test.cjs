const assert = require('node:assert/strict');
const test = require('node:test');
const { isValidTicket } = require('../dist/contracts/printer-contract.js');

const job = {
  type: 'service_order_ticket',
  jobId: 'job-1',
  printerId: 'default-printer',
  orderId: 'order-1',
  orderNumber: 'OT-1',
};
const pdf = Buffer.from('%PDF-1.4');

test('accepts prepared thermal bytes in Windows and thermal PDF in CUPS', () => {
  const escpos = {
    ...job,
    printerProfile: 'thermal_escpos',
    mimeType: 'application/vnd.escpos',
    bytes: Buffer.from([0x1b, 0x40]),
  };
  const thermalPdf = {
    ...job,
    printerProfile: 'thermal_escpos',
    mimeType: 'application/pdf',
    pdf,
  };
  assert.equal(isValidTicket(escpos, job.printerId, 'win32'), true);
  assert.equal(isValidTicket(escpos, job.printerId, 'darwin'), true);
  assert.equal(isValidTicket(escpos, job.printerId, 'linux'), false);
  assert.equal(isValidTicket(thermalPdf, job.printerId, 'linux'), true);
  assert.equal(isValidTicket(thermalPdf, job.printerId, 'darwin'), true);
  assert.equal(isValidTicket(thermalPdf, job.printerId, 'win32'), false);
});

test('accepts a Letter PDF and rejects the old thermal text payload', () => {
  const letter = {
    ...job,
    printerProfile: 'system_pdf',
    mimeType: 'application/pdf',
    paperSize: 'LETTER',
    pdf,
  };
  const legacy = {
    ...job,
    printerProfile: 'thermal_escpos',
    mimeType: 'text/plain',
    content: 'Ticket',
  };
  assert.equal(isValidTicket(letter, job.printerId, 'win32'), true);
  assert.equal(isValidTicket(legacy, job.printerId, 'win32'), false);
  assert.equal(isValidTicket(legacy, job.printerId, 'darwin'), false);
});
