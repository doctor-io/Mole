import { useEffect, useState } from 'react';
import { api } from '../api';
import { Icon } from '../components/icons';
import { SkeletonRows } from '../components/motion';
import { Card, Empty, ErrorBox, PageHeader } from '../components/ui';
import { bytes, tildify } from '../format';
import type { HistoryResult } from '../shared/types';

export function History() {
  const [data, setData] = useState<HistoryResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      setData(await api.history(100));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="page">
      <PageHeader
        title="History"
        subtitle="Every Mole run and deletion, from mo history"
        actions={<button className="btn" onClick={load}><Icon.refresh /> Refresh</button>}
      />
      {error && <ErrorBox error={error} />}
      {!data && !error && (
        <div className="grid grid-history">
          <Card title="Sessions"><SkeletonRows rows={5} /></Card>
          <Card title="Deletion audit"><SkeletonRows rows={7} /></Card>
        </div>
      )}

      {data && (
        <div className="grid grid-history">
          <Card title="Sessions">
            {data.sessions.length === 0 ? (
              <Empty title="No runs yet" />
            ) : (
              <ul className="sessions">
                {data.sessions.map((s, i) => (
                  <li key={s.run_id ?? i}>
                    <span className={`tag tag-${s.command}`}>{s.command}</span>
                    <div className="grow">
                      <div>{s.started_at}</div>
                      <div className="muted small">
                        {s.items} items
                        {s.actions && ` · ${s.actions.removed} removed · ${s.actions.trashed} trashed`}
                        {s.actions?.failed ? ` · ${s.actions.failed} failed` : ''}
                        {!s.ended_at && ' · not finished'}
                      </div>
                    </div>
                    <strong className="num">{s.size}</strong>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Deletion audit">
            {data.deletions.length === 0 ? (
              <Empty title="Nothing deleted yet" />
            ) : (
              <table className="table">
                <thead>
                  <tr><th>When</th><th>Path</th><th>How</th><th className="num">Size</th></tr>
                </thead>
                <tbody>
                  {data.deletions.map((d, i) => (
                    <tr key={i}>
                      <td className="muted small nowrap">{d.timestamp}</td>
                      <td className="truncate" title={d.path}>{tildify(d.path)}</td>
                      <td className="small">{d.mode} · {d.status}</td>
                      <td className="num small">{d.size_kb == null ? '—' : bytes(d.size_kb * 1024)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
