import type { TaskLine } from './shared/types';

export interface Progress {
  /** 0–1 when the step list is known, otherwise null (indeterminate). */
  fraction: number | null;
  /** Steps Mole announced so far ("➤ Browsers"), in order. */
  seen: string[];
  current: string | null;
  /** Index of `current` in the plan, -1 when unknown. */
  index: number;
  /** Most recent non-heading line, for the live subtitle. */
  detail: string | null;
}

const STEP_RE = /^\s*➤\s+(.+?)\s*$/;

export function stepName(line: string): string | null {
  return STEP_RE.exec(line)?.[1] ?? null;
}

/**
 * Turns streamed output into progress. Mole prints "➤ <Section>" when each
 * clean section or optimize task starts; with the expected order from the
 * plan, the bar moves through real work instead of guessing from time.
 */
export function computeProgress(lines: TaskLine[], plan: string[] | null, finished: boolean): Progress {
  const seen: string[] = [];
  let detail: string | null = null;
  for (const l of lines) {
    const s = stepName(l.line);
    if (s) seen.push(s);
    else if (l.line.trim()) detail = l.line.trim();
  }
  const current = seen.at(-1) ?? null;

  if (!plan || plan.length === 0) {
    return { fraction: finished ? 1 : null, seen, current, index: -1, detail };
  }
  // Furthest planned step reached; optional steps that never appear are skipped.
  let index = -1;
  for (const s of seen) index = Math.max(index, plan.indexOf(s));
  // Inside a step, count it as half done so the bar keeps moving.
  const fraction = finished ? 1 : index < 0 ? 0.02 : Math.min(0.98, (index + 0.5) / plan.length);
  return { fraction, seen, current, index, detail };
}

export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
