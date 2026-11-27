// Shapes mirror the JSON the Mole CLI prints (cmd/status/metrics.go,
// cmd/analyze/json.go, bin/uninstall.sh --list, lib/core/history.sh).

export interface StatusSnapshot {
  collected_at: string;
  host: string;
  platform: string;
  uptime: string;
  uptime_seconds: number;
  procs: number;
  hardware: {
    model: string;
    cpu_model: string;
    total_ram: string;
    disk_size: string;
    os_version: string;
    refresh_rate: string;
  };
  health_score: number;
  health_score_msg: string;
  cpu: {
    usage: number;
    per_core: number[];
    load1: number;
    load5: number;
    load15: number;
    core_count: number;
    logical_cpu: number;
    p_core_count: number;
    e_core_count: number;
  };
  gpu: { name: string; usage: number; core_count: number; note: string }[] | null;
  memory: {
    used: number;
    total: number;
    available: number;
    used_percent: number;
    swap_used: number;
    swap_total: number;
    cached: number;
    pressure: string;
  };
  disks: {
    mount: string;
    device: string;
    used: number;
    total: number;
    used_percent: number;
    fstype: string;
    external: boolean;
    purgeable?: number;
  }[] | null;
  trash_size: number;
  disk_io: { read_rate: number; write_rate: number };
  network: { name: string; rx_rate_mbs: number; tx_rate_mbs: number; ip: string }[] | null;
  network_history?: { rx_history: number[]; tx_history: number[] };
  batteries: {
    percent: number;
    status: string;
    time_left: string;
    health: string;
    cycle_count: number;
    capacity: number;
  }[] | null;
  thermal: {
    cpu_temp: number;
    gpu_temp: number;
    fan_speed: number;
    fan_count: number;
    system_power: number;
  };
  top_processes: {
    pid: number;
    name: string;
    command: string;
    cpu: number;
    memory: number;
    memory_bytes?: number;
  }[] | null;
}

export interface AnalyzeEntry {
  name: string;
  path: string;
  size: number;
  is_dir: boolean;
  insight?: boolean;
  cleanable?: boolean;
  last_access?: string;
  scan_status?: string;
}

export interface AnalyzeResult {
  scan_status?: string;
  path: string;
  overview: boolean;
  entries: AnalyzeEntry[] | null;
  large_files?: { name: string; path: string; size: number }[] | null;
  total_size: number;
  total_files?: number;
}

export interface AppEntry {
  name: string;
  bundle_id: string;
  source: 'App' | 'Homebrew';
  uninstall_name: string;
  path: string;
  size: string;
}

export interface HistorySession {
  command: string;
  run_id?: string;
  started_at: string;
  ended_at: string;
  items: number;
  size: string;
  operation_count?: number;
  failed_tasks?: number;
  actions?: {
    removed: number;
    trashed: number;
    skipped: number;
    failed: number;
    rebuilt: number;
    other: number;
  };
}

export interface HistoryDeletion {
  timestamp: string;
  mode: string;
  status: string;
  size_kb: number | null;
  path: string;
}

export interface HistoryResult {
  limit: number;
  sessions: HistorySession[];
  deletions: HistoryDeletion[];
}

/** One row of ~/.config/mole/clean-list.txt written by `mo clean --dry-run`. */
export interface CleanPreviewItem {
  path: string;
  sizeLabel: string | null;
  bytes: number;
  note: string;
  countedUnder: string | null;
}

export interface CleanPreviewSection {
  name: string;
  items: CleanPreviewItem[];
  bytes: number;
  /** Items as Mole counts them: "N items" notes summed, nested rows excluded. */
  fileCount: number;
}

export interface CleanPreview {
  generatedAt: string | null;
  sections: CleanPreviewSection[];
  totalBytes: number;
  /** Matches the "N items" in Mole's own summary line. */
  totalItems: number;
}

/** Long-running CLI commands the GUI can stream. */
export type TaskKind =
  | 'clean'
  | 'clean-preview'
  | 'optimize'
  | 'optimize-preview'
  | 'purge-preview'
  | 'installer-preview';

export interface TaskLine {
  taskId: string;
  stream: 'stdout' | 'stderr';
  line: string;
}

export interface TaskExit {
  taskId: string;
  code: number | null;
  signal: string | null;
}

export interface MoleInfo {
  /** Absolute path of the executable used for every command. */
  path: string | null;
  source: 'override' | 'fork' | 'installed' | 'missing';
  version: string | null;
  /** True when the fork's Go helpers (bin/status-go, bin/analyze-go) are built. */
  goHelpersBuilt: boolean | null;
}

export interface Settings {
  moPath: string | null;
  statusIntervalSec: number;
  /** Start Burrow when you log in (installed app only). */
  openAtLogin: boolean;
}

export interface BurrowApi {
  info(): Promise<MoleInfo>;
  getSettings(): Promise<Settings>;
  setSettings(s: Partial<Settings>): Promise<Settings>;
  status(): Promise<StatusSnapshot>;
  /** refresh: measure again instead of reusing Mole's saved sizes (mo analyze --refresh). */
  analyze(path?: string, refresh?: boolean): Promise<AnalyzeResult>;
  apps(): Promise<AppEntry[]>;
  history(limit?: number): Promise<HistoryResult>;
  cleanPreview(): Promise<CleanPreview | null>;
  /** Step names the task announces, in order, when Mole's source tells us. */
  taskPlan(kind: TaskKind): Promise<string[] | null>;
  runTask(kind: TaskKind): Promise<string>;
  cancelTask(taskId: string): Promise<void>;
  onTaskLine(cb: (l: TaskLine) => void): () => void;
  onTaskExit(cb: (e: TaskExit) => void): () => void;
  /** PNG data URL of the Finder icon for a file or app bundle. */
  appIcon(path: string): Promise<string | null>;
  reveal(path: string): Promise<void>;
  trash(path: string): Promise<void>;
  openInTerminal(args: string[]): Promise<void>;
  pickFolder(): Promise<string | null>;
}
