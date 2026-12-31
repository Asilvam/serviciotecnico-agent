import { execFile } from 'node:child_process';
import { createConnection } from 'node:net';
import { promisify } from 'node:util';
import { PrintAgentError } from './print-agent-error';

const run = promisify(execFile);

export function socketDestination(listing: string): URL | undefined {
  const name = listing.match(/^system default destination: (.+)$/m)?.[1];
  if (!name) return;
  const prefix = 'device for ' + name + ': ';
  const uri = listing.split('\n').find(line => line.startsWith(prefix))?.slice(prefix.length);
  if (!uri?.startsWith('socket://')) return;
  const url = new URL(uri);
  if (!url.hostname || url.username || url.password || url.port === '0') return;
  return url;
}

export async function macDestination(): Promise<URL | undefined> {
  const { stdout } = await run('/usr/bin/lpstat', ['-d', '-v'], {
    env: { ...process.env, LC_ALL: 'C' }, timeout: 3000,
  });
  return socketDestination(stdout);
}

function connectPrinter(target: URL) {
  return createConnection({
    host: target.hostname.replace(/^\[|\]$/g, ''),
    port: Number(target.port || 9100),
  });
}

type MacPrinterStatus = 'online' | 'offline' | 'unknown';

export async function readMacPrinterStatus(
  expected?: URL,
  getDestination = macDestination,
): Promise<MacPrinterStatus> {
  if (!expected) return 'unknown';
  try {
    const current = await getDestination();
    if (current?.href !== expected.href) return 'unknown';

    return await new Promise<MacPrinterStatus>(resolve => {
      const socket = connectPrinter(current);
      const timer = setTimeout(() => finish('offline'), 2500);
      function finish(status: MacPrinterStatus) {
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
  } catch {
    return 'unknown';
  }
}

export async function sendMacTicket(bytes: Buffer, expected?: URL): Promise<void> {
  const current = await macDestination();
  if (!current || current.href !== expected?.href) {
    throw new PrintAgentError('PRINTER_CHANGED', 'Cambio la impresora predeterminada. Reinicia el agente.');
  }
  await sendEscpos(current, bytes);
}

export function sendEscpos(target: URL, bytes: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    let started = false;
    const socket = connectPrinter(target);
    const timer = setTimeout(() => socket.destroy(new Error('Tiempo de espera agotado')), 8000);
    socket.once('error', error => {
      reject(new PrintAgentError('THERMAL_TCP_FAILED', error.message, started));
    });
    socket.once('close', () => {
      clearTimeout(timer);
      if (!socket.writableFinished || !started) {
        reject(new PrintAgentError('THERMAL_TCP_FAILED', 'Conexion interrumpida', started));
      } else {
        resolve();
      }
    });
    socket.once('connect', () => {
      started = true;
      socket.end(bytes);
    });
  });
}
