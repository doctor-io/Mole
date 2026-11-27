import { useEffect, useRef, type ReactNode } from 'react';
import type { TaskLine } from '../shared/types';
import type { TaskState } from '../useTask';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="row gap-8">{actions}</div>}
    </header>
  );
}

export function Card({ title, extra, children, className = '' }: { title?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || extra) && (
        <div className="card-head">
          {title && <h2>{title}</h2>}
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

export function Bar({ value, tone = 'ok', thin = false }: { value: number; tone?: 'ok' | 'warn' | 'crit' | 'accent'; thin?: boolean }) {
  return (
    <div className={`bar ${thin ? 'bar-thin' : ''}`} role="meter" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`bar-fill tone-${tone}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function Ring({ value, size = 132, label, sub }: { value: number; size?: number; label: ReactNode; sub?: ReactNode }) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const tone = value >= 75 ? 'ok' : value >= 50 ? 'warn' : 'crit';
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-track" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className={`ring-value stroke-${tone}`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(100, value) / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-label">
        <strong>{label}</strong>
        {sub && <span className="muted small">{sub}</span>}
      </div>
    </div>
  );
}

export function Sparkline({ data, height = 36, max: fixedMax }: { data: number[]; height?: number; max?: number }) {
  if (data.length < 2) return <div style={{ height }} />;
  const max = fixedMax ?? Math.max(...data, 1);
  const w = 100;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${height - (v / max) * (height - 2) - 1}`);
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }} aria-hidden>
      <polyline points={`0,${height} ${pts.join(' ')} ${w},${height}`} className="spark-area" />
      <polyline points={pts.join(' ')} className="spark-line" fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Spinner({ size = 14 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-label="Loading" />;
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{title}</h3>
      {children && <div className="muted">{children}</div>}
    </div>
  );
}

export function ErrorBox({ error }: { error: string }) {
  return (
    <div className="error-box">
      <strong>Mole reported an error</strong>
      <pre>{error}</pre>
    </div>
  );
}

const STATE_LABEL: Record<TaskState, string> = {
  idle: 'Idle',
  running: 'Running…',
  done: 'Finished',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export function TaskLog({ lines, state, title = 'Output', onCancel }: { lines: TaskLine[]; state: TaskState; title?: string; onCancel?: () => void }) {
  const ref = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);
  return (
    <Card
      className="task-log"
      title={title}
      extra={
        <div className="row gap-8">
          <span className={`pill pill-${state}`}>
            {state === 'running' && <Spinner size={10} />} {STATE_LABEL[state]}
          </span>
          {state === 'running' && onCancel && (
            <button className="btn btn-small" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      }
    >
      <pre ref={ref} className="log">
        {lines.length === 0 ? (
          <span className="muted">{state === 'running' ? 'Waiting for output…' : 'No output yet.'}</span>
        ) : (
          lines.map((l, i) => (
            <div key={i} className={l.stream === 'stderr' ? 'log-err' : undefined}>
              {l.line}
            </div>
          ))
        )}
      </pre>
    </Card>
  );
}
