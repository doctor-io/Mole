import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { Icon } from '../components/icons';
import { AppIcon } from '../components/AppIcon';
import { SkeletonRows } from '../components/motion';
import { Card, ErrorBox, PageHeader } from '../components/ui';
import { parseHumanSize } from '../shared/cleanPreview';
import type { AppEntry } from '../shared/types';

type Sort = 'name' | 'size';

export function Apps() {
  const [apps, setApps] = useState<AppEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('size');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  async function load() {
    setApps(null);
    setError(null);
    try {
      setApps(await api.apps());
    } catch (e) {
      setError((e as Error).message);
      setApps([]);
    }
  }
  useEffect(() => {
    void load();
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (apps ?? []).filter((a) => !q || a.name.toLowerCase().includes(q) || a.bundle_id.toLowerCase().includes(q));
    return list.sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : parseHumanSize(b.size) - parseHumanSize(a.size),
    );
  }, [apps, query, sort]);

  const toggle = (path: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const chosen = (apps ?? []).filter((a) => selected.has(a.path));

  function uninstall(dryRun: boolean) {
    const names = chosen.map((a) => a.uninstall_name);
    void api.openInTerminal(['uninstall', ...(dryRun ? ['--dry-run'] : []), ...names]);
  }

  return (
    <div className="page">
      <PageHeader
        title="Apps"
        subtitle={apps && apps.length ? `${apps.length} apps installed · remove any app with its caches, preferences and launch agents` : 'Remove apps with their caches, preferences and launch agents'}
        actions={
          <button className="btn" onClick={load} disabled={!apps}>
            <Icon.refresh /> Refresh
          </button>
        }
      />
      {error && <ErrorBox error={error} />}

      <div className="toolbar">
        <label className="search">
          <Icon.search />
          <input placeholder="Search apps or bundle IDs" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="segmented" role="tablist">
          <button role="tab" aria-selected={sort === 'size'} onClick={() => setSort('size')}>Size</button>
          <button role="tab" aria-selected={sort === 'name'} onClick={() => setSort('name')}>Name</button>
        </div>
      </div>

      <Card className="apps-card">
        {!apps ? (
          <SkeletonRows rows={9} avatar />
        ) : (
          <table className="table table-apps">
            <thead>
              <tr>
                <th style={{ width: 32 }} />
                <th>App</th>
                <th>Source</th>
                <th className="num">Size</th>
                <th style={{ width: 40 }} />
              </tr>
            </thead>
            <tbody>
              {visible.map((a) => (
                <tr key={a.path} className={selected.has(a.path) ? 'selected' : undefined} onClick={() => toggle(a.path)}>
                  <td><input type="checkbox" checked={selected.has(a.path)} onChange={() => toggle(a.path)} onClick={(e) => e.stopPropagation()} aria-label={`Select ${a.name}`} /></td>
                  <td>
                    <div className="row gap-12">
                      <AppIcon path={a.path} />
                      <div className="grow">
                        <div className="truncate"><strong>{a.name}</strong></div>
                        <div className="muted small truncate">{a.bundle_id}</div>
                      </div>
                    </div>
                  </td>
                  <td><span className={`tag ${a.source === 'Homebrew' ? 'tag-brew' : ''}`}>{a.source}</span></td>
                  <td className="num">{a.size || '—'}</td>
                  <td>
                    <button className="icon-btn" title="Reveal in Finder" onClick={(e) => { e.stopPropagation(); void api.reveal(a.path); }}><Icon.eye /></button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td colSpan={5} className="muted small pad">No apps match.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </Card>

      {chosen.length > 0 && (
        <div className="action-bar" key="bar">
          <span>
            <strong>{chosen.length}</strong> selected · <span className="muted">{chosen.map((a) => a.name).join(', ')}</span>
          </span>
          <div className="row gap-8">
            <button className="btn" onClick={() => setSelected(new Set())}>Clear</button>
            <button className="btn" onClick={() => uninstall(true)}><Icon.eye /> Preview leftovers</button>
            <button className="btn btn-danger" onClick={() => uninstall(false)}><Icon.terminal /> Uninstall in Terminal</button>
          </div>
        </div>
      )}

      <p className="small muted footnote">
        Uninstalls open in Terminal on purpose. Mole asks you to review the app and every leftover there before anything moves to the Trash.
      </p>
    </div>
  );
}
