// Browser-only stand-in for the Electron bridge, used by `npm run dev:web`
// to work on the UI without macOS. Nothing here touches the file system.
import type {
  AnalyzeResult,
  AppEntry,
  BurrowApi,
  CleanPreview,
  HistoryResult,
  Settings,
  StatusSnapshot,
  TaskExit,
  TaskKind,
  TaskLine,
} from './shared/types';
import { parseCleanPreview } from './shared/cleanPreview';

const GB = 1e9;
const lineSubs = new Set<(l: TaskLine) => void>();
const exitSubs = new Set<(e: TaskExit) => void>();
const timers = new Map<string, number>();
let seq = 0;
let settings: Settings = { moPath: null, statusIntervalSec: 3, openAtLogin: true };
let cleanedOnce = false;

const jitter = (base: number, spread: number) => Math.max(0, base + (Math.random() - 0.5) * spread);

function status(): StatusSnapshot {
  const cores = Array.from({ length: 10 }, (_, i) => jitter(i < 6 ? 35 : 12, 30));
  return {
    collected_at: new Date().toISOString(),
    host: 'my-macbook',
    platform: 'darwin',
    uptime: '3d 4h',
    uptime_seconds: 274000,
    procs: 612,
    hardware: {
      model: 'MacBook Pro 14-inch, 2023',
      cpu_model: 'Apple M2 Pro',
      total_ram: '32GB',
      disk_size: '1TB',
      os_version: 'macOS Sequoia 15.6',
      refresh_rate: '120Hz',
    },
    health_score: 86,
    health_score_msg: 'Healthy · disk 71% used',
    cpu: {
      usage: cores.reduce((a, b) => a + b, 0) / cores.length,
      per_core: cores,
      load1: jitter(3.1, 1),
      load5: 2.8,
      load15: 2.4,
      core_count: 10,
      logical_cpu: 10,
      p_core_count: 6,
      e_core_count: 4,
    },
    gpu: [{ name: 'Apple M2 Pro', usage: jitter(18, 12), core_count: 19, note: '' }],
    memory: {
      used: 21.4 * GB,
      total: 32 * GB,
      available: 10.6 * GB,
      used_percent: jitter(67, 3),
      swap_used: 1.2 * GB,
      swap_total: 3 * GB,
      cached: 6.1 * GB,
      pressure: 'normal',
    },
    disks: [
      { mount: '/', device: 'disk3s1', used: 712 * GB, total: 994 * GB, used_percent: 71.6, fstype: 'apfs', external: false, purgeable: 18 * GB },
      { mount: '/Volumes/Backup', device: 'disk5s1', used: 1.4e12, total: 2e12, used_percent: 70, fstype: 'apfs', external: true },
    ],
    trash_size: 2.3 * GB,
    disk_io: { read_rate: jitter(12, 10), write_rate: jitter(4, 4) },
    network: [{ name: 'en0', rx_rate_mbs: jitter(1.4, 1.5), tx_rate_mbs: jitter(0.3, 0.3), ip: '192.168.1.24' }],
    batteries: [{ percent: 82, status: 'charging', time_left: '0:41', health: 'Normal', cycle_count: 214, capacity: 93 }],
    thermal: { cpu_temp: jitter(54, 6), gpu_temp: jitter(48, 6), fan_speed: 0, fan_count: 1, system_power: jitter(14, 6) },
    top_processes: [
      { pid: 812, name: 'Google Chrome Helper', command: '', cpu: jitter(38, 10), memory: 6.2 },
      { pid: 455, name: 'Code Helper (Renderer)', command: '', cpu: jitter(22, 8), memory: 4.1 },
      { pid: 1201, name: 'node', command: '', cpu: jitter(14, 6), memory: 2.3 },
      { pid: 301, name: 'WindowServer', command: '', cpu: jitter(9, 4), memory: 1.1 },
      { pid: 990, name: 'Slack Helper', command: '', cpu: jitter(4, 3), memory: 2.8 },
    ],
  };
}

