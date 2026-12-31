import { createConnection } from 'node:net';

export type PrinterStatus = 'online' | 'offline' | 'unknown';

// Check reachability only. Never write to the print socket.
export function checkPrinterPort(host: string, port: number): Promise<PrinterStatus> {
  return new Promise<PrinterStatus>(resolve => {
    const socket = createConnection({ host, port });
    const timer = setTimeout(() => finish('offline'), 2500);
    function finish(status: PrinterStatus) {
      clearTimeout(timer);
      socket.destroy();
      resolve(status);
    }
    socket.once('connect', () => finish('online'));
    socket.once('error', (error: NodeJS.ErrnoException) => {
      const offline = ['ECONNREFUSED', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH'];
      finish(offline.includes(error.code ?? '') ? 'offline' : 'unknown');
    });
  });
}
