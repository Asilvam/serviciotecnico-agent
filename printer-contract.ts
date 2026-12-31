export type PrinterProfile = 'thermal_escpos' | 'system_pdf';
export type SystemPaperSize = 'A4' | 'LETTER';
export const MAX_SYSTEM_PDF_BYTES = 750 * 1024;
export const MAX_THERMAL_ESCPOS_BYTES = 128 * 1024;

interface PrintDocumentJob {
  type: 'service_order_ticket';
  jobId: string;
  printerId: string;
  orderId: string;
  orderNumber: string;
  generatedAt: string;
}

export interface EscposPrintTicket extends PrintDocumentJob {
  printerProfile: 'thermal_escpos';
  mimeType: 'application/vnd.escpos';
  bytes: Buffer;
}

export interface PdfPrintTicket extends PrintDocumentJob {
  printerProfile: 'system_pdf';
  paperSize: SystemPaperSize;
  mimeType: 'application/pdf';
  pdf: Buffer;
}

export interface ThermalPdfPrintTicket extends PrintDocumentJob {
  printerProfile: 'thermal_escpos';
  mimeType: 'application/pdf';
  pdf: Buffer;
}

export type PrintTicketSocketPayload = EscposPrintTicket | PdfPrintTicket | ThermalPdfPrintTicket;

export function isValidTicket(
  data: unknown,
  printerId: string,
  platform: NodeJS.Platform,
): data is PrintTicketSocketPayload {
  const ticket = data as Partial<PrintTicketSocketPayload> | null;
  if (!ticket || ticket.type !== 'service_order_ticket' ||
      ticket.printerId !== printerId ||
      typeof ticket.jobId !== 'string' || !ticket.jobId ||
      typeof ticket.orderId !== 'string' || !ticket.orderId ||
      typeof ticket.orderNumber !== 'string' || !ticket.orderNumber) {
    return false;
  }

  if (ticket.mimeType === 'application/vnd.escpos') {
    return ticket.printerProfile === 'thermal_escpos' && (platform === 'win32' || platform === 'darwin') &&
      Buffer.isBuffer(ticket.bytes) && ticket.bytes.length > 0 &&
      ticket.bytes.length <= MAX_THERMAL_ESCPOS_BYTES;
  }

  if (ticket.mimeType !== 'application/pdf' ||
      !Buffer.isBuffer(ticket.pdf) || ticket.pdf.length > MAX_SYSTEM_PDF_BYTES ||
      ticket.pdf.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return false;
  }

  if (ticket.printerProfile === 'system_pdf') {
    return ticket.paperSize === 'LETTER' || ticket.paperSize === 'A4';
  }
  return ticket.printerProfile === 'thermal_escpos' &&
    (platform === 'darwin' || platform === 'linux');
}