const PREVIEW = `# Mole Cleanup Preview - 2026-11-27 10:12:44

=== User essentials ===
/Users/me/.Trash  # 2.30GB, 412 items
/Users/me/Library/Logs  # 184.2MB, 96 items

=== User app cache ===
/Users/me/Library/Caches/com.spotify.client  # 1.12GB
/Users/me/Library/Caches/com.tinyspeck.slackmacgap  # 412.0MB
/Users/me/Library/Caches/com.figma.Desktop  # 288.4MB, 2 items
/Users/me/Library/Caches/com.figma.Desktop/Cache_Data  # 120.0MB, counted under /Users/me/Library/Caches/com.figma.Desktop

=== Browsers ===
/Users/me/Library/Caches/Google/Chrome/Default/Cache  # 902.3MB
/Users/me/Library/Application Support/Google/Chrome/Default/Service Worker/CacheStorage  # 344.8MB

=== Developer tools ===
/Users/me/Library/Developer/Xcode/DerivedData  # 8.41GB, 23 items
/Users/me/.npm/_cacache  # 3.02GB
/Users/me/Library/Caches/pnpm  # size unknown
/Users/me/Library/Caches/go-build  # 1.88GB
`;

function analyze(p?: string): AnalyzeResult {
  const base = p ?? '/Users/me';
  const names = p
    ? ['node_modules', 'src', '.git', 'dist', 'assets', 'README.md']
    : ['Library', 'Developer', 'Movies', 'Downloads', 'Documents', 'Pictures', 'Music', '.npm', '.cache', 'Desktop'];
  const sizes = p ? [2.1, 0.4, 0.31, 0.12, 0.05, 0.00002] : [128, 96, 54, 41, 22, 18, 9, 3.02, 2.4, 0.8];
  const entries = names.map((n, i) => ({
    name: n,
    path: `${base}/${n}`,
    size: Math.round(sizes[i] * GB),
    is_dir: !n.includes('.md'),
    cleanable: n === '.npm' || n === '.cache' || n === 'node_modules',
    last_access: new Date(Date.now() - [2 * 864e5, 90 * 864e5, 400 * 864e5][i % 3]).toISOString(),
  }));
  if (!p) {
    entries.splice(2, 0, { name: 'OrbStack Data', path: '/Users/me/Library/Group Containers/HUAQ24HBR6.dev.orbstack/data', size: 0, is_dir: true, cleanable: false, last_access: '', scan_status: 'unavailable' } as typeof entries[number]);
  }
  if (p?.includes('orbstack')) {
    return { path: p, overview: false, entries: [], total_size: 137.5 * GB, scan_status: 'complete' };
  }
  return {
    path: base,
    overview: !p,
    entries,
    large_files: [
      { name: 'Xcode_16.xip', path: `${base}/Downloads/Xcode_16.xip`, size: 11.2 * GB },
      { name: 'screen-recording.mov', path: `${base}/Movies/screen-recording.mov`, size: 4.8 * GB },
      { name: 'ubuntu-24.04.iso', path: `${base}/Downloads/ubuntu-24.04.iso`, size: 2.6 * GB },
    ],
    total_size: entries.reduce((n, e) => n + e.size, 0),
    total_files: 412_331,
  };
}

const APPS: AppEntry[] = [
  ['Google Chrome', 'com.google.Chrome', 'Homebrew', 'google-chrome', '1.4GB'],
  ['Visual Studio Code', 'com.microsoft.VSCode', 'Homebrew', 'visual-studio-code', '612MB'],
  ['Slack', 'com.tinyspeck.slackmacgap', 'App', 'Slack', '498MB'],
  ['Figma', 'com.figma.Desktop', 'App', 'Figma', '402MB'],
  ['Spotify', 'com.spotify.client', 'Homebrew', 'spotify', '318MB'],
  ['Docker', 'com.docker.docker', 'Homebrew', 'docker', '2.1GB'],
  ['Notion', 'notion.id', 'App', 'Notion', '384MB'],
  ['Raycast', 'com.raycast.macos', 'Homebrew', 'raycast', '201MB'],
  ['Zoom', 'us.zoom.xos', 'App', 'zoom.us', '289MB'],
].map(([name, bundle_id, source, uninstall_name, size]) => ({
  name,
  bundle_id,
  source: source as AppEntry['source'],
  uninstall_name,
  path: `/Applications/${name}.app`,
  size,
}));

