import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { checkPrinterPort, type PrinterStatus } from './tcp-printer-status';

const execFileAsync = promisify(execFile);

// Consult the same default Windows queue used for both print profiles.
const query = `
$ErrorActionPreference = 'Stop'
$printer = Get-CimInstance -ClassName Win32_Printer -Filter 'Default = TRUE' |
  Select-Object -First 1
if ($null -eq $printer) { Write-Output 'unknown'; exit }
if ($printer.WorkOffline -eq $true -or $printer.PrinterStatus -eq 7 -or
    $printer.ExtendedPrinterStatus -in @(7, 11) -or $printer.DetectedErrorState -eq 9) {
  Write-Output 'offline'; exit
}
# Only probe the exact RAW port assigned to the default queue.
if ($printer.PortName -and $printer.PortName -notmatch '^USB[0-9]+$') {
  $tcp = Get-CimInstance -ClassName Win32_TCPIPPrinterPort -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -eq $printer.PortName -and $_.Protocol -eq 1 } |
    Select-Object -First 1
  if ($tcp) {
    @{ host = $tcp.HostAddress; port = $tcp.PortNumber } | ConvertTo-Json -Compress
    exit
  }
}
if ($printer.WorkOffline -eq $false -and $printer.PrinterStatus -in @(3, 4) -and
    $printer.ExtendedPrinterStatus -in @(3, 4, 10, 13, 17) -and $printer.DetectedErrorState -eq 2) {
  Write-Output 'online'; exit
}
Write-Output 'unknown'
`;

export async function resolveWindowsStatus(output: string): Promise<PrinterStatus> {
  const status = output.trim();
  if (status === 'online' || status === 'offline') return status;
  if (!status.startsWith('{')) return 'unknown';
  try {
    const { host, port } = JSON.parse(status);
    if (typeof host !== 'string' || !host.trim() || !Number.isInteger(port) || port < 1 || port > 65535) {
      return 'unknown';
    }
    return await checkPrinterPort(host.trim(), port);
  } catch {
    return 'unknown';
  }
}

export async function readWindowsPrinterStatus(): Promise<PrinterStatus> {
  if (process.platform !== 'win32') return 'unknown';
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', query],
      { timeout: 6_500, windowsHide: true, maxBuffer: 16_384 },
    );
    return resolveWindowsStatus(stdout);
  } catch {
    return 'unknown';
  }
}
