import { useState } from 'react';
import { formatElapsed } from '../progress';
import { TASK_TITLES, type Task } from '../tasks';
import { Icon } from './icons';
import { SuccessMark, useElapsed } from './motion';
import { TaskLog } from './ui';

/** Live view of a running Mole command: real steps, progress, elapsed time. */
export function TaskProgress({ task, onCancel, onDismiss }: { task: Task; onCancel: () => void; onDismiss?: () => void }) {
  const [showLog, setShowLog] = useState(false);
  const elapsed = useElapsed(task.startedAt, task.endedAt);
  const { progress, plan, state } = task;
  const titles = TASK_TITLES[task.kind];
  const running = state === 'running';
  const pct = progress.fraction == null ? null : Math.round(progress.fraction * 100);

  const title = running ? titles.running : state === 'done' ? titles.done : state === 'cancelled' ? 'Stopped' : 'Something went wrong';
  // Optional steps Mole passed without announcing (e.g. "System" without
  // sudo) drop out instead of showing a check they did not earn.
  const visiblePlan = plan?.filter((s, i) => progress.seen.includes(s) || (i > progress.index && state !== 'done')) ?? null;

  return (
    <section className={`card progress-card state-${state}`} aria-live="polite">
      <div className="progress-head">
        <div className={`orb ${running ? 'orb-live' : ''}`}>
          {state === 'done' ? <SuccessMark size={30} /> : running ? <span className="orb-core" /> : <Icon.sparkle />}
        </div>
        <div className="grow">
          <h2 className="progress-title">{title}</h2>
          <p className="muted small progress-sub">
            {running && progress.current && plan && progress.index >= 0 && (
              <span key={progress.current} className="swap-in">
                Step {progress.index + 1} of {plan.length} · <strong>{progress.current}</strong>
              </span>
            )}
            {running && progress.current && (!plan || progress.index < 0) && (
              <span key={progress.current} className="swap-in"><strong>{progress.current}</strong></span>
            )}
            {running && !progress.current && <span className="swap-in">Starting Mole…</span>}
            {!running && <span>{formatElapsed(elapsed)} total</span>}
          </p>
        </div>
        <div className="row gap-8">
          {running && <span className="elapsed tabular">{formatElapsed(elapsed)}</span>}
          {running ? (
            <button className="btn btn-small" onClick={onCancel}>Stop</button>
          ) : (
            onDismiss && <button className="icon-btn" onClick={onDismiss} title="Dismiss" aria-label="Dismiss">✕</button>
          )}
        </div>
      </div>

      <div className={`progress-track ${pct == null && running ? 'indeterminate' : ''}`} role="progressbar" aria-valuenow={pct ?? undefined} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-fill" style={{ width: pct == null ? undefined : `${pct}%` }} />
      </div>

      {running && progress.detail && (
        <p key={progress.detail} className="detail-line swap-in truncate">{progress.detail}</p>
      )}

      {visiblePlan && visiblePlan.length > 0 && (
        <ol className="steps">
          {visiblePlan.map((s) => {
            const i = plan!.indexOf(s);
            const status = i === progress.index && running ? 'current' : progress.seen.includes(s) ? 'done' : 'pending';
            return (
              <li key={s} className={`step step-${status}`}>
                <span className="step-dot">{status === 'done' ? '✓' : ''}</span>
                {s}
              </li>
            );
          })}
        </ol>
      )}

      <button className="disclosure" onClick={() => setShowLog((v) => !v)} aria-expanded={showLog}>
        <span className={`chev ${showLog ? 'chev-open' : ''}`}><Icon.chevron /></span>
        {showLog ? 'Hide' : 'Show'} details
        <span className="muted"> · {task.lines.length} lines</span>
      </button>
      {showLog && <TaskLog lines={task.lines} />}
    </section>
  );
}