const HISTORY: HistoryResult = {
  limit: 50,
  sessions: [
    { command: 'clean', started_at: '2026-11-25 21:04:11', ended_at: '2026-11-25 21:05:02', items: 1832, size: '14.2GB', actions: { removed: 1610, trashed: 0, skipped: 214, failed: 8, rebuilt: 0, other: 0 } },
    { command: 'optimize', started_at: '2026-11-20 09:31:40', ended_at: '2026-11-20 09:32:12', items: 9, size: '0B', failed_tasks: 0, actions: { removed: 0, trashed: 0, skipped: 1, failed: 0, rebuilt: 8, other: 0 } },
    { command: 'uninstall', started_at: '2026-11-18 18:12:03', ended_at: '2026-11-18 18:12:40', items: 37, size: '1.1GB', actions: { removed: 2, trashed: 35, skipped: 0, failed: 0, rebuilt: 0, other: 0 } },
  ],
  deletions: [
    { timestamp: '2026-11-25 21:04:58', mode: 'permanent', status: 'removed', size_kb: 8_410_000, path: '/Users/me/Library/Developer/Xcode/DerivedData' },
    { timestamp: '2026-11-25 21:04:31', mode: 'permanent', status: 'removed', size_kb: 2_950_000, path: '/Users/me/.npm/_cacache' },
    { timestamp: '2026-11-18 18:12:22', mode: 'trash', status: 'trashed', size_kb: 1_020_000, path: '/Applications/Zoom.app' },
  ],
};

const SCRIPTS: Record<TaskKind, string[]> = {
  'clean-preview': [
    'Clean Your Mac', 'Dry Run Mode, Preview only, no deletions',
    '⚠ System caches need sudo, run sudo -v && mo clean --dry-run for full preview',
    '➤ User essentials', '  ✓ Trash · 2.30GB', '  ✓ User logs · 184.2MB',
    '➤ App caches', '  ✓ Spotify cache · 1.12GB', '  ✓ Slack cache · 412.0MB', '  ✓ Figma cache · 288.4MB',
    '➤ Browsers', '  ✓ Chrome cache · 902.3MB', '  ✓ Chrome Service Worker · 344.8MB',
    '➤ Cloud & Office', '  ✓ Nothing to tidy',
    '➤ Developer tools', '  ✓ Xcode DerivedData · 8.41GB', '  ✓ npm cache · 3.02GB', '  ✓ Go build cache · 1.88GB',
    '➤ Apps & utilities', '  ✓ Nothing to tidy', '➤ Virtualization', '  ✓ Nothing to tidy',
    '➤ Application Support', '  ✓ Nothing to tidy', '➤ App leftovers', '  ✓ Nothing to tidy',
    '➤ Device backups & firmware', '  ✓ Nothing to tidy', '➤ Time Machine', '  ✓ Nothing to tidy',
    '➤ Large files', '  ⊙ Simulator data · 11.78GB · 4 simulators', '➤ Project artifacts', '  ✓ Nothing to tidy',
    'Potential space: 18.86GB · 14 items', 'File list: ~/.config/mole/clean-list.txt',
  ],
  clean: [
    'Clean Your Mac', 'Running in non-interactive mode', '  • System-level cleanup skipped, requires sudo',
    '  • User-level cleanup will proceed automatically',
    '➤ User essentials', '  ✓ Trash · 2.30GB', '➤ App caches', '  ✓ Spotify cache · 1.12GB',
    '➤ Browsers', '  ✓ Chrome cache · 902.3MB', '➤ Developer tools', '  ✓ Xcode DerivedData · 8.41GB', '  ✓ npm cache · 3.02GB',
    '➤ Large files', '➤ Project artifacts',
    'Removed: 18.86GB · 14 items', 'Free space: 300.1GB → 318.9GB',
  ],
  'optimize-preview': [
    'Optimize Your Mac', 'Dry Run Mode', '➤ Finder Cache Refresh', '  → Refresh QuickLook thumbnails', '➤ App State Cleanup',
    '➤ Network Cache Refresh', '  → Flush DNS cache', '➤ Database Optimization', '➤ Spotlight Optimization', '  → skipped, needs sudo',
    '➤ Launch Agents Cleanup', 'Would run 5 tasks',
  ],
  optimize: ['Optimize Your Mac', '➤ Finder Cache Refresh', '  ✓ QuickLook refreshed', '➤ App State Cleanup', '  ✓ 12 old states removed',
    '➤ Network Cache Refresh', '  ✓ DNS cache flushed', '➤ Database Optimization', '  ✓ 3 databases optimized', '➤ Launch Agents Cleanup', 'Done, 5 tasks'],
  'purge-preview': [
    'Purge project artifacts', 'Dry Run Mode', 'Scanning ~/code, ~/Projects ...',
    '  ~/code/web-app/node_modules · 812.4MB · 14 days old', '  ~/code/api/node_modules · 402.1MB · 61 days old',
    '  ~/code/rust-cli/target · 2.11GB · 92 days old', 'Potential space: 3.32GB · 3 items',
  ],
  'installer-preview': [
    'Installer files', 'Dry Run Mode', '  ~/Downloads/Docker.dmg · 612.3MB', '  ~/Downloads/Figma-124.5.dmg · 198.0MB',
    '  ~/Downloads/node-v22.pkg · 81.4MB', 'Potential space: 891.7MB · 3 items',
  ],
};

