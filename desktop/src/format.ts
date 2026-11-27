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

/** "3 days ago" for an RFC 3339 time; passes other text through unchanged. */
export function relativeTime(value: string): string {
  const t = Date.parse(value);
  if (Number.isNaN(t)) return value;
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  const units: [number, string][] = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  for (const [secs, name] of units) {
    const n = Math.floor(s / secs);
    if (n >= 1) return `${n} ${name}${n > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}
