import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { TaskLine } from '../shared/types';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div className="page-titles">
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="row gap-8 header-actions">{actions}</div>}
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

/** Health ring that sweeps in from zero on first paint. */
export function Ring({ value, size = 140, label, sub }: { value: number; size?: number; label: ReactNode; sub?: ReactNode }) {
  const id = useId();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(t);
  }, [value]);
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const tone = value >= 75 ? 'ok' : value >= 50 ? 'warn' : 'crit';
  return (
    <div className={`ring ring-${tone}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <defs>
          <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="ring-stop-a" />
            <stop offset="1" className="ring-stop-b" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-track" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="ring-value"
          stroke={`url(#${id}-g)`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(100, shown) / 100)}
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

export function Sparkline({ data, height = 40, max: fixedMax }: { data: number[]; height?: number; max?: number }) {
  const id = useId();
  if (data.length < 2) return <div className="spark-empty" style={{ height }} />;
  const max = fixedMax ?? Math.max(...data, 0.001) * 1.15;
  const w = 100;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${height - (Math.min(v, max) / max) * (height - 3) - 1.5}`);
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }} aria-hidden>
      <defs>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="spark-stop-a" />
          <stop offset="1" className="spark-stop-b" />
        </linearGradient>
      </defs>
      <polygon points={`0,${height} ${pts.join(' ')} ${w},${height}`} fill={`url(#${id}-a)`} />
      <polyline points={pts.join(' ')} className="spark-line" fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Spinner({ size = 14 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-label="Loading" />;
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{title}</h3>
      {children && <div className="muted">{children}</div>}
      {action}
    </div>
  );
}

export function ErrorBox({ error }: { error: string }) {
  return (
    <div className="error-box" role="alert">
      <strong>Mole reported an error</strong>
      <pre>{error}</pre>
    </div>
  );
}

/** Raw CLI output, auto-scrolling to the newest line. */
export function TaskLog({ lines }: { lines: TaskLine[] }) {
  const ref = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);
  return (
    <pre ref={ref} className="log">
      {lines.length === 0 ? (
        <span className="muted">Waiting for output…</span>
      ) : (
        lines.map((l, i) => (
          <div key={i} className={`${l.stream === 'stderr' ? 'log-err' : ''} ${/^\s*➤/.test(l.line) ? 'log-step' : ''}`}>
            {l.line}
          </div>
        ))
      )}
    </pre>
  );
}
