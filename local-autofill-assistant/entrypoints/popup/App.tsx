import { useEffect, useState } from 'react';
import { getSettings, updateSettings, type Settings } from '../../src/storage/settingsStore';

function SkeuToggle({ label, checked, onChange }: {
  label: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="skeu-toggle-row">
      <span className="skeu-toggle-label">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`skeu-toggle-track ${checked ? 'skeu-toggle-track-on' : 'skeu-toggle-track-off'}`}
      >
        <span className={`skeu-toggle-thumb ${checked ? 'skeu-toggle-thumb-on' : 'skeu-toggle-thumb-off'}`} />
      </button>
    </div>
  );
}

function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [currentDomain, setCurrentDomain] = useState<string>('');

  useEffect(() => {
    void getSettings().then(setSettings);
    browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
      const url = tabs[0]?.url;
      if (url) {
        try { setCurrentDomain(new URL(url).hostname); } catch { /* ignore */ }
      }
    });
  }, []);

  async function update(partial: Partial<Settings>) {
    const next = { ...settings!, ...partial };
    setSettings(next);
    await updateSettings(partial);
  }

  function isDomainBlocked(): boolean {
    if (!settings || !currentDomain) return false;
    return settings.blockedDomains.some((d) => currentDomain.endsWith(d));
  }

  async function toggleDomainBlock() {
    if (!settings || !currentDomain) return;
    const blocked = isDomainBlocked();
    const updated = blocked
      ? settings.blockedDomains.filter((d) => !currentDomain.endsWith(d))
      : [...settings.blockedDomains, currentDomain];
    await update({ blockedDomains: updated });
  }

  if (!settings) {
    return <div className="skeu-popup" style={{ color: '#7a6b52', fontSize: '13px' }}>Loading…</div>;
  }

  return (
    <div className="skeu-popup">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 className="skeu-title">AutoFeel</h1>
        <span className={settings.enabled ? 'skeu-badge-active' : 'skeu-badge-off'}>
          {settings.enabled ? 'Active' : 'Off'}
        </span>
      </div>

      {currentDomain && (
        <p className="skeu-domain">{currentDomain}</p>
      )}

      <hr className="skeu-divider" />

      <div>
        <SkeuToggle
          label="Enable AutoFeel"
          checked={settings.enabled}
          onChange={(v) => update({ enabled: v })}
        />
        {currentDomain && (
          <div className="skeu-toggle-row">
            <span className="skeu-toggle-label">
              {isDomainBlocked() ? 'Blocked on this site' : 'Active on this site'}
            </span>
            <button
              onClick={toggleDomainBlock}
              className={`skeu-btn ${isDomainBlocked() ? 'skeu-btn-unblock' : 'skeu-btn-block'}`}
            >
              {isDomainBlocked() ? 'Unblock' : 'Block'}
            </button>
          </div>
        )}
      </div>

      <hr className="skeu-divider" />

      <div>
        <SkeuToggle
          label="Autofill"
          checked={settings.enableAutofill}
          onChange={(v) => update({ enableAutofill: v })}
        />
        <SkeuToggle
          label="Reply suggestions"
          checked={settings.enableReplySuggestions}
          onChange={(v) => update({ enableReplySuggestions: v })}
        />
        <SkeuToggle
          label="Cursor autocomplete"
          checked={settings.enableCursorCompletion}
          onChange={(v) => update({ enableCursorCompletion: v })}
        />
      </div>

      <hr className="skeu-divider" />

      <div>
        <a
          href={browser.runtime.getURL('/options.html')}
          target="_blank"
          rel="noopener noreferrer"
          className="skeu-link"
        >
          Open full settings →
        </a>
      </div>
    </div>
  );
}

export default App;
