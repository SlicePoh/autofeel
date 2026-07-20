import { useEffect, useState } from 'react';
import { getSettings, updateSettings, type Settings } from '../../src/storage/settingsStore';

function Toggle({ label, checked, onChange }: {
  label: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-sm text-gray-700">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
          checked ? 'bg-blue-600' : 'bg-gray-300'
        }`}
      >
        <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`} />
      </button>
    </div>
  );
}

function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [currentDomain, setCurrentDomain] = useState<string>('');

  useEffect(() => {
    void getSettings().then(setSettings);
    // Get current tab domain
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
    return <div className="w-72 p-4 text-sm text-gray-500">Loading…</div>;
  }

  return (
    <div className="w-72 p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-base font-semibold text-gray-900">AutoFeel</h1>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
          settings.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
        }`}>
          {settings.enabled ? 'Active' : 'Off'}
        </span>
      </div>

      {currentDomain && (
        <p className="mt-1 text-xs text-gray-500 truncate">{currentDomain}</p>
      )}

      <div className="mt-3 border-t pt-3 space-y-0.5">
        <Toggle
          label="Enable AutoFeel"
          checked={settings.enabled}
          onChange={(v) => update({ enabled: v })}
        />
        {currentDomain && (
          <div className="flex items-center justify-between py-1.5">
            <span className="text-sm text-gray-700">
              {isDomainBlocked() ? 'Blocked on this site' : 'Active on this site'}
            </span>
            <button
              onClick={toggleDomainBlock}
              className={`text-xs px-2 py-1 rounded border ${
                isDomainBlocked()
                  ? 'border-green-300 text-green-700 hover:bg-green-50'
                  : 'border-red-200 text-red-600 hover:bg-red-50'
              }`}
            >
              {isDomainBlocked() ? 'Unblock' : 'Block'}
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 border-t pt-3 space-y-0.5">
        <Toggle
          label="Autofill"
          checked={settings.enableAutofill}
          onChange={(v) => update({ enableAutofill: v })}
        />
        <Toggle
          label="Reply suggestions"
          checked={settings.enableReplySuggestions}
          onChange={(v) => update({ enableReplySuggestions: v })}
        />
        <Toggle
          label="Cursor autocomplete"
          checked={settings.enableCursorCompletion}
          onChange={(v) => update({ enableCursorCompletion: v })}
        />
      </div>

      <div className="mt-3 border-t pt-3">
        <a
          href={browser.runtime.getURL('/options.html')}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
        >
          Open full settings →
        </a>
      </div>
    </div>
  );
}

export default App;
