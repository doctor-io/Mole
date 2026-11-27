import { spawn, execFile, type ChildProcess } from 'node:child_process';
import { existsSync, promises as fs, realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { MoleInfo, TaskKind } from '../src/shared/types';

declare const __FORK_ROOT__: string;

// Apps launched from Finder get a bare PATH; Mole needs Homebrew (cask lookup
// in `uninstall --list`) and the sbin tools it shells out to.
const EXTRA_PATH = ['/opt/homebrew/bin', '/usr/local/bin', path.join(os.homedir(), '.local/bin'), '/usr/sbin', '/sbin'];

export function moleEnv(): NodeJS.ProcessEnv {
  const current = (process.env.PATH ?? '/usr/bin:/bin').split(':');
  const merged = [...current, ...EXTRA_PATH.filter((p) => !current.includes(p))];
  return {
    ...process.env,
    PATH: merged.join(':'),
    NO_COLOR: '1',
    TERM: 'dumb',
    LANG: process.env.LANG ?? 'en_US.UTF-8',
  };
}

const INSTALLED_CANDIDATES = ['/opt/homebrew/bin/mo', '/usr/local/bin/mo', path.join(os.homedir(), '.local/bin/mo')];

export function forkRoot(): string | null {
  const root = typeof __FORK_ROOT__ === 'string' ? __FORK_ROOT__ : '';
  return root && existsSync(path.join(root, 'mole')) ? root : null;
}

export function resolveMo(override: string | null): Pick<MoleInfo, 'path' | 'source'> {
  if (override && existsSync(override)) return { path: override, source: 'override' };
  const fork = forkRoot();
  if (fork) return { path: path.join(fork, 'mole'), source: 'fork' };
  const installed = INSTALLED_CANDIDATES.find((p) => existsSync(p));
  if (installed) return { path: installed, source: 'installed' };
  return { path: null, source: 'missing' };
}

export async function describeMo(override: string | null): Promise<MoleInfo> {
  const resolved = resolveMo(override);
  let version: string | null = null;
  if (resolved.path) {
    try {
      const out = await runCapture(resolved.path, ['--version'], 15_000);
      version = stripAnsi(out).split('\n').find((l) => /\d+\.\d+/.test(l))?.trim() ?? null;
    } catch {
      version = null;
    }
  }
  let goHelpersBuilt: boolean | null = null;
  if (resolved.source === 'fork' && resolved.path) {
    const bin = path.join(path.dirname(resolved.path), 'bin');
    goHelpersBuilt = existsSync(path.join(bin, 'status-go')) && existsSync(path.join(bin, 'analyze-go'));
  }
  return { ...resolved, version, goHelpersBuilt };
}

// Strips CSI/OSC escape sequences (colors, cursor moves, OSC 8 links).
const ANSI_RE = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\-_]/g;
export function stripAnsi(s: string): string {
  return s.replace(ANSI_RE, '');
}

export function runCapture(bin: string, args: string[], timeoutMs = 120_000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      bin,
      args,
      { env: moleEnv(), timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          const msg = stripAnsi(String(stderr || stdout || err.message)).trim();
          reject(new Error(msg || err.message));
          return;
        }
        resolve(String(stdout));
      },
    );
  });
}

