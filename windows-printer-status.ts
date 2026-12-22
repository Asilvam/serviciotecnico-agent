import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

type PrinterStatus = 'online' | 'offline' | 'unknown';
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
if ($printer.WorkOffline -eq $false -and $printer.PrinterStatus -in @(3, 4) -and
    $printer.ExtendedPrinterStatus -in @(3, 4, 10, 13, 17) -and $printer.DetectedErrorState -eq 2) {
  Write-Output 'online'; exit
}
Write-Output 'unknown'
`;

export async function readWindowsPrinterStatus(): Promise<PrinterStatus> {
  if (process.platform !== 'win32') return 'unknown';
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', query],
      { timeout: 8_000, windowsHide: true, maxBuffer: 16_384 },
    );
    const status = stdout.trim();
    return status === 'online' || status === 'offline' ? status : 'unknown';
  } catch {
    return 'unknown';
  }
}
