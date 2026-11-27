import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { AnimatedNumber, Skeleton } from '../components/motion';
import { Bar, Card, ErrorBox, PageHeader, Ring, Sparkline } from '../components/ui';
import { bytes, level, pct, rate } from '../format';
import type { StatusSnapshot } from '../shared/types';

const HISTORY = 40;

export function Dashboard({ intervalSec, active }: { intervalSec: number; active: boolean }) {
  const [snap, setSnap] = useState<StatusSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hist = useRef({ cpu: [] as number[], mem: [] as number[], rx: [] as number[], tx: [] as number[] });

  useEffect(() => {
    if (!active) return;
    let alive = true;
    let timer: number | undefined;
    const tick = async () => {
      try {
        const s = await api.status();
        if (!alive) return;
        const h = hist.current;
        const push = (arr: number[], v: number) => {
          arr.push(v);
          if (arr.length > HISTORY) arr.shift();
        };
        push(h.cpu, s.cpu.usage);
        push(h.mem, s.memory.used_percent);
        push(h.rx, (s.network ?? []).reduce((n, i) => n + i.rx_rate_mbs, 0));
        push(h.tx, (s.network ?? []).reduce((n, i) => n + i.tx_rate_mbs, 0));
        setSnap(s);
        setError(null);
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
      // Schedule after completion so slow snapshots never overlap.
      if (alive) timer = window.setTimeout(tick, Math.max(1, intervalSec) * 1000);
    };
    void tick();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [intervalSec, active]);

  if (!snap) {
    return (
      <div className="page">
        <PageHeader title="Status" subtitle="Live system health from mo status" />
        {error ? (
          <ErrorBox error={error} />
        ) : (
          <div className="grid grid-dash">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <section key={i} className={`card ${i === 4 ? 'span-2' : ''}`}>
                <Skeleton w="40%" h={12} />
                <Skeleton h={40} r={10} />
                <Skeleton w="70%" h={10} />
              </section>
            ))}
          </div>
        )}
      </div>
    );
  }

  const h = hist.current;
  const rx = h.rx.at(-1) ?? 0;
  const tx = h.tx.at(-1) ?? 0;
  const bat = snap.batteries?.[0];
  const gpu = snap.gpu?.[0];

  return (
    <div className="page">
      <PageHeader
        title="Status"
        subtitle={`${snap.hardware.model} · ${snap.hardware.cpu_model} · ${snap.hardware.os_version}`}
        actions={<span className="muted small">Up {snap.uptime} · {snap.procs} processes</span>}
      />
      {error && <ErrorBox error={error} />}

      <div className="grid grid-dash">
        <Card className="health-card">
          <Ring value={snap.health_score} label={<AnimatedNumber value={snap.health_score} />} sub="health" />
          <div>
            <h2>System health</h2>
            <p className="muted">{snap.health_score_msg || 'All good'}</p>
            <dl className="kv">
              <dt>Memory</dt><dd>{snap.hardware.total_ram}</dd>
              <dt>Disk</dt><dd>{snap.hardware.disk_size}</dd>
              <dt>Display</dt><dd>{snap.hardware.refresh_rate || '—'}</dd>
              <dt>Trash</dt><dd>{bytes(snap.trash_size)}</dd>
            </dl>
          </div>
        </Card>

        <Card title="CPU" extra={<span className="metric"><AnimatedNumber value={snap.cpu.usage} duration={600} format={(n) => `${Math.round(n)}%`} /></span>}>
          <Sparkline data={h.cpu} max={100} />
          <div className="cores">
            {snap.cpu.per_core.map((v, i) => (
              <div key={i} className="core" title={`Core ${i + 1}: ${pct(v)}`}>
                <div className={`core-fill tone-${level(v)}`} style={{ height: `${Math.min(100, v)}%` }} />
              </div>
            ))}
          </div>
          <p className="muted small">
            Load {snap.cpu.load1.toFixed(2)} / {snap.cpu.load5.toFixed(2)} / {snap.cpu.load15.toFixed(2)}
            {snap.cpu.p_core_count > 0 && ` · ${snap.cpu.p_core_count}P + ${snap.cpu.e_core_count}E cores`}
          </p>
        </Card>

        <Card title="Memory" extra={<span className="metric"><AnimatedNumber value={snap.memory.used_percent} duration={600} format={(n) => `${Math.round(n)}%`} /></span>}>
          <Sparkline data={h.mem} max={100} />
          <Bar value={snap.memory.used_percent} tone={level(snap.memory.used_percent, 80, 92)} />
          <p className="muted small">
            {bytes(snap.memory.used)} of {bytes(snap.memory.total)} · swap {bytes(snap.memory.swap_used)}
            {snap.memory.pressure && ` · pressure ${snap.memory.pressure}`}
          </p>
        </Card>

        <Card title="Network" extra={<span className="metric small-metric">↓ {rate(rx)} · ↑ {rate(tx)}</span>}>
          <Sparkline data={h.rx} />
          <p className="muted small">
            {(snap.network ?? []).map((n) => `${n.name} ${n.ip || ''}`).join(' · ') || 'No active interface'}
          </p>
          <p className="muted small">Disk I/O · read {rate(snap.disk_io.read_rate)} · write {rate(snap.disk_io.write_rate)}</p>
        </Card>

        <Card title="Disks" className="span-2">
          <div className="stack gap-12">
            {(snap.disks ?? []).map((d) => (
              <div key={d.mount}>
                <div className="row between small">
                  <span>
                    <strong>{d.mount === '/' ? 'Macintosh HD' : d.mount.replace('/Volumes/', '')}</strong>
                    <span className="muted"> · {d.fstype}{d.external ? ' · external' : ''}</span>
                  </span>
                  <span className="muted">
                    {bytes(d.total - d.used)} free of {bytes(d.total)}
                    {d.purgeable ? ` · ${bytes(d.purgeable)} purgeable` : ''}
                  </span>
                </div>
                <Bar value={d.used_percent} tone={level(d.used_percent, 80, 92)} />
              </div>
            ))}
          </div>
        </Card>

        <Card title="Power & thermals">
          <dl className="kv">
            {bat && (
              <>
                <dt>Battery</dt>
                <dd>{pct(bat.percent)} · {bat.status}{bat.time_left ? ` · ${bat.time_left}` : ''}</dd>
                <dt>Health</dt>
                <dd>{bat.health} · {bat.capacity}% · {bat.cycle_count} cycles</dd>
              </>
            )}
            <dt>CPU temp</dt><dd>{snap.thermal.cpu_temp ? `${snap.thermal.cpu_temp.toFixed(0)}°C` : '—'}</dd>
            {gpu && (<><dt>GPU</dt><dd>{pct(gpu.usage)}{snap.thermal.gpu_temp ? ` · ${snap.thermal.gpu_temp.toFixed(0)}°C` : ''}</dd></>)}
            <dt>Fans</dt><dd>{snap.thermal.fan_count ? `${snap.thermal.fan_speed} rpm` : 'Fanless'}</dd>
            <dt>Power</dt><dd>{snap.thermal.system_power ? `${snap.thermal.system_power.toFixed(1)} W` : '—'}</dd>
          </dl>
        </Card>

        <Card title="Top processes" className="span-2">
          <table className="table">
            <thead>
              <tr><th>Process</th><th className="num">PID</th><th className="num">CPU</th><th className="num">Memory</th></tr>
            </thead>
            <tbody>
              {(snap.top_processes ?? []).slice(0, 8).map((p) => (
                <tr key={p.pid}>
                  <td className="truncate" title={p.command || p.name}>{p.name}</td>
                  <td className="num muted">{p.pid}</td>
                  <td className="num">{p.cpu.toFixed(1)}%</td>
                  <td className="num">{p.memory_bytes ? bytes(p.memory_bytes) : `${p.memory.toFixed(1)}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
