import { useCallback, useEffect, useRef, useState } from 'react';
import { UserProfileSchema, createDefaultProfile, type UserProfile, type ReplyTemplate,
  type Tone } from '../../src/storage/profileStore';
import { getDefaultProfile, saveProfile, getAllReplyTemplates, saveReplyTemplate,
  deleteReplyTemplate as deleteReplyTemplateFn, clearAcceptedSuggestions,
  getAllProfiles } from '../../src/storage/indexedDb';
import { getSettings, updateSettings, type Settings } from '../../src/storage/settingsStore';
import { getModelStatus, unloadModel } from '../../src/ai/modelManager';

// ---------------------------------------------------------------------------
// Shared UI components
// ---------------------------------------------------------------------------

function Field({ label, value, onChange, onBlur, type = 'text', multiline = false, error,
}: { label: string; value: string; onChange: (v: string) => void; onBlur: () => void; 
    type?: string; multiline?: boolean; error?: string }) {
  const cls =
    'mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      {multiline ? (
        <textarea
          className={`${cls} resize-y`}
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
        />
      ) : (
        <input
          className={cls}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
        />
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-gray-800 border-b pb-2 mb-4">
        {title}
      </h2>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}

function Toast({ visible, message = 'Saved' }: { visible: boolean; message?: string }) {
  return (
    <div
      className={`fixed bottom-6 right-6 rounded-md bg-green-600 px-4 py-2 text-sm text-white shadow-lg transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {message}
    </div>
  );
}

function Toggle({ label, checked, onChange, description }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; description?: string;
}) {
  return (
    <div className="flex items-center justify-between py-2">
      <div>
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {description && <p className="text-xs text-gray-500">{description}</p>}
      </div>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
          checked ? 'bg-blue-600' : 'bg-gray-300'
        }`}
      >
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`} />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Reply Templates
// ---------------------------------------------------------------------------

const TONES: Tone[] = ['professional', 'casual', 'friendly', 'brief'];

function ReplyTemplatesSection() {
  const [templates, setTemplates] = useState<ReplyTemplate[]>([]);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTone, setNewTone] = useState<Tone>('professional');
  const [newPrompt, setNewPrompt] = useState('');

  const load = useCallback(async () => {
    setTemplates(await getAllReplyTemplates());
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function handleAdd() {
    if (!newName.trim() || !newPrompt.trim()) return;
    const template: ReplyTemplate = {
      id: crypto.randomUUID(),
      name: newName.trim(),
      tone: newTone,
      prompt: newPrompt.trim(),
      createdAt: Date.now(),
    };
    await saveReplyTemplate(template);
    setNewName('');
    setNewTone('professional');
    setNewPrompt('');
    setAdding(false);
    await load();
  }

  async function handleDelete(id: string) {
    await deleteReplyTemplateFn(id);
    await load();
  }

  return (
    <Section title="Reply Templates">
      {templates.length === 0 && !adding && (
        <p className="text-sm text-gray-500">No templates yet.</p>
      )}

      {templates.map((t) => (
        <div
          key={t.id}
          className="flex items-start justify-between rounded-md border border-gray-200 p-3"
        >
          <div>
            <p className="text-sm font-medium text-gray-800">{t.name}</p>
            <p className="text-xs text-gray-500 capitalize">{t.tone}</p>
            <p className="mt-1 text-sm text-gray-600 whitespace-pre-wrap">{t.prompt}</p>
          </div>
          <button
            className="ml-4 shrink-0 text-xs text-red-600 hover:text-red-800"
            onClick={() => handleDelete(t.id)}
          >
            Delete
          </button>
        </div>
      ))}

      {adding ? (
        <div className="rounded-md border border-gray-200 p-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700">Name</label>
            <input
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. LinkedIn Reply"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Tone</label>
            <select
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={newTone}
              onChange={(e) => setNewTone(e.target.value as Tone)}
            >
              {TONES.map((t) => (
                <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Prompt text</label>
            <textarea
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm resize-y focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              rows={3}
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
              placeholder="Write a short, professional reply..."
            />
          </div>
          <div className="flex gap-2">
            <button className="rounded-md bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700" onClick={handleAdd}>
              Save Template
            </button>
            <button className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          className="inline-flex items-center rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
          onClick={() => setAdding(true)}
        >
          + Add Template
        </button>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Settings Tab
// ---------------------------------------------------------------------------

function SettingsTab() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMsg, setToastMsg] = useState('Saved');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void getSettings().then(setSettings);
  }, []);

  function flash(msg = 'Saved') {
    setToastMsg(msg);
    setShowToast(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setShowToast(false), 1500);
  }

  async function update(partial: Partial<Settings>) {
    const next = { ...settings!, ...partial };
    setSettings(next);
    await updateSettings(partial);
    flash();
  }

  async function handleClearHistory() {
    if (!confirm('Clear all accepted suggestion history? This cannot be undone.')) return;
    await clearAcceptedSuggestions();
    flash('History cleared');
  }

  async function handleExportData() {
    const profiles = await getAllProfiles();
    const templates = await getAllReplyTemplates();
    const currentSettings = await getSettings();
    const data = { profiles, templates, settings: currentSettings };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'autofeel-export.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteAll() {
    if (!confirm('Delete ALL AutoFeel data? This cannot be undone.')) return;
    if (!confirm('Are you sure? All profiles, templates, and settings will be permanently deleted.')) return;
    await clearAcceptedSuggestions();
    await browser.storage.local.clear();
    // Reload to show fresh state
    location.reload();
  }

  async function handleUnloadModel() {
    try {
      await unloadModel();
      flash('Model unloaded');
    } catch {
      flash('No model loaded');
    }
  }

  if (!settings) return <div className="text-gray-500">Loading…</div>;

  return (
    <div>
      <Section title="General">
        <Toggle
          label="Enable AutoFeel"
          description="Master switch — disables all features when off"
          checked={settings.enabled}
          onChange={(v) => update({ enabled: v })}
        />
        <Toggle
          label="Show indicator badge"
          description="Show a visual indicator when AutoFeel is active"
          checked={settings.showIndicator}
          onChange={(v) => update({ showIndicator: v })}
        />
      </Section>

      <Section title="Features">
        <Toggle
          label="Form autofill suggestions"
          description="Suggest values when you focus form fields"
          checked={settings.enableAutofill}
          onChange={(v) => update({ enableAutofill: v })}
        />
        <Toggle
          label="Reply suggestions"
          description="Offer AI reply drafts when you select text"
          checked={settings.enableReplySuggestions}
          onChange={(v) => update({ enableReplySuggestions: v })}
        />
        <Toggle
          label="Cursor autocomplete"
          description="Show ghost text completions while typing"
          checked={settings.enableCursorCompletion}
          onChange={(v) => update({ enableCursorCompletion: v })}
        />
      </Section>

      <Section title="AI Settings">
        <div>
          <label className="block text-sm font-medium text-gray-700">
            Rule engine confidence threshold: {settings.ruleConfidenceThreshold.toFixed(2)}
          </label>
          <input
            type="range"
            min="0.3"
            max="0.9"
            step="0.05"
            value={settings.ruleConfidenceThreshold}
            onChange={(e) => update({ ruleConfidenceThreshold: parseFloat(e.target.value) })}
            className="mt-1 w-full"
          />
          <p className="text-xs text-gray-500">Higher = fewer but more accurate rule matches</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">
            AI classification threshold: {settings.aiConfidenceThreshold.toFixed(2)}
          </label>
          <input
            type="range"
            min="0.3"
            max="0.9"
            step="0.05"
            value={settings.aiConfidenceThreshold}
            onChange={(e) => update({ aiConfidenceThreshold: parseFloat(e.target.value) })}
            className="mt-1 w-full"
          />
          <p className="text-xs text-gray-500">Higher = fewer AI suggestions, lower false positives</p>
        </div>
      </Section>

      <Section title="Privacy & Security">
        <div>
          <label className="block text-sm font-medium text-gray-700">Blocked domains</label>
          <textarea
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm resize-y focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            rows={4}
            value={settings.blockedDomains.join('\n')}
            onChange={(e) => {
              const domains = e.target.value
                .split('\n')
                .map((d) => d.trim())
                .filter((d) => d.length > 0);
              setSettings({ ...settings, blockedDomains: domains });
            }}
            onBlur={() => update({ blockedDomains: settings.blockedDomains })}
            placeholder="bank.com&#10;myhealth.gov&#10;..."
          />
          <p className="text-xs text-gray-500 mt-1">One domain per line. AutoFeel won't activate on these sites.</p>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            onClick={handleClearHistory}
          >
            Clear suggestion history
          </button>
          <button
            className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            onClick={handleExportData}
          >
            Export all data
          </button>
          <button
            className="rounded-md border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
            onClick={handleDeleteAll}
          >
            Delete all data
          </button>
        </div>
      </Section>

      <Section title="Model Management">
        <div className="space-y-2 text-sm text-gray-600">
          <p>Classification: Xenova/distilbert-base-uncased-mnli</p>
          <p>Generation: Phi-3-mini-4k-instruct-q4</p>
          <p>Device: WebGPU (auto-detected, WASM fallback)</p>
        </div>
        <button
          className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          onClick={handleUnloadModel}
        >
          Unload model (free memory)
        </button>
      </Section>

      <Toast visible={showToast} message={toastMsg} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Profile Tab
// ---------------------------------------------------------------------------

type ProfileKey = keyof Omit<UserProfile, 'id' | 'isDefault'>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/.+/;

function ProfileTab() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [errors, setErrors] = useState<Partial<Record<ProfileKey, string>>>({});
  const [showToast, setShowToast] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      let p = await getDefaultProfile();
      if (!p) {
        p = createDefaultProfile();
        await saveProfile(p);
      }
      setProfile(p);
    })();
  }, []);

  function flash() {
    setShowToast(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setShowToast(false), 1500);
  }

  function validate(key: ProfileKey, value: string): string | undefined {
    if (key === 'email' && value && !EMAIL_RE.test(value)) return 'Enter a valid email address';
    if ((key === 'website' || key === 'linkedin') && value && !URL_RE.test(value))
      return 'Enter a valid URL starting with http:// or https://';
    return undefined;
  }

  function updateField(key: ProfileKey, value: string) {
    if (!profile) return;
    setProfile({ ...profile, [key]: value });
    setErrors((prev) => { const next = { ...prev }; delete next[key]; return next; });
  }

  async function handleBlur(key: ProfileKey) {
    if (!profile) return;
    const err = validate(key, profile[key] as string);
    if (err) { setErrors((prev) => ({ ...prev, [key]: err })); return; }
    await saveProfile(profile);
    flash();
  }

  async function handleExport() {
    if (!profile) return;
    const { id, isDefault, ...data } = profile;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'autofeel-profile.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || !profile) return;
      try {
        const text = await file.text();
        const json: unknown = JSON.parse(text);
        const merged = UserProfileSchema.parse({
          ...profile,
          ...(typeof json === 'object' && json !== null ? json : {}),
          id: profile.id,
          isDefault: profile.isDefault,
        });
        setProfile(merged);
        await saveProfile(merged);
        flash();
      } catch {
        alert('Invalid profile JSON file.');
      }
    };
    input.click();
  }

  if (!profile) return <div className="text-gray-500">Loading…</div>;

  function field(key: ProfileKey, label: string, opts?: { type?: string; multiline?: boolean }) {
    return (
      <Field
        label={label}
        value={(profile![key] as string) ?? ''}
        onChange={(v) => updateField(key, v)}
        onBlur={() => handleBlur(key)}
        type={opts?.type}
        multiline={opts?.multiline}
        error={errors[key]}
      />
    );
  }

  return (
    <div>
      <Section title="Personal Information">
        {field('firstName', 'First Name')}
        {field('lastName', 'Last Name')}
        {field('email', 'Email', { type: 'email' })}
        {field('phone', 'Phone', { type: 'tel' })}
      </Section>

      <Section title="Address">
        {field('address1', 'Address Line 1')}
        {field('address2', 'Address Line 2')}
        <div className="grid grid-cols-2 gap-4">
          {field('city', 'City')}
          {field('state', 'State / Province')}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {field('postalCode', 'ZIP / Postal Code')}
          {field('country', 'Country')}
        </div>
      </Section>

      <Section title="Professional">
        {field('company', 'Company')}
        {field('jobTitle', 'Job Title')}
        {field('website', 'Website', { type: 'url' })}
        {field('linkedin', 'LinkedIn URL', { type: 'url' })}
        {field('bio', 'Bio', { multiline: true })}
      </Section>

      <ReplyTemplatesSection />

      <section className="mt-10 flex gap-3 border-t pt-6">
        <button
          className="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
          onClick={handleExport}
        >
          Export Profile
        </button>
        <button
          className="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
          onClick={handleImport}
        >
          Import Profile
        </button>
      </section>

      <Toast visible={showToast} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main App with Tabs
// ---------------------------------------------------------------------------

type Tab = 'profile' | 'settings';

function App() {
  const [tab, setTab] = useState<Tab>('profile');

  return (
    <div className="mx-auto max-w-2xl p-8 pb-24">
      <h1 className="text-2xl font-bold text-gray-900">AutoFeel</h1>
      <p className="mt-1 text-sm text-gray-500">
        Your data is stored locally and never sent to any server.
      </p>

      <nav className="mt-6 flex border-b">
        <button
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === 'profile'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setTab('profile')}
        >
          Profile
        </button>
        <button
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === 'settings'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setTab('settings')}
        >
          Settings
        </button>
      </nav>

      {tab === 'profile' && <ProfileTab />}
      {tab === 'settings' && <SettingsTab />}
    </div>
  );
}

export default App;