/** Runs a command whose stdout is JSON, tolerating any banner text before it. */
export async function runJson<T>(bin: string, args: string[], timeoutMs?: number): Promise<T> {
  const out = stripAnsi(await runCapture(bin, args, timeoutMs));
  const start = out.search(/[[{]/);
  if (start < 0) throw new Error(`No JSON in output of mo ${args.join(' ')}:\n${out.slice(0, 500)}`);
  return JSON.parse(out.slice(start)) as T;
}

const TASK_ARGS: Record<TaskKind, string[]> = {
  'clean-preview': ['clean', '--dry-run'],
  clean: ['clean'],
  'optimize-preview': ['optimize', '--dry-run'],
  optimize: ['optimize'],
  'purge-preview': ['purge', '--dry-run'],
  'installer-preview': ['installer', '--dry-run'],
};

export interface TaskHandlers {
  onLine(stream: 'stdout' | 'stderr', line: string): void;
  onExit(code: number | null, signal: string | null): void;
}

/**
 * Streams a CLI command line by line. stdin is closed, so Mole takes its
 * non-interactive path: user-level work only, and system-level steps only
 * when a sudo session is already cached.
 */
export function startTask(bin: string, kind: TaskKind, h: TaskHandlers): ChildProcess {
  const child = spawn(bin, TASK_ARGS[kind], { env: moleEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
  const pump = (stream: 'stdout' | 'stderr') => {
    let buf = '';
    child[stream]!.setEncoding('utf8');
    child[stream]!.on('data', (chunk: string) => {
      buf += chunk;
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      for (const l of lines) emit(l);
    });
    child[stream]!.on('end', () => buf && emit(buf));
    function emit(l: string) {
      // Spinners redraw with \r; keep only the final state of the line.
      const visible = stripAnsi(l).split('\r').filter(Boolean).pop() ?? '';
      if (visible.trim()) h.onLine(stream, visible);
    }
  };
  pump('stdout');
  pump('stderr');
  child.on('close', (code, signal) => h.onExit(code, signal));
  child.on('error', (err) => {
    h.onLine('stderr', err.message);
    h.onExit(-1, null);
  });
  return child;
}

export function cleanListPath(): string {
  return path.join(os.homedir(), '.config/mole/clean-list.txt');
}

export async function readCleanList(): Promise<string | null> {
  try {
    return await fs.readFile(cleanListPath(), 'utf8');
  } catch {
    return null;
  }
}

/** Quotes a word for /bin/sh. */
export function shQuote(s: string): string {
  return /^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`;
}

/** Opens Terminal.app running `mo <args>` so Mole's own confirmations stay in charge. */
export function openInTerminal(bin: string, args: string[]): Promise<void> {
  const command = [bin, ...args].map(shQuote).join(' ');
  const asString = command.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const script = `tell application "Terminal"\n  activate\n  do script "${asString}"\nend tell`;
  return new Promise((resolve, reject) => {
    execFile('/usr/bin/osascript', ['-e', script], (err) => (err ? reject(err) : resolve()));
  });
}

// Section order printed by `mo clean` (bin/clean.sh perform_cleanup). "System"
// appears only when a sudo session is cached; progress skips missing steps.
const CLEAN_PLAN = [
  'System',
  'User essentials',
  'App caches',
  'Browsers',
  'Cloud & Office',
  'Developer tools',
  'Apps & utilities',
  'Virtualization',
  'Application Support',
  'App leftovers',
  'Device backups & firmware',
  'Time Machine',
  'Large files',
  'Project artifacts',
];

/** Finds the lib/ folder that belongs to a mole/mo executable. */
function libDirFor(bin: string): string | null {
  let real = bin;
  try {
    real = realpathSync(bin);
  } catch {
    /* keep bin */
  }
  const dir = path.dirname(real);
  for (const c of [path.join(dir, 'lib'), path.join(dir, '../lib'), path.join(dir, '../libexec/lib'), path.join(dir, '../libexec/mole/lib')]) {
    if (existsSync(path.join(c, 'core'))) return c;
  }
  return null;
}

/** Step names a task announces with "➤ <name>", in order, when known. */
export async function taskPlan(bin: string, kind: TaskKind): Promise<string[] | null> {
  if (kind === 'clean' || kind === 'clean-preview') return CLEAN_PLAN;
  if (kind === 'optimize' || kind === 'optimize-preview') {
    const lib = libDirFor(bin);
    if (!lib) return null;
    try {
      const catalog = await fs.readFile(path.join(lib, 'optimize/catalog.sh'), 'utf8');
      // _optimize_catalog_register <action> <handler> \\n    "<Health Name>" ...
      const names = [...catalog.matchAll(/^_optimize_catalog_register\s+\S+\s+\S+\s*\\?\s*"([^"]+)"/gm)].map((m) => m[1]);
      return names.length ? names : null;
    } catch {
      return null;
    }
  }
  return null;
}
