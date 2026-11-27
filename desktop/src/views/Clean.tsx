import { useEffect, useState } from 'react';
import { api } from '../api';
import { Icon } from '../components/icons';
import { Card, Empty, PageHeader, TaskLog } from '../components/ui';
import { Confirm } from '../components/Confirm';
import { bytes, tildify } from '../format';
import type { CleanPreview } from '../shared/types';
import { useTask } from '../useTask';

export function Clean() {
  const [preview, setPreview] = useState<CleanPreview | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const task = useTask(() => void loadPreview());

  async function loadPreview() {
    setPreview(await api.cleanPreview());
  }
  useEffect(() => {
    void loadPreview();
  }, []);

  const scanning = task.running && task.kind === 'clean-preview';
  const cleaning = task.running && task.kind === 'clean';
  const finishedClean = task.kind === 'clean' && task.state === 'done';
  const summary = [...task.lines].reverse().find((l) => /^(Removed|Potential space):/.test(l.line.trim()))?.line.trim();

  return (
    <div className="page">
      <PageHeader
        title="Clean"
        subtitle="Caches, logs, browser leftovers and developer junk. Always previewed first."
        actions={
          <>
            <button className="btn" onClick={() => api.openInTerminal(['clean', '--whitelist'])} title="Opens mo clean --whitelist in Terminal">
              Protected paths…
            </button>
            <button className="btn" disabled={task.running} onClick={() => { setShowLog(true); void task.run('clean-preview'); }}>
              <Icon.search /> {preview ? 'Rescan' : 'Scan'}
            </button>
            <button
              className="btn btn-primary"
              disabled={task.running || !preview || preview.totalItems === 0}
              onClick={() => setConfirming(true)}
            >
              <Icon.sparkle /> Clean now
            </button>
          </>
        }
      />

      {preview && !finishedClean && (
        <div className="hero">
          <div>
            <span className="muted small">Reclaimable</span>
            <div className="hero-number">{bytes(preview.totalBytes, 2)}</div>
            <span className="muted small">
              {preview.totalItems.toLocaleString()} items in {preview.sections.length} categories
              {preview.generatedAt && ` · scanned ${preview.generatedAt}`}
            </span>
          </div>
          <div className="hero-bars">
            {preview.sections
              .filter((s) => s.bytes > 0)
              .sort((a, b) => b.bytes - a.bytes)
              .slice(0, 5)
              .map((s) => (
                <div key={s.name} className="hero-bar" title={`${s.name}: ${bytes(s.bytes)}`}>
                  <span className="small truncate">{s.name}</span>
                  <div className="bar bar-thin"><div className="bar-fill tone-accent" style={{ width: `${(s.bytes / preview.totalBytes) * 100}%` }} /></div>
                  <span className="small muted num">{bytes(s.bytes)}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {finishedClean && (
        <div className="hero hero-done">
          <div>
            <span className="muted small">Done</span>
            <div className="hero-number">{summary ?? 'Cleanup finished'}</div>
            <span className="muted small">Details are in History. Rescan to see what is left.</span>
          </div>
        </div>
      )}

      {(showLog || task.running) && (
        <TaskLog
          lines={task.lines}
          state={task.state}
          title={task.kind === 'clean' ? 'mo clean' : 'mo clean --dry-run'}
          onCancel={task.cancel}
        />
      )}

      {!preview && !scanning && (
        <Empty icon={<Icon.sparkle />} title="Nothing scanned yet">
          Scan runs <code>mo clean --dry-run</code>. Nothing is deleted until you press Clean now.
        </Empty>
      )}

      {preview && !cleaning && (
        <Card title="What will be removed" extra={<span className="muted small">Reveal any row in Finder before you clean</span>}>
          <div className="sections">
            {preview.sections.map((s) => {
              const isOpen = open[s.name] ?? false;
              return (
                <div key={s.name} className="section">
                  <button className="section-head" onClick={() => setOpen((o) => ({ ...o, [s.name]: !isOpen }))} aria-expanded={isOpen}>
                    <span className={`chev ${isOpen ? 'chev-open' : ''}`}><Icon.chevron /></span>
                    <span className="grow">{s.name}</span>
                    <span className="muted small">{s.fileCount.toLocaleString()} {s.fileCount === 1 ? "item" : "items"}</span>
                    <span className="num section-size">{bytes(s.bytes)}</span>
                  </button>
                  {isOpen && (
                    <ul className="section-items">
                      {s.items.map((it) => (
                        <li key={it.path} className={it.countedUnder ? 'nested' : undefined}>
                          <span className="truncate grow" title={it.path}>{tildify(it.path)}</span>
                          {it.note && <span className="muted small">{it.note}</span>}
                          <span className="num muted small">{it.sizeLabel ?? 'size unknown'}</span>
                          <button className="icon-btn" title="Reveal in Finder" onClick={() => api.reveal(it.path)}><Icon.eye /></button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card className="note-card">
        <p className="small muted">
          Burrow runs Mole without a terminal, so it cleans <strong>user-level</strong> items and skips system caches that need an admin
          password. For a full clean including system caches, run it in Terminal where Mole can ask for your password.
        </p>
        <button className="btn btn-small" onClick={() => api.openInTerminal(['clean'])}>
          <Icon.terminal /> Full clean in Terminal
        </button>
      </Card>

      {confirming && preview && (
        <Confirm
          title={`Clean ${bytes(preview.totalBytes, 2)}?`}
          confirmLabel="Clean now"
          danger
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            setShowLog(true);
            void task.run('clean');
          }}
        >
          Mole rescans and removes the items in the preview. Most are caches that apps rebuild. Your Trash is emptied unless you protected
          it under Protected paths.
        </Confirm>
      )}
    </div>
  );
}
