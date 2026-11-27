import { app, BrowserWindow, dialog, ipcMain, nativeImage, shell } from 'electron';
import type { ChildProcess } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseCleanPreview } from '../src/shared/cleanPreview';
import type { AnalyzeResult, AppEntry, HistoryResult, Settings, StatusSnapshot, TaskKind } from '../src/shared/types';
import { describeMo, openInTerminal, readCleanList, resolveMo, runJson, startTask, taskPlan } from './mole';

const DEFAULT_SETTINGS: Settings = { moPath: null, statusIntervalSec: 3, openAtLogin: true };
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settings: Settings = { ...DEFAULT_SETTINGS };

async function loadSettings() {
  try {
    settings = { ...DEFAULT_SETTINGS, ...JSON.parse(await fs.readFile(settingsFile(), 'utf8')) };
  } catch {
    settings = { ...DEFAULT_SETTINGS };
  }
}

/**
 * Registers Burrow as a login item. Only the installed app does this: in dev
 * the executable is the shared Electron binary, which must never auto-start.
 */
function applyLoginItem() {
  if (!app.isPackaged || process.platform !== 'darwin') return;
  app.setLoginItemSettings({ openAtLogin: settings.openAtLogin });
}

function moPath(): string {
  const p = resolveMo(settings.moPath).path;
  if (!p) throw new Error('Mole CLI not found. Build the fork (make build) or install it (brew install mole), or set its path in Settings.');
  return p;
}

let win: BrowserWindow | null = null;
const tasks = new Map<string, ChildProcess>();
let taskSeq = 0;

function createWindow() {
  win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 900,
    minHeight: 600,
    title: 'Burrow',
    titleBarStyle: 'hiddenInset',
    // Sits inside the floating glass sidebar, like system apps on macOS 26+.
    trafficLightPosition: { x: 24, y: 24 },
    vibrancy: 'under-window',
    visualEffectState: 'followWindow',
    roundedCorners: true,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.once('ready-to-show', () => win?.show());

  // Links open in the default browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) void win.loadURL(devUrl);
  else void win.loadFile(path.join(__dirname, '../dist/index.html'));
}

function registerIpc() {
  ipcMain.handle('info', () => describeMo(settings.moPath));
  ipcMain.handle('settings:get', () => settings);
  ipcMain.handle('settings:set', async (_e, patch: Partial<Settings>) => {
    settings = { ...settings, ...patch };
    await fs.mkdir(path.dirname(settingsFile()), { recursive: true });
    await fs.writeFile(settingsFile(), JSON.stringify(settings, null, 2));
    if ('openAtLogin' in patch) applyLoginItem();
    return settings;
  });

  ipcMain.handle('status', () => runJson<StatusSnapshot>(moPath(), ['status', '--json'], 30_000));
  ipcMain.handle('analyze', async (_e, target?: string, refresh?: boolean) => {
    const args = ['analyze', '--json'];
    if (refresh) args.push('--refresh');
    if (target) args.push(target);
    try {
      return await runJson<AnalyzeResult>(moPath(), args, 10 * 60_000);
    } catch (err) {
      // An installed mo older than this fork has no --refresh; scan without it.
      if (refresh && /refresh/.test(String((err as Error).message))) {
        return runJson<AnalyzeResult>(moPath(), args.filter((a) => a !== '--refresh'), 10 * 60_000);
      }
      throw err;
    }
  });
  // `uninstall --list` prints JSON whenever stdout is not a terminal.
  ipcMain.handle('apps', () => runJson<AppEntry[]>(moPath(), ['uninstall', '--list'], 5 * 60_000));
  ipcMain.handle('history', (_e, limit = 50) =>
    runJson<HistoryResult>(moPath(), ['history', '--json', '--limit', String(limit)], 30_000),
  );
  ipcMain.handle('clean:preview', async () => {
    const text = await readCleanList();
    return text ? parseCleanPreview(text) : null;
  });

  ipcMain.handle('task:plan', (_e, kind: TaskKind) => taskPlan(moPath(), kind));
  ipcMain.handle('task:run', (e, kind: TaskKind) => {
    const taskId = `t${++taskSeq}`;
    const sender = e.sender;
    const child = startTask(moPath(), kind, {
      onLine: (stream, line) => !sender.isDestroyed() && sender.send('task:line', { taskId, stream, line }),
      onExit: (code, signal) => {
        tasks.delete(taskId);
        if (!sender.isDestroyed()) sender.send('task:exit', { taskId, code, signal });
      },
    });
    tasks.set(taskId, child);
    return taskId;
  });
  // SIGINT matches Ctrl-C, which Mole handles as a clean cancel.
  ipcMain.handle('task:cancel', (_e, taskId: string) => {
    tasks.get(taskId)?.kill('SIGINT');
  });

  // Real Finder icons for the Apps list; null when macOS has none to give.
  ipcMain.handle('app:icon', async (_e, p: string) => {
    try {
      const img = await app.getFileIcon(p, { size: 'normal' });
      return img.isEmpty() ? null : img.toDataURL();
    } catch {
      return null;
    }
  });
  ipcMain.handle('shell:reveal', (_e, p: string) => shell.showItemInFolder(p));
  ipcMain.handle('shell:trash', async (_e, p: string) => {
    const home = os.homedir();
    if (!path.isAbsolute(p) || !(p === home || p.startsWith(home + path.sep)) || p === home) {
      throw new Error('Only items inside your home folder can be moved to the Trash from Burrow.');
    }
    const { response } = await dialog.showMessageBox(win!, {
      type: 'warning',
      buttons: ['Move to Trash', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: `Move “${path.basename(p)}” to the Trash?`,
      detail: p,
    });
    if (response !== 0) throw new Error('cancelled');
    await shell.trashItem(p);
  });
  ipcMain.handle('shell:terminal', (_e, args: string[]) => openInTerminal(moPath(), args));
  ipcMain.handle('dialog:folder', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'showHiddenFiles'] });
    return r.canceled ? null : r.filePaths[0] ?? null;
  });
}

app.whenReady().then(async () => {
  // The packaged app gets its icon from the bundle; dev mode needs it set.
  if (!app.isPackaged && process.platform === 'darwin') {
    const icon = nativeImage.createFromPath(path.join(__dirname, '../build/icon.png'));
    if (!icon.isEmpty()) app.dock?.setIcon(icon);
  }
  await loadSettings();
  applyLoginItem();
  registerIpc();
  createWindow();
  app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow());
});

app.on('before-quit', () => {
  for (const t of tasks.values()) t.kill('SIGINT');
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
