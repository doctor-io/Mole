import { useEffect, useState } from 'react';
import { api, isMock } from './api';
import { Icon, type IconName } from './components/icons';
import type { MoleInfo, Settings as S } from './shared/types';
import { Apps } from './views/Apps';
import { Clean } from './views/Clean';
import { Dashboard } from './views/Dashboard';
import { Disk } from './views/Disk';
import { History } from './views/History';
import { Maintenance } from './views/Maintenance';
import { Settings } from './views/Settings';

type View = 'status' | 'clean' | 'disk' | 'apps' | 'maintenance' | 'history' | 'settings';

const NAV: { id: View; label: string; icon: IconName }[] = [
  { id: 'status', label: 'Status', icon: 'gauge' },
  { id: 'clean', label: 'Clean', icon: 'sparkle' },
  { id: 'disk', label: 'Disk', icon: 'disk' },
  { id: 'apps', label: 'Apps', icon: 'apps' },
  { id: 'maintenance', label: 'Maintenance', icon: 'bolt' },
  { id: 'history', label: 'History', icon: 'clock' },
];

function initialView(): View {
  try {
    const v = localStorage.getItem('burrow.view') as View | null;
    if (v && (NAV.some((n) => n.id === v) || v === 'settings')) return v;
  } catch {
    /* storage unavailable */
  }
  return 'status';
}

export function App() {
  const [view, setView] = useState<View>(initialView);
  const [info, setInfo] = useState<MoleInfo | null>(null);
  const [settings, setSettings] = useState<S>({ moPath: null, statusIntervalSec: 3 });
  // Views stay mounted after first visit so a running scan survives tab switches.
  const [visited, setVisited] = useState<Set<View>>(() => new Set([view]));

  useEffect(() => {
    void api.getSettings().then(setSettings);
  }, []);
  useEffect(() => {
    void api.info().then(setInfo);
  }, [settings.moPath]);

  function go(v: View) {
    setView(v);
    setVisited((s) => new Set(s).add(v));
    try {
      localStorage.setItem('burrow.view', v);
    } catch {
      /* ignore */
    }
  }

  const pages: Record<View, JSX.Element> = {
    status: <Dashboard intervalSec={settings.statusIntervalSec} active={view === 'status'} />,
    clean: <Clean />,
    disk: <Disk />,
    apps: <Apps />,
    maintenance: <Maintenance />,
    history: <History />,
    settings: <Settings info={info} settings={settings} onChange={setSettings} />,
  };

  return (
    <div className={`shell ${isMock ? 'is-browser' : ''}`}>
      <aside className="sidebar">
        <div className="drag-region" />
        <div className="brand">
          <span className="brand-mark"><Icon.burrow /></span>
          <span>Burrow</span>
        </div>
        <nav className="nav">
          {NAV.map((n) => {
            const I = Icon[n.icon];
            return (
              <button key={n.id} className={`nav-item ${view === n.id ? 'active' : ''}`} onClick={() => go(n.id)}>
                <I /> <span>{n.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <button className={`nav-item ${view === 'settings' ? 'active' : ''}`} onClick={() => go('settings')}>
            <Icon.gear /> <span>Settings</span>
          </button>
          <div className="cli-chip" title={info?.path ?? ''}>
            <span className={`dot ${info?.path ? 'dot-ok' : 'dot-bad'}`} />
            <span className="truncate">
              {info ? (info.path ? (info.source === 'fork' ? 'Fork' : 'mo') + (info.version ? ` · ${info.version.replace(/^Mole version\s*/i, '')}` : '') : 'Mole not found') : '…'}
            </span>
          </div>
        </div>
      </aside>
      <main className="content">
        <div className="drag-region" />
        {info && !info.path && (
          <div className="banner">
            Mole CLI not found. Run <code>make build</code> in your fork or <code>brew install mole</code>, then set the path in Settings.
          </div>
        )}
        {[...visited].map((v) => (
          <div key={v} hidden={v !== view} className="page-wrap">
            {pages[v]}
          </div>
        ))}
      </main>
    </div>
  );
}
