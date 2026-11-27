import { useEffect, useRef, useState, type CSSProperties } from 'react';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/** Tweens a number on change, like the counters in system apps. */
export function useAnimatedNumber(target: number, duration = 900): number {
  const [value, setValue] = useState(reduceMotion() ? target : 0);
  const from = useRef(value);
  useEffect(() => {
    if (reduceMotion()) {
      setValue(target);
      return;
    }
    const start = performance.now();
    const origin = from.current;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const v = origin + (target - origin) * easeOutExpo(t);
      from.current = v;
      setValue(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

export function AnimatedNumber({ value, format = (n) => String(Math.round(n)), duration }: { value: number; format?: (n: number) => string; duration?: number }) {
  const v = useAnimatedNumber(value, duration);
  return <span className="tabular">{format(v)}</span>;
}

export function Skeleton({ w = '100%', h = 14, r = 7, style }: { w?: number | string; h?: number; r?: number; style?: CSSProperties }) {
  return <span className="skeleton" style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden />;
}

export function SkeletonRows({ rows = 6, avatar = false }: { rows?: number; avatar?: boolean }) {
  return (
    <div className="skeleton-rows" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton-row" style={{ animationDelay: `${i * 60}ms` }}>
          {avatar && <Skeleton w={28} h={28} r={8} />}
          <div className="grow stack gap-6">
            <Skeleton w={`${55 + ((i * 17) % 35)}%`} h={12} />
            <Skeleton w={`${25 + ((i * 23) % 30)}%`} h={9} />
          </div>
          <Skeleton w={56} h={12} />
        </div>
      ))}
    </div>
  );
}

/** A check mark that draws itself, for completed work. */
export function SuccessMark({ size = 56 }: { size?: number }) {
  return (
    <svg className="success-mark" style={{ width: size, height: size }} viewBox="0 0 52 52" aria-hidden>
      <circle className="success-circle" cx="26" cy="26" r="24" fill="none" />
      <path className="success-check" fill="none" d="M15 27 l7 7 l15 -16" />
    </svg>
  );
}

/** Seconds since `since`, ticking while `running`. */
export function useElapsed(since: number, until: number | null): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (until) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [until]);
  return (until ?? now) - since;
}
