import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { promisify } from 'node:util';
import type { SystemCapabilities, WallpaperDestination } from '../types/index.ts';

const execFileAsync = promisify(execFile);

export async function detectSystemCapabilities(): Promise<SystemCapabilities> {
  const isWin = process.platform === 'win32';
  let powershellAvailable = false;
  let supportsLockScreenWallpaper = false;

  if (isWin) {
    try {
      const { stdout } = await execFileAsync(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          '[Windows.System.UserProfile.LockScreen, Windows.System.UserProfile, ContentType=WindowsRuntime] | Out-Null; Write-Output "OK"',
        ],
        { timeout: 5000 }
      );
      powershellAvailable = true;
      supportsLockScreenWallpaper = stdout.includes('OK');
    } catch {
      powershellAvailable = false;
    }
  }

  return {
    platform: process.platform,
    nodeVersion: process.version,
    sqliteEngine: 'node:sqlite (DatabaseSync)',
    powershellAvailable,
    supportsDesktopWallpaper: isWin && powershellAvailable,
    supportsLockScreenWallpaper,
    supportsSessionSwitchWatcher: isWin && powershellAvailable,
    limitationNote: isWin
      ? 'Desktop wallpaper applies via Win32 SystemParametersInfo. Windows Lock Screen updates via Windows.System.UserProfile.LockScreen (note: Windows Spotlight or Enterprise Group Policy may override custom lock-screen images).'
      : 'Native Windows wallpaper application requires Windows PowerShell. You can still preview, customize, and download rendered wallpapers.',
  };
}

export async function applyWindowsWallpaper(
  imagePath: string,
  destination: WallpaperDestination
): Promise<{ appliedDesktop: boolean; appliedLockScreen: boolean; message: string }> {
  if (process.platform !== 'win32') {
    return {
      appliedDesktop: false,
      appliedLockScreen: false,
      message: 'Generated wallpaper locally (Windows wallpaper API is only available on Windows).',
    };
  }

  const escapedPath = imagePath.replace(/'/g, "''");
  let appliedDesktop = false;
  let appliedLockScreen = false;
  const notes: string[] = [];

  if (destination === 'desktop' || destination === 'both') {
    const psDesktop = `
Add-Type -TypeDefinition @"
using System.Runtime.InteropServices;
public class WinWallpaper {
  [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern bool SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);
}
"@
[WinWallpaper]::SystemParametersInfo(20, 0, '${escapedPath}', 3) | Out-Null
Write-Output 'DESKTOP_OK'
`;
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psDesktop],
      { timeout: 10000 }
    );
    appliedDesktop = stdout.includes('DESKTOP_OK');
    if (appliedDesktop) notes.push('Windows Desktop wallpaper updated');
  }

  if (destination === 'lock' || destination === 'both') {
    const psLock = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
$asTaskAction = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]
[Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime] | Out-Null
[Windows.System.UserProfile.LockScreen, Windows.System.UserProfile, ContentType=WindowsRuntime] | Out-Null
$opFile = [Windows.Storage.StorageFile]::GetFileFromPathAsync('${escapedPath}')
$taskFile = $asTaskGeneric.MakeGenericMethod([Windows.Storage.StorageFile]).Invoke($null, @($opFile))
$storageFile = $taskFile.GetAwaiter().GetResult()
$opLock = [Windows.System.UserProfile.LockScreen]::SetImageFileAsync($storageFile)
$taskLock = $asTaskAction.Invoke($null, @($opLock))
$taskLock.GetAwaiter().GetResult()
Write-Output 'LOCK_OK'
`;
    try {
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psLock],
        { timeout: 12000 }
      );
      appliedLockScreen = stdout.includes('LOCK_OK');
      if (appliedLockScreen) notes.push('Windows Lock Screen updated');
    } catch (err) {
      notes.push(
        `Lock screen update was blocked by Windows policy/Spotlight (${
          err instanceof Error ? err.message : 'WinRT error'
        }). Rendered image is saved and ready.`
      );
    }
  }

  return {
    appliedDesktop,
    appliedLockScreen,
    message: notes.join(' • ') || 'Wallpaper rendered.',
  };
}

/**
 * Watches Windows Session Lock / Unlock events via PowerShell SystemEvents.SessionSwitch
 * so Quranic Moments can rotate verses automatically when the screen wakes/unlocks.
 */
export class WindowsSessionWatcher {
  private proc: ChildProcess | null = null;
  private onWakeCallback: (() => void) | null = null;

  public start(onWake: () => void): void {
    if (process.platform !== 'win32' || this.proc) return;
    this.onWakeCallback = onWake;

    const script = `
Add-Type -AssemblyName System.Windows.Forms
[Microsoft.Win32.SystemEvents]::add_SessionSwitch({
  param($sender, $e)
  if ($e.Reason -eq 'SessionLock' -or $e.Reason -eq 'SessionUnlock') {
    [Console]::Out.WriteLine("SWITCH:" + $e.Reason)
    [Console]::Out.Flush()
  }
})
while ($true) {
  [System.Windows.Forms.Application]::DoEvents()
  Start-Sleep -Milliseconds 500
}
`;
    try {
      this.proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
        { stdio: ['ignore', 'pipe', 'ignore'] }
      );
      let lastTrigger = 0;
      this.proc.stdout?.on('data', (chunk: Buffer) => {
        const text = chunk.toString();
        if (text.includes('SWITCH:')) {
          const now = Date.now();
          if (now - lastTrigger > 3000) {
            lastTrigger = now;
            this.onWakeCallback?.();
          }
        }
      });
      this.proc.on('exit', () => {
        this.proc = null;
      });
    } catch {
      this.proc = null;
    }
  }

  public stop(): void {
    if (this.proc) {
      this.proc.kill();
      this.proc = null;
    }
    this.onWakeCallback = null;
  }

  public isRunning(): boolean {
    return this.proc !== null;
  }
}
