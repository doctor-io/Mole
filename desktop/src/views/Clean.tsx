import { useEffect, useState } from 'react';
import { api } from '../api';
import { Confirm } from '../components/Confirm';
import { Icon } from '../components/icons';
import { AnimatedNumber, SuccessMark } from '../components/motion';
import { TaskProgress } from '../components/TaskProgress';
import { Card, PageHeader } from '../components/ui';
import { bytes, tildify } from '../format';
import { parseHumanSize } from '../shared/cleanPreview';
import type { CleanPreview } from '../shared/types';
import { useTaskFinished, useTaskOf, type Task } from '../tasks';

const KINDS = ['clean', 'clean-preview'] as const;

export function Clean() {
  const { mine, busy, run, cancel, dismiss } = useTaskOf([...KINDS]);
  const [preview, setPreview] = useState<CleanPreview | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ freed: number; label: string } | null>(null);

  const loadPreview = async () => setPreview(await api.cleanPreview());
  useEffect(() => {
    void loadPreview();
  }, []);

  useTaskFinished([...KINDS], (t: Task) => {
    void loadPreview();
    if (t.kind === 'clean' && t.state === 'done') {
      const line = [...t.lines].reverse().find((l) => /^Removed:/.test(l.line.trim()))?.line.trim() ?? '';
      const m = /Removed:\s*([\d.]+\s*[KMGT]?B)/i.exec(line);
      setResult({ freed: m ? parseHumanSize(m[1].replace(/\s/g, '')) : 0, label: line.replace(/^Removed:\s*/, '') });
    }
    if (t.kind === 'clean-preview') setResult(null);
  });

  const running = mine?.state === 'running';
  const scan = () => {
    setResult(null);
    void run('clean-preview');
  };

  const sorted = preview ? [...preview.sections].sort((a, b) => b.bytes - a.bytes) : [];
  const maxSection = sorted[0]?.bytes || 1;

  return (
    <div className="page">
      <PageHeader
        title="Clean"
        subtitle="Caches, logs, browser leftovers and developer junk. Always previewed first."
        actions={
          <>
            <button className="btn" onClick={() => api.openInTerminal(['clean', '--whitelist'])} title="Opens mo clean --whitelist in Terminal">
              <Icon.shield /> Protected
            </button>
            {preview && (
              <button className="btn" disabled={busy} onClick={scan}>
                <Icon.refresh /> Rescan
              </button>
            )}
          </>
        }
      />

      {mine && mine.state !== 'done' && (
        <TaskProgress task={mine} onCancel={cancel} onDismiss={dismiss} />
      )}

      {!running && result && (
        <section className="card done-hero">
          <SuccessMark size={64} />
          <div>
            <span className="eyebrow">Cleanup complete</span>
            <div className="hero-number">
              {result.freed ? <AnimatedNumber value={result.freed} format={(n) => bytes(n, 2)} duration={1400} /> : 'Done'}
              <span className="hero-unit"> freed</span>
            </div>
            <p className="muted">{result.label || 'Details are in History.'}</p>
          </div>
          <button className="btn" onClick={scan}><Icon.search /> Scan again</button>
        </section>
      )}

      {!running && !preview && !result && (
        <section className="scan-stage">
          <button className="scan-orb" onClick={scan} disabled={busy} aria-label="Scan for junk">
            <span className="scan-orb-glow" />
            <span className="scan-orb-face">
              <Icon.sparkle />
              <span>Scan</span>
            </span>
          </button>
          <p className="muted">Runs <code>mole clean --dry-run</code>. Nothing is deleted until you choose to clean.</p>
        </section>
      )}

      {!running && preview && !result && (
        <section className="card reclaim-hero">
          <div className="reclaim-total">
            <span className="eyebrow">Ready to reclaim</span>
            <div className="hero-number">
              <AnimatedNumber value={preview.totalBytes} format={(n) => bytes(n, 2)} duration={1200} />
            </div>
            <span className="muted small">
              {preview.totalItems.toLocaleString()} items · {preview.sections.length} categories
              {preview.generatedAt && ` · scanned ${preview.generatedAt.slice(11, 16)}`}
            </span>
            <button className="btn btn-primary btn-large" disabled={busy || preview.totalItems === 0} onClick={() => setConfirming(true)}>
              <Icon.sparkle /> Clean now
            </button>
          </div>
          <div className="reclaim-bars">
            {sorted.filter((s) => s.bytes > 0).slice(0, 6).map((s, i) => (
              <div key={s.name} className="reclaim-bar" style={{ ['--i' as string]: i }}>
                <div className="row between small">
                  <span className="truncate">{s.name}</span>
                  <span className="tabular muted">{bytes(s.bytes)}</span>
                </div>
                <div className="bar bar-thin"><div className="bar-fill tone-accent" style={{ width: `${Math.max(2, (s.bytes / maxSection) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
      )}

      {!running && preview && !result && (
        <Card title="What will be removed" extra={<span className="muted small">Open a category to review, reveal anything in Finder</span>}>
          <div className="sections">
            {sorted.map((s) => {
              const isOpen = open[s.name] ?? false;
              return (
                <div key={s.name} className={`section ${isOpen ? 'section-open' : ''}`}>
                  <button className="section-head" onClick={() => setOpen((o) => ({ ...o, [s.name]: !isOpen }))} aria-expanded={isOpen}>
                    <span className={`chev ${isOpen ? 'chev-open' : ''}`}><Icon.chevron /></span>
                    <span className="grow">{s.name}</span>
                    <span className="muted small">{s.fileCount.toLocaleString()} {s.fileCount === 1 ? 'item' : 'items'}</span>
                    <span className="tabular section-size">{bytes(s.bytes)}</span>
                  </button>
                  <div className="collapse">
                    <ul className="section-items">
                      {s.items.map((it) => (
                        <li key={it.path} className={it.countedUnder ? 'nested' : undefined}>
                          <span className="truncate grow" title={it.path}>{tildify(it.path)}</span>
                          {it.note && <span className="muted small">{it.note}</span>}
                          <span className="tabular muted small">{it.sizeLabel ?? 'size unknown'}</span>
                          <button className="icon-btn" title="Reveal in Finder" onClick={() => api.reveal(it.path)}><Icon.eye /></button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="note-row">
        <Icon.lock />
        <p className="small muted grow">
          Burrow cleans <strong>user-level</strong> items. System caches need your admin password, so a full clean runs in Terminal.
        </p>
        <button className="btn btn-small" onClick={() => api.openInTerminal(['clean'])}><Icon.terminal /> Full clean</button>
      </div>

      {confirming && preview && (
        <Confirm
          icon={<Icon.sparkle />}
          title={`Clean ${bytes(preview.totalBytes, 2)}?`}
          confirmLabel="Clean now"
          danger
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            setResult(null);
            void run('clean');
          }}
        >
          Mole rescans and removes the items in this preview. Most are caches that apps rebuild. Your Trash is emptied unless you marked it Protected.
        </Confirm>
      )}
    </div>
  );
}
