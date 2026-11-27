export function bytes(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return '—';
  if (n < 1000) return `${Math.round(n)} B`;
  const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
  let v = n;
  let i = -1;
  do {
    v /= 1000;
    i++;
  } while (v >= 1000 && i < units.length - 1);
  return `${v.toFixed(v >= 100 ? 0 : digits)} ${units[i]}`;
}

export const pct = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n)}%`);
export const rate = (mbs: number) => (mbs >= 1 ? `${mbs.toFixed(1)} MB/s` : `${Math.round(mbs * 1000)} KB/s`);

export function tildify(p: string): string {
  return p.replace(/^\/Users\/[^/]+(?=\/|$)/, '~');
}

/** Colour band for a 0–100 load-style value. */
export function level(v: number, warn = 70, crit = 90): 'ok' | 'warn' | 'crit' {
  return v >= crit ? 'crit' : v >= warn ? 'warn' : 'ok';
}
