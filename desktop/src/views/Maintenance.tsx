import { useState } from 'react';
import { api } from '../api';
import { Icon, type IconName } from '../components/icons';
import { PageHeader } from '../components/ui';
import { Confirm } from '../components/Confirm';
import { TaskProgress } from '../components/TaskProgress';
import type { TaskKind } from '../shared/types';
import { useTaskOf } from '../tasks';

interface Tool {
  id: string;
  icon: IconName;
  title: string;
  body: string;
  preview: TaskKind;
  /** Runs inside Burrow when set; otherwise the real run opens in Terminal. */
  run?: TaskKind;
  terminalArgs: string[];
}

const TOOLS: Tool[] = [
  {
    id: 'optimize',
    icon: 'bolt',
    title: 'Optimize',
    body: 'Flush DNS, refresh QuickLook and icon caches, rebuild Launch Services and tidy system databases.',
    preview: 'optimize-preview',
    run: 'optimize',
    terminalArgs: ['optimize'],
  },
  {
    id: 'purge',
    icon: 'box',
    title: 'Project artifacts',
    body: 'Find node_modules, target, build and other regenerable folders in your project directories.',
    preview: 'purge-preview',
    terminalArgs: ['purge'],
  },
  {
    id: 'installer',
    icon: 'file',
    title: 'Installer files',
    body: 'Find leftover .dmg, .pkg and .zip installers in Downloads and similar places.',
    preview: 'installer-preview',
    terminalArgs: ['installer'],
  },
];

const KINDS: TaskKind[] = ['optimize', 'optimize-preview', 'purge-preview', 'installer-preview'];

export function Maintenance() {
  const { mine, busy, run, cancel, dismiss } = useTaskOf(KINDS);
  const [confirm, setConfirm] = useState<Tool | null>(null);
  const activeId = mine ? TOOLS.find((t) => t.preview === mine.kind || t.run === mine.kind)?.id : null;

  return (
    <div className="page">
      <PageHeader title="Maintenance" subtitle="Housekeeping tools. Each one shows a dry run first." />

      <div className="grid grid-tools">
        {TOOLS.map((t) => {
          const I = Icon[t.icon];
          const here = mine?.state === 'running' && activeId === t.id;
          return (
            <section key={t.id} className={`card tool ${activeId === t.id ? 'tool-active' : ''}`}>
              <div className="tool-icon"><I /></div>
              <h2>{t.title}</h2>
              <p className="muted small grow">{t.body}</p>
              <div className="row gap-8 wrap">
                <button className="btn" disabled={busy} onClick={() => run(t.preview)}>
                  <Icon.eye /> {here && mine?.kind === t.preview ? 'Previewing…' : 'Preview'}
                </button>
                {t.run ? (
                  <button className="btn btn-primary" disabled={busy} onClick={() => setConfirm(t)}>
                    Run
                  </button>
                ) : (
                  <button className="btn" onClick={() => api.openInTerminal(t.terminalArgs)} title={`Opens mo ${t.terminalArgs.join(' ')} in Terminal to pick items`}>
                    <Icon.terminal /> Remove…
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {mine && <TaskProgress task={mine} onCancel={cancel} onDismiss={dismiss} />}

      <div className="note-row">
        <Icon.lock />
        <p className="small muted grow">
          Steps that need an admin password are skipped here. Run <code>mole optimize</code> in Terminal to include them.
        </p>
        <button className="btn btn-small" onClick={() => api.openInTerminal(['optimize'])}><Icon.terminal /> Optimize in Terminal</button>
      </div>

      {confirm && (
        <Confirm
          title={`Run ${confirm.title.toLowerCase()}?`}
          confirmLabel="Run"
          onCancel={() => setConfirm(null)}
          icon={<Icon.bolt />}
          onConfirm={() => {
            setConfirm(null);
            void run(confirm.run!);
          }}
        >
          This refreshes system caches and services. Nothing personal is removed. Some apps may relaunch their Dock or Finder windows.
        </Confirm>
      )}
    </div>
  );
}
