import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { TaskKind, TaskLine } from './shared/types';

export type TaskState = 'idle' | 'running' | 'done' | 'failed' | 'cancelled';

/** Runs one Mole CLI command and collects its output lines. */
export function useTask(onFinish?: (state: TaskState) => void) {
  const [lines, setLines] = useState<TaskLine[]>([]);
  const [state, setState] = useState<TaskState>('idle');
  const [kind, setKind] = useState<TaskKind | null>(null);
  const idRef = useRef<string | null>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  useEffect(() => {
    const offLine = api.onTaskLine((l) => {
      if (l.taskId === idRef.current) setLines((prev) => [...prev, l]);
    });
    const offExit = api.onTaskExit((e) => {
      if (e.taskId !== idRef.current) return;
      const next: TaskState = e.signal || e.code === 130 ? 'cancelled' : e.code === 0 ? 'done' : 'failed';
      idRef.current = null;
      setState(next);
      finishRef.current?.(next);
    });
    return () => {
      offLine();
      offExit();
    };
  }, []);

  const run = useCallback(async (k: TaskKind) => {
    setLines([]);
    setKind(k);
    setState('running');
    try {
      idRef.current = await api.runTask(k);
    } catch (err) {
      setLines([{ taskId: '', stream: 'stderr', line: String((err as Error).message ?? err) }]);
      setState('failed');
    }
  }, []);

  const cancel = useCallback(() => {
    if (idRef.current) void api.cancelTask(idRef.current);
  }, []);

  return { lines, state, kind, run, cancel, running: state === 'running' };
}
