import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import { computeProgress, type Progress } from './progress';
import type { TaskKind, TaskLine } from './shared/types';

export type TaskState = 'running' | 'done' | 'failed' | 'cancelled';

export interface Task {
  id: string | null;
  kind: TaskKind;
  state: TaskState;
  lines: TaskLine[];
  plan: string[] | null;
  startedAt: number;
  endedAt: number | null;
  progress: Progress;
}

interface TaskCenter {
  task: Task | null;
  busy: boolean;
  run(kind: TaskKind): Promise<void>;
  cancel(): void;
  dismiss(): void;
  /** Subscribe to the end of tasks of the given kinds. */
  onFinish(kinds: TaskKind[], cb: (t: Task) => void): () => void;
}

const Ctx = createContext<TaskCenter | null>(null);

/**
 * One Mole command at a time, app-wide. Mole itself takes an operation lock
 * and assumes it owns the cache folders it walks, so the GUI never runs two.
 */
export function TaskProvider({ children }: { children: ReactNode }) {
  const [task, setTask] = useState<Task | null>(null);
  const idRef = useRef<string | null>(null);
  const listeners = useRef(new Set<{ kinds: TaskKind[]; cb: (t: Task) => void }>());

  useEffect(() => {
    const offLine = api.onTaskLine((l) => {
      if (l.taskId !== idRef.current) return;
      setTask((t) => {
        if (!t) return t;
        const lines = [...t.lines, l];
        return { ...t, lines, progress: computeProgress(lines, t.plan, false) };
      });
    });
    const offExit = api.onTaskExit((e) => {
      if (e.taskId !== idRef.current) return;
      idRef.current = null;
      const state: TaskState = e.signal || e.code === 130 ? 'cancelled' : e.code === 0 ? 'done' : 'failed';
      setTask((t) => {
        if (!t) return t;
        return { ...t, state, endedAt: Date.now(), progress: computeProgress(t.lines, t.plan, state === 'done') };
      });
    });
    return () => {
      offLine();
      offExit();
    };
  }, []);

  // Notify once per finished task (keyed by start time), outside any updater.
  const notified = useRef<number | null>(null);
  useEffect(() => {
    if (!task || task.state === 'running' || notified.current === task.startedAt) return;
    notified.current = task.startedAt;
    listeners.current.forEach((l) => l.kinds.includes(task.kind) && l.cb(task));
  }, [task]);

  const run = useCallback(async (kind: TaskKind) => {
    if (idRef.current) return;
    const plan = await api.taskPlan(kind).catch(() => null);
    const base: Task = {
      id: null,
      kind,
      state: 'running',
      lines: [],
      plan,
      startedAt: Date.now(),
      endedAt: null,
      progress: computeProgress([], plan, false),
    };
    setTask(base);
    try {
      const id = await api.runTask(kind);
      idRef.current = id;
      setTask((t) => (t ? { ...t, id } : t));
    } catch (err) {
      const line: TaskLine = { taskId: '', stream: 'stderr', line: String((err as Error).message ?? err) };
      setTask({ ...base, state: 'failed', endedAt: Date.now(), lines: [line] });
    }
  }, []);

  const cancel = useCallback(() => {
    if (idRef.current) void api.cancelTask(idRef.current);
  }, []);

  const dismiss = useCallback(() => setTask((t) => (t && t.state !== 'running' ? null : t)), []);

  const onFinish = useCallback((kinds: TaskKind[], cb: (t: Task) => void) => {
    const entry = { kinds, cb };
    listeners.current.add(entry);
    return () => {
      listeners.current.delete(entry);
    };
  }, []);

  const value = useMemo<TaskCenter>(
    () => ({ task, busy: task?.state === 'running', run, cancel, dismiss, onFinish }),
    [task, run, cancel, dismiss, onFinish],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTasks(): TaskCenter {
  const c = useContext(Ctx);
  if (!c) throw new Error('useTasks outside TaskProvider');
  return c;
}

/** The shared task, but only when it is one of `kinds`. */
export function useTaskOf(kinds: TaskKind[]) {
  const center = useTasks();
  const mine = center.task && kinds.includes(center.task.kind) ? center.task : null;
  return { ...center, mine };
}

/** Runs `cb` whenever a task of these kinds ends. */
export function useTaskFinished(kinds: TaskKind[], cb: (t: Task) => void) {
  const { onFinish } = useTasks();
  const cbRef = useRef(cb);
  cbRef.current = cb;
  const key = kinds.join('|');
  useEffect(() => onFinish(key.split('|') as TaskKind[], (t) => cbRef.current(t)), [onFinish, key]);
}

export const TASK_TITLES: Record<TaskKind, { running: string; done: string; short: string }> = {
  'clean-preview': { running: 'Scanning for junk', done: 'Scan complete', short: 'Scanning' },
  clean: { running: 'Cleaning your Mac', done: 'Cleanup complete', short: 'Cleaning' },
  'optimize-preview': { running: 'Checking maintenance tasks', done: 'Preview ready', short: 'Checking' },
  optimize: { running: 'Optimizing', done: 'Optimization complete', short: 'Optimizing' },
  'purge-preview': { running: 'Looking for project artifacts', done: 'Artifacts found', short: 'Searching' },
  'installer-preview': { running: 'Looking for installers', done: 'Installers found', short: 'Searching' },
};
