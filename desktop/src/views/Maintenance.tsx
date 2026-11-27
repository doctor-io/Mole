import { useState } from 'react';
import { api } from '../api';
import { Icon, type IconName } from '../components/icons';
import { Card, PageHeader, TaskLog } from '../components/ui';
import { Confirm } from '../components/Confirm';
import type { TaskKind } from '../shared/types';
import { useTask } from '../useTask';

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

export function Maintenance() {
  const task = useTask();
  const [active, setActive] = useState<Tool | null>(null);
  const [confirm, setConfirm] = useState<Tool | null>(null);

  const runPreview = (t: Tool) => {
    setActive(t);
    void task.run(t.preview);
  };

  return (
    <div className="page">
      <PageHeader title="Maintenance" subtitle="Housekeeping tools. Each one shows a dry run first." />

      <div className="grid grid-tools">
        {TOOLS.map((t) => {
          const I = Icon[t.icon];
          const busy = task.running && active?.id === t.id;
          return (
            <Card key={t.id} className={`tool ${active?.id === t.id ? 'tool-active' : ''}`}>
              <div className="tool-icon"><I /></div>
              <h2>{t.title}</h2>
              <p className="muted small grow">{t.body}</p>
              <div className="row gap-8 wrap">
                <button className="btn" disabled={task.running} onClick={() => runPreview(t)}>
                  <Icon.eye /> {busy && task.kind === t.preview ? 'Previewing…' : 'Preview'}
                </button>
                {t.run ? (
                  <button className="btn btn-primary" disabled={task.running} onClick={() => setConfirm(t)}>
                    Run
                  </button>
                ) : (
                  <button className="btn" onClick={() => api.openInTerminal(t.terminalArgs)} title={`Opens mo ${t.terminalArgs.join(' ')} in Terminal to pick items`}>
                    <Icon.terminal /> Remove…
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {active && (
        <TaskLog lines={task.lines} state={task.state} title={`mo ${task.kind?.replace('-preview', ' --dry-run') ?? ''}`} onCancel={task.cancel} />
      )}

      <Card className="note-card">
        <p className="small muted">
          Steps that need an admin password are skipped here. Run <code>mo optimize</code> in Terminal to include them.
        </p>
        <button className="btn btn-small" onClick={() => api.openInTerminal(['optimize'])}><Icon.terminal /> Optimize in Terminal</button>
      </Card>

      {confirm && (
        <Confirm
          title={`Run ${confirm.title.toLowerCase()}?`}
          confirmLabel="Run"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setActive(confirm);
            setConfirm(null);
            void task.run(confirm.run!);
          }}
        >
          This refreshes system caches and services. Nothing personal is removed. Some apps may relaunch their Dock or Finder windows.
        </Confirm>
      )}
    </div>
  );
}