export const mockApi: BurrowApi = {
  info: async () => ({ path: '/Users/me/code/Mole/mole', source: 'fork', version: 'Mole version 1.75.0 (mock)', goHelpersBuilt: true }),
  getSettings: async () => settings,
  setSettings: async (s) => (settings = { ...settings, ...s }),
  status: async () => status(),
  analyze: async (p, refresh) => {
    await new Promise((r) => setTimeout(r, p?.includes('orbstack') ? 2500 : refresh ? 2200 : 700));
    return analyze(p);
  },
  apps: async () => {
    await new Promise((r) => setTimeout(r, 500));
    return APPS;
  },
  history: async () => HISTORY,
  cleanPreview: async (): Promise<CleanPreview | null> => (cleanedOnce ? parseCleanPreview(PREVIEW) : null),
  taskPlan: async (kind) =>
    kind.startsWith('clean')
      ? ['System', 'User essentials', 'App caches', 'Browsers', 'Cloud & Office', 'Developer tools', 'Apps & utilities', 'Virtualization', 'Application Support', 'App leftovers', 'Device backups & firmware', 'Time Machine', 'Large files', 'Project artifacts']
      : kind.startsWith('optimize')
        ? ['Finder Cache Refresh', 'App State Cleanup', 'Network Cache Refresh', 'Database Optimization', 'Spotlight Optimization', 'Launch Agents Cleanup']
        : null,
  runTask: async (kind) => {
    const taskId = `m${++seq}`;
    const lines = SCRIPTS[kind];
    let i = 0;
    const t = window.setInterval(() => {
      if (i < lines.length) {
        const l = lines[i++];
        lineSubs.forEach((cb) => cb({ taskId, stream: l.startsWith('⚠') ? 'stderr' : 'stdout', line: l }));
        return;
      }
      window.clearInterval(t);
      timers.delete(taskId);
      if (kind === 'clean-preview') cleanedOnce = true;
      exitSubs.forEach((cb) => cb({ taskId, code: 0, signal: null }));
    }, 220);
    timers.set(taskId, t);
    return taskId;
  },
  cancelTask: async (id) => {
    const t = timers.get(id);
    if (t) window.clearInterval(t);
    timers.delete(id);
    exitSubs.forEach((cb) => cb({ taskId: id, code: 130, signal: 'SIGINT' }));
  },
  onTaskLine: (cb) => {
    lineSubs.add(cb);
    return () => lineSubs.delete(cb);
  },
  onTaskExit: (cb) => {
    exitSubs.add(cb);
    return () => exitSubs.delete(cb);
  },
  appIcon: async (p) => {
    // Letter tiles stand in for Finder icons in the browser.
    const name = p.split('/').pop()!.replace(/\.app$/, '');
    const hue = [...name].reduce((h, c) => h + c.charCodeAt(0) * 7, 0) % 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 80% 62%)"/><stop offset="1" stop-color="hsl(${hue} 70% 45%)"/></linearGradient></defs><rect x="4" y="4" width="56" height="56" rx="14" fill="url(#g)"/><text x="32" y="42" font-family="-apple-system,Helvetica" font-size="26" font-weight="600" fill="white" text-anchor="middle">${name[0]}</text></svg>`;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  },
  reveal: async (p) => console.info('[mock] reveal', p),
  trash: async (p) => {
    if (!window.confirm(`Move “${p.split('/').pop()}” to the Trash? (mock)`)) throw new Error('cancelled');
  },
  openInTerminal: async (args) => window.alert(`[mock] Terminal would run:\nmo ${args.join(' ')}`),
  pickFolder: async () => '/Users/me/code/web-app',
};
