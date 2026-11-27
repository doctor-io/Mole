import { useEffect, useState } from 'react';
import { api, isMock } from '../api';
import { Icon } from '../components/icons';
import { Card, PageHeader } from '../components/ui';
import type { MoleInfo, Settings as S } from '../shared/types';

const SOURCE_LABEL: Record<MoleInfo['source'], string> = {
  override: 'Custom path',
  fork: 'Your local fork',
  installed: 'Installed CLI',
  missing: 'Not found',
};

export function Settings({ info, settings, onChange }: { info: MoleInfo | null; settings: S; onChange: (s: S) => void }) {
  const [path, setPath] = useState(settings.moPath ?? '');
  useEffect(() => setPath(settings.moPath ?? ''), [settings.moPath]);

  async function save(patch: Partial<S>) {
    onChange(await api.setSettings(patch));
  }

  return (
    <div className="page">
      <PageHeader title="Settings" />

      <Card title="Mole CLI">
        <dl className="kv kv-wide">
          <dt>Using</dt>
          <dd>{info ? SOURCE_LABEL[info.source] : '…'}</dd>
          <dt>Path</dt>
          <dd><code>{info?.path ?? '—'}</code></dd>
          <dt>Version</dt>
          <dd>{info?.version ?? '—'}</dd>
          {info?.source === 'fork' && (
            <>
              <dt>Go helpers</dt>
              <dd>
                {info.goHelpersBuilt ? 'Built' : (
                  <span className="warn-text">Not built. Run <code>make build</code> in the fork so Status and Disk work.</span>
                )}
              </dd>
            </>
          )}
        </dl>
        <label className="field">
          <span>Custom path (optional)</span>
          <div className="row gap-8">
            <input value={path} placeholder="/opt/homebrew/bin/mo" onChange={(e) => setPath(e.target.value)} />
            <button className="btn" onClick={() => save({ moPath: path.trim() || null })}>Save</button>
          </div>
          <span className="muted small">Leave empty to use the fork Burrow was built from, then Homebrew or ~/.local/bin.</span>
        </label>
      </Card>

      <Card title="General">
        <label className="toggle-row">
          <span className="grow">
            <strong>Open at login</strong>
            <span className="muted small"> · start Burrow when you log in to your Mac. Applies to the installed app.</span>
          </span>
          <input
            type="checkbox"
            className="switch"
            checked={settings.openAtLogin}
            onChange={(e) => save({ openAtLogin: e.target.checked })}
          />
        </label>
      </Card>

      <Card title="Status">
        <label className="field">
          <span>Refresh every</span>
          <div className="segmented">
            {[2, 3, 5, 10].map((n) => (
              <button key={n} aria-selected={settings.statusIntervalSec === n} onClick={() => save({ statusIntervalSec: n })}>
                {n}s
              </button>
            ))}
          </div>
        </label>
      </Card>

      <Card title="Terminal shortcuts">
        <div className="row gap-8 wrap">
          <button className="btn" onClick={() => api.openInTerminal(['optimize', '--whitelist'])}><Icon.terminal /> Optimize whitelist</button>
          <button className="btn" onClick={() => api.openInTerminal(['purge', '--paths'])}><Icon.terminal /> Purge scan folders</button>
          <button className="btn" onClick={() => api.openInTerminal(['touchid'])}><Icon.terminal /> Touch ID for sudo</button>
          <button className="btn" onClick={() => api.openInTerminal([])}><Icon.terminal /> Mole menu</button>
        </div>
      </Card>

      {isMock && (
        <p className="small muted footnote">Running in a browser with sample data. Launch with <code>npm run dev</code> on your Mac for the real thing.</p>
      )}
    </div>
  );
}
