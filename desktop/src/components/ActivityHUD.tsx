import { useEffect, useState } from 'react';
import { formatElapsed } from '../progress';
import { TASK_TITLES, useTasks } from '../tasks';
import type { TaskKind } from '../shared/types';
import { SuccessMark, useElapsed } from './motion';

/**
 * Floating glass capsule that follows a running task across screens, then
 * briefly shows the outcome. Hidden on the screen that already shows it.
 */
export function ActivityHUD({ ownerVisible, onOpen }: { ownerVisible: (k: TaskKind) => boolean; onOpen: (k: TaskKind) => void }) {
  const { task, cancel } = useTasks();
  const [recent, setRecent] = useState(false);
  const elapsed = useElapsed(task?.startedAt ?? Date.now(), task?.endedAt ?? null);

  // Keep the result on screen for a few seconds after the task ends.
  useEffect(() => {
    if (!task || task.state === 'running') return;
    setRecent(true);
    const t = window.setTimeout(() => setRecent(false), 4500);
    return () => window.clearTimeout(t);
  }, [task?.state, task?.startedAt]);

  const show = !!task && (task.state === 'running' || recent) && !ownerVisible(task.kind);
  if (!task) return null;
  const pct = task.progress.fraction;
  const t = TASK_TITLES[task.kind];

  return (
    <div className={`hud ${show ? 'hud-in' : ''}`} role="status" aria-hidden={!show}>
      <button className="hud-main" onClick={() => onOpen(task.kind)} tabIndex={show ? 0 : -1}>
        {task.state === 'running' ? (
          <svg className="hud-ring" viewBox="0 0 20 20" aria-hidden>
            <circle cx="10" cy="10" r="8" className="hud-ring-track" />
            <circle
              cx="10"
              cy="10"
              r="8"
              className={`hud-ring-fill ${pct == null ? 'spin' : ''}`}
              strokeDasharray={50.3}
              strokeDashoffset={pct == null ? 35 : 50.3 * (1 - pct)}
            />
          </svg>
        ) : task.state === 'done' ? (
          <SuccessMark size={18} />
        ) : (
          <span className="hud-dot" />
        )}
        <span className="hud-text">
          <strong>{task.state === 'running' ? t.short : task.state === 'done' ? t.done : 'Stopped'}</strong>
          <span className="muted">
            {task.state === 'running' && task.progress.current ? ` · ${task.progress.current}` : ''}
            {` · ${formatElapsed(elapsed)}`}
          </span>
        </span>
      </button>
      {task.state === 'running' && (
        <button className="hud-stop" onClick={cancel} tabIndex={show ? 0 : -1} aria-label="Stop">
          <span />
        </button>
      )}
    </div>
  );
}
