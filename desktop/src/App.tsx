import { useCallback, useEffect, useState } from 'react';
import { api, isMock } from './api';
import iconUrl from './assets/icon-256.png';
import { ActivityHUD } from './components/ActivityHUD';
import { Icon, type IconName } from './components/icons';
import type { MoleInfo, Settings as S, TaskKind } from './shared/types';
import { TaskProvider, useTasks } from './tasks';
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

const OWNER: Record<TaskKind, View> = {
  clean: 'clean',
  'clean-preview': 'clean',
  optimize: 'maintenance',
  'optimize-preview': 'maintenance',
  'purge-preview': 'maintenance',
  'installer-preview': 'maintenance',
};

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
  return (
    <TaskProvider>
      <Shell />
    </TaskProvider>
  );
}

function Shell() {
  const [view, setView] = useState<View>(initialView);
  const [info, setInfo] = useState<MoleInfo | null>(null);
  const [settings, setSettings] = useState<S>({ moPath: null, statusIntervalSec: 3, openAtLogin: true });
  // Screens stay mounted after the first visit so scroll and results survive tab switches.
  const [visited, setVisited] = useState<Set<View>>(() => new Set([view]));
  const { task } = useTasks();

  useEffect(() => {
    void api.getSettings().then(setSettings);
  }, []);
  useEffect(() => {
    void api.info().then(setInfo);
  }, [settings.moPath]);

  const go = useCallback((v: View) => {
    setView(v);
    setVisited((s) => (s.has(v) ? s : new Set(s).add(v)));
    try {
      localStorage.setItem('burrow.view', v);
    } catch {
      /* ignore */
    }
  }, []);

  // ⌘1–⌘6 switch screens, ⌘, opens Settings, as in native apps.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.metaKey || e.altKey || e.ctrlKey) return;
      if (e.key === ',') {
        e.preventDefault();
        go('settings');
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= NAV.length) {
        e.preventDefault();
        go(NAV[n - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const navIndex = NAV.findIndex((n) => n.id === view);
  const runningOwner = task?.state === 'running' ? OWNER[task.kind] : null;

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
      {isMock && <div className="wallpaper" aria-hidden />}
      <aside className="sidebar glass">
        <div className="drag-region" />
        <div className="brand">
          <img className="brand-icon" src={iconUrl} alt="" draggable={false} />
          <span>Burrow</span>
        </div>
        <nav className="nav" aria-label="Sections">
          <span className="nav-pill" style={{ transform: `translateY(${navIndex * 38}px)`, opacity: navIndex < 0 ? 0 : 1 }} aria-hidden />
          {NAV.map((n, i) => {
            const I = Icon[n.icon];
            return (
              <button
                key={n.id}
                className={`nav-item ${view === n.id ? 'active' : ''}`}
                onClick={() => go(n.id)}
                aria-current={view === n.id ? 'page' : undefined}
                title={`${n.label}  ⌘${i + 1}`}
              >
                <I /> <span className="grow">{n.label}</span>
                {runningOwner === n.id && <span className="nav-live" aria-label="Running" />}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <button className={`nav-item nav-settings ${view === 'settings' ? 'active' : ''}`} onClick={() => go('settings')} title="Settings  ⌘,">
            <Icon.gear /> <span>Settings</span>
          </button>
          <div className="cli-chip" title={info?.path ?? ''}>
            <span className={`dot ${info?.path ? 'dot-ok' : 'dot-bad'}`} />
            <span className="truncate">
              {info
                ? info.path
                  ? `${info.source === 'fork' ? 'Your fork' : 'mo'}${info.version ? ` · ${info.version.replace(/^Mole version\s*/i, '').replace(/\s*\(.*\)$/, '')}` : ''}`
                  : 'Mole not found'
                : 'Connecting…'}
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

      <ActivityHUD ownerVisible={(k) => OWNER[k] === view} onOpen={(k) => go(OWNER[k])} />
    </div>
  );
}
