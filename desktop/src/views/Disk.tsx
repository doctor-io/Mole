import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { Icon } from '../components/icons';
import { SkeletonRows, useElapsed } from '../components/motion';
import { Card, ErrorBox, PageHeader } from '../components/ui';
import { formatElapsed } from '../progress';
import { bytes, relativeTime, tildify } from '../format';
import type { AnalyzeEntry, AnalyzeResult } from '../shared/types';

type Measure = 'queued' | 'running' | 'failed';

// null = Mole's overview of the home folder and common locations.
type Loc = string | null;

export function Disk() {
  const [stack, setStack] = useState<Loc[]>([null]);
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadStart, setLoadStart] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const cache = useRef(new Map<string, AnalyzeResult>());
  // Overview rows Mole could not size within its 30 s JSON budget (OrbStack's
  // data image, a huge Library) get measured afterwards, one folder at a time.
  const [measure, setMeasure] = useState<Record<string, Measure>>({});
  const generation = useRef(0);
  const current = stack[stack.length - 1];

  function patchEntry(key: string, path: string, patch: Partial<AnalyzeEntry>) {
    const r = cache.current.get(key);
    if (!r?.entries) return;
    const entries = r.entries.map((e) => (e.path === path ? { ...e, ...patch } : e));
    const next = { ...r, entries, total_size: entries.reduce((n, e) => n + Math.max(0, e.size), 0) };
    cache.current.set(key, next);
    if (generation.current === gen.get(key)) setResult(next);
  }
  const gen = useRef(new Map<string, number>()).current;

  async function measureUnsized(key: string, r: AnalyzeResult, myGen: number) {
    const todo = (r.entries ?? []).filter(needsMeasure).map((e) => e.path);
    if (!todo.length) return;
    setMeasure((m) => ({ ...m, ...Object.fromEntries(todo.map((p) => [p, 'queued' as Measure])) }));
    for (const p of todo) {
      if (generation.current !== myGen) return;
      setMeasure((m) => ({ ...m, [p]: 'running' }));
      try {
        const sub = await api.analyze(p);
        patchEntry(key, p, { size: sub.total_size, scan_status: sub.scan_status ?? 'complete' });
        setMeasure((m) => {
          const { [p]: _, ...rest } = m;
          return rest;
        });
      } catch {
        setMeasure((m) => ({ ...m, [p]: 'failed' }));
      }
    }
  }

  async function load(loc: Loc, force = false) {
    const key = loc ?? '__overview__';
    if (!force && cache.current.has(key)) {
      const myGen = ++generation.current;
      gen.set(key, myGen);
      const r = cache.current.get(key)!;
      setResult(r);
      void measureUnsized(key, r, myGen);
      return;
    }
    const myGen = ++generation.current;
    gen.set(key, myGen);
    setLoading(true);
    setLoadStart(Date.now());
    setError(null);
    try {
      // A forced load is the Rescan button: ask Mole to measure again.
      const r = await api.analyze(loc ?? undefined, force);
      cache.current.set(key, r);
      if (generation.current !== myGen) return;
      setResult(r);
      void measureUnsized(key, r, myGen);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(current);
  }, [current]);

  const go = (p: string) => setStack((s) => [...s, p]);
  const up = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));

  async function pick() {
    const p = await api.pickFolder();
    if (p) setStack([null, p]);
  }

  async function trash(p: string) {
    try {
      await api.trash(p);
      // Sizes above this folder are now stale.
      cache.current.clear();
      void load(current, true);
    } catch (e) {
      if (!(e as Error).message.includes('cancelled')) setError((e as Error).message);
    }
  }

  // Sized rows by size; rows still being measured follow, then jump into place.
  const entries = [...(result?.entries ?? [])].sort((a, b) => Number(needsMeasure(a)) - Number(needsMeasure(b)) || b.size - a.size);
  const max = Math.max(1, ...entries.map((e) => e.size));
  const pending = Object.values(measure).filter((m) => m !== 'failed').length;

  return (
    <div className="page">
      <PageHeader
        title="Disk"
        subtitle="See what takes up space, folder by folder"
        actions={
          <>
            <button className="btn" onClick={pick}><Icon.folder /> Choose folder…</button>
            <button className="btn" onClick={() => load(current, true)} disabled={loading}><Icon.refresh /> Rescan</button>
          </>
        }
      />

      <nav className="crumbs" aria-label="Location">
        <button className="icon-btn" onClick={up} disabled={stack.length <= 1} title="Up"><Icon.up /></button>
        {stack.map((loc, i) => (
          <span key={i} className="crumb">
            {i > 0 && <span className="muted">/</span>}
            <button className="link" onClick={() => setStack((s) => s.slice(0, i + 1))} disabled={i === stack.length - 1}>
              {loc === null ? 'Overview' : i === 1 ? tildify(loc) : loc.split('/').pop()}
            </button>
          </span>
        ))}
        {result && (
          <span className="grow end muted small">
            {pending > 0 && <span className="measuring-chip"><span className="spinner" style={{ width: 10, height: 10 }} /> measuring {pending} more · </span>}
            {bytes(result.total_size)}{result.total_files ? ` · ${result.total_files.toLocaleString()} files` : ''}
          </span>
        )}
      </nav>

      {error && <ErrorBox error={error} />}

      <div className="grid grid-disk">
        <Card className="disk-list">
          {loading && <ScanBanner since={loadStart} label={current ? tildify(current) : 'your home folder'} />}
          {loading && <SkeletonRows rows={8} avatar />}
          {!loading && (
            <ul className="entries">
              {entries.map((e) => {
                const m = measure[e.path];
                const unsized = needsMeasure(e);
                return (
                <li key={e.path} className={unsized ? 'entry-unsized' : undefined}>
                  <button className="entry" onClick={() => e.is_dir && go(e.path)} disabled={!e.is_dir} title={e.path}>
                    <span className="entry-icon">{e.is_dir ? <Icon.folder /> : <Icon.file />}</span>
                    <span className="entry-main">
                      <span className="row gap-8">
                        <span className="truncate">{e.name}</span>
                        {e.cleanable && <span className="tag">cleanable</span>}
                      </span>
                      {unsized && m !== 'failed' ? (
                        <span className="progress-track indeterminate thin"><span className="progress-fill" /></span>
                      ) : (
                        <span className="bar bar-thin"><span className="bar-fill tone-accent" style={{ width: `${(Math.max(0, e.size) / max) * 100}%` }} /></span>
                      )}
                    </span>
                    <span className="entry-meta">
                      {unsized ? (
                        m === 'failed' ? <span className="small warn-text">Couldn't measure</span> : <span className="small muted">{m === 'running' ? 'Measuring…' : 'Queued'}</span>
                      ) : (
                        <span className="num">{bytes(e.size)}{e.scan_status === 'partial' ? '+' : ''}</span>
                      )}
                      {e.last_access && <span className="muted small">{relativeTime(e.last_access)}</span>}
                    </span>
                  </button>
                  <div className={`entry-actions ${m === 'failed' ? 'entry-actions-on' : ''}`}>
                    {m === 'failed' && result && (
                      <button className="icon-btn" title="Try measuring again" onClick={() => measureUnsized(current ?? '__overview__', { ...result, entries: [e] }, generation.current)}><Icon.refresh /></button>
                    )}
                    <button className="icon-btn" title="Reveal in Finder" onClick={() => api.reveal(e.path)}><Icon.eye /></button>
                    {!result?.overview && <button className="icon-btn danger" title="Move to Trash" onClick={() => trash(e.path)}><Icon.trash /></button>}
                  </div>
                </li>
                );
              })}
              {entries.length === 0 && <li className="muted small pad">Empty folder.</li>}
            </ul>
          )}
        </Card>

        <Card title="Largest files">
          <ul className="large-files">
            {loading && <SkeletonRows rows={3} />}
            {!loading && (result?.large_files ?? []).map((f) => (
              <li key={f.path}>
                <span className="truncate grow" title={f.path}>{f.name}<br /><span className="muted small">{tildify(f.path)}</span></span>
                <span className="num small">{bytes(f.size)}</span>
                <button className="icon-btn" title="Reveal in Finder" onClick={() => api.reveal(f.path)}><Icon.eye /></button>
              </li>
            ))}
            {!loading && !(result?.large_files ?? []).length && <li className="muted small">No large files reported here.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function ScanBanner({ since, label }: { since: number; label: string }) {
  const elapsed = useElapsed(since, null);
  return (
    <div className="scan-banner">
      <div className="row between small">
        <span>Measuring <strong>{label}</strong></span>
        <span className="tabular muted">{formatElapsed(elapsed)}</span>
      </div>
      <div className="progress-track indeterminate thin"><div className="progress-fill" /></div>
      {elapsed > 8000 && <p className="muted small swap-in">Large folders take a while the first time. Mole caches the result for next time.</p>}
    </div>
  );
}

/** Mole returns 0 with "unavailable" when a row ran out of time or could not be read. */
function needsMeasure(e: AnalyzeEntry): boolean {
  return e.is_dir && e.scan_status === 'unavailable' && e.size <= 0;
}
