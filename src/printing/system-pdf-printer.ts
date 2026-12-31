import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sendPdfToDefaultPrinter } from './default-printer';
import type { PdfPrintTicket, ThermalPdfPrintTicket } from '../contracts/printer-contract';
import { PrintAgentError } from '../errors/print-agent-error';

export async function printSystemPdf(
  data: PdfPrintTicket | ThermalPdfPrintTicket,
): Promise<void> {
  const temporaryDirectory = await mkdtemp(
    join(tmpdir(), 'serviciotecnico-print-'),
  );
  const pdfPath = join(temporaryDirectory, 'orden-servicio.pdf');
  let acceptedBySpooler = false;
  try {
    await writeFile(pdfPath, data.pdf);
    const paperSize =
      data.printerProfile === 'system_pdf'
        ? data.paperSize
        : process.env.THERMAL_PAPER_SIZE?.trim();
    await sendPdfToDefaultPrinter(pdfPath, {
      jobTitle: data.printerProfile === 'system_pdf'
        ? `Orden ${data.orderNumber}`
        : `Ticket ${data.orderNumber}`,
      paperSize: paperSize || undefined,
      scale: data.printerProfile === 'system_pdf' ? 'fit' : 'noscale',
    });
    acceptedBySpooler = true;
  } catch (error) {
    if (error instanceof PrintAgentError) {
      throw error;
    }
    throw new PrintAgentError(
      'PDF_PRINT_FAILED',
      error instanceof Error
        ? error.message
        : 'No fue posible enviar el PDF a la impresora.',
    );
  } finally {
    try {
      await rm(temporaryDirectory, { recursive: true, force: true });
    } catch (error) {
      if (acceptedBySpooler) {
        throw new PrintAgentError(
          'TEMP_CLEANUP_FAILED',
          error instanceof Error
            ? error.message
            : 'No fue posible eliminar el PDF temporal.',
          true,
        );
      }
    }
  }
}
