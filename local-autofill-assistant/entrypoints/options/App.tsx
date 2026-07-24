import { useCallback, useEffect, useRef, useState } from 'react';
import { UserProfileSchema, createDefaultProfile, type UserProfile, type ReplyTemplate,
  type Tone, type KnowledgeEntry, type StoredDocument } from '../../src/storage/profileStore';
import { getDefaultProfile, saveProfile, getAllReplyTemplates, saveReplyTemplate,
  deleteReplyTemplate as deleteReplyTemplateFn, clearAcceptedSuggestions,
  getAllProfiles, getAllKnowledgeEntries, deleteKnowledgeEntry, saveKnowledgeEntry,
  clearKnowledgeBase, getAllDocuments, saveDocument, deleteDocument } from '../../src/storage/indexedDb';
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

type ProfileKey = keyof Omit<UserProfile, 'id' | 'isDefault' | 'customFields'>;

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
    if ((key === 'website' || key === 'linkedin' || key === 'github' || key === 'portfolio') && value && !URL_RE.test(value))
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
        <div className="grid grid-cols-2 gap-4">
          {field('dateOfBirth', 'Date of Birth')}
          {field('gender', 'Gender')}
        </div>
        {field('nationality', 'Nationality')}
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

      <Section title="Education">
        {field('university', 'University / College')}
        {field('degree', 'Degree (e.g. B.Tech, MBA)')}
        {field('fieldOfStudy', 'Field of Study / Major')}
        <div className="grid grid-cols-2 gap-4">
          {field('graduationYear', 'Graduation Year')}
          {field('gpa', 'GPA / CGPA')}
        </div>
      </Section>

      <Section title="Professional">
        {field('company', 'Company')}
        {field('jobTitle', 'Job Title')}
        {field('yearsOfExperience', 'Years of Experience')}
        {field('skills', 'Skills (comma-separated)', { multiline: true })}
        {field('website', 'Website', { type: 'url' })}
        {field('linkedin', 'LinkedIn URL', { type: 'url' })}
        {field('github', 'GitHub URL', { type: 'url' })}
        {field('portfolio', 'Portfolio URL', { type: 'url' })}
      </Section>

      <Section title="About">
        {field('bio', 'Bio / Summary', { multiline: true })}
        {field('objective', 'Career Objective', { multiline: true })}
        {field('achievements', 'Achievements / Awards', { multiline: true })}
        {field('certifications', 'Certifications / Licenses', { multiline: true })}
        {field('languages', 'Languages Spoken', { multiline: true })}
        {field('references', 'References', { multiline: true })}
      </Section>

      <CustomFieldsSection profile={profile} onSave={async (p) => { setProfile(p); await saveProfile(p); flash(); }} />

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
// Custom Fields Section (open-ended key-value pairs)
// ---------------------------------------------------------------------------

function CustomFieldsSection({ profile, onSave }: { profile: UserProfile; onSave: (p: UserProfile) => Promise<void> }) {
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');

  const customFields = profile.customFields ?? {};
  const entries = Object.entries(customFields);

  async function handleAdd() {
    if (!newKey.trim()) return;
    const updated = { ...profile, customFields: { ...customFields, [newKey.trim()]: newValue } };
    await onSave(updated);
    setNewKey('');
    setNewValue('');
  }

  async function handleRemove(key: string) {
    const next = { ...customFields };
    delete next[key];
    await onSave({ ...profile, customFields: next });
  }

  async function handleUpdate(key: string, value: string) {
    await onSave({ ...profile, customFields: { ...customFields, [key]: value } });
  }

  return (
    <Section title="Custom Fields">
      <p className="text-xs text-gray-500 -mt-2 mb-3">
        Add any additional information you want AutoFeel to use (e.g. student ID, visa status, hobbies).
      </p>

      {entries.map(([key, value]) => (
        <div key={key} className="flex gap-2 items-start">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-600">{key}</label>
            <textarea
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm resize-y focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              rows={2}
              defaultValue={value}
              onBlur={(e) => handleUpdate(key, e.target.value)}
            />
          </div>
          <button
            className="mt-5 shrink-0 text-xs text-red-600 hover:text-red-800"
            onClick={() => handleRemove(key)}
          >
            Remove
          </button>
        </div>
      ))}

      <div className="flex gap-2 items-end border-t border-gray-100 pt-3">
        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-600">Field Name</label>
          <input
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="e.g. Hobbies, Visa Status"
          />
        </div>
        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-600">Value</label>
          <input
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="Enter value"
          />
        </div>
        <button
          className="shrink-0 rounded-md bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700"
          onClick={handleAdd}
        >
          Add
        </button>
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Knowledge Base Tab
// ---------------------------------------------------------------------------

function KnowledgeBaseTab() {
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [adding, setAdding] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [newCategory, setNewCategory] = useState('general');
  const [showToast, setShowToast] = useState(false);
  const [toastMsg, setToastMsg] = useState('Saved');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function flash(msg = 'Saved') {
    setToastMsg(msg);
    setShowToast(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setShowToast(false), 1500);
  }

  const load = useCallback(async () => {
    setEntries(await getAllKnowledgeEntries());
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function handleAdd() {
    if (!newQuestion.trim() || !newAnswer.trim()) return;
    const keywords = newQuestion.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    const entry: KnowledgeEntry = {
      id: crypto.randomUUID(),
      question: newQuestion.trim(),
      answer: newAnswer.trim(),
      keywords,
      domain: '',
      category: newCategory,
      usageCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveKnowledgeEntry(entry);
    setNewQuestion('');
    setNewAnswer('');
    setNewCategory('general');
    setAdding(false);
    await load();
    flash();
  }

  async function handleDelete(id: string) {
    await deleteKnowledgeEntry(id);
    await load();
    flash('Deleted');
  }

  async function handleClearAll() {
    if (!confirm('Delete all learned Q&A entries? This cannot be undone.')) return;
    await clearKnowledgeBase();
    await load();
    flash('All entries cleared');
  }

  const CATEGORIES = ['general', 'project', 'experience', 'motivation', 'personal', 'goals', 'education', 'skills', 'cover_letter'];

  return (
    <div>
      <Section title="Learned Q&A Entries">
        <p className="text-xs text-gray-500 -mt-2 mb-3">
          AutoFeel learns from your answers. When you fill a text field with a substantial answer, it's saved here and suggested next time a similar question appears.
        </p>

        {entries.length === 0 && !adding && (
          <p className="text-sm text-gray-500">No entries yet. Fill forms or add entries manually below.</p>
        )}

        {entries.map((entry) => (
          <div key={entry.id} className="rounded-md border border-gray-200 p-3">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-800">{entry.question}</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  <span className="capitalize">{entry.category}</span>
                  {entry.domain && <> · {entry.domain}</>}
                  {' '}· Used {entry.usageCount}×
                </p>
                <p className="mt-2 text-sm text-gray-600 whitespace-pre-wrap line-clamp-3">{entry.answer}</p>
              </div>
              <button
                className="ml-3 shrink-0 text-xs text-red-600 hover:text-red-800"
                onClick={() => handleDelete(entry.id)}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </Section>

      {adding ? (
        <section className="mt-6 rounded-md border border-gray-200 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">Add Knowledge Entry</h3>
          <div>
            <label className="block text-sm font-medium text-gray-700">Question / Field Label</label>
            <input
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="e.g. Describe your most impactful project"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Category</label>
            <select
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1).replace('_', ' ')}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Your Answer</label>
            <textarea
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm resize-y"
              rows={5}
              value={newAnswer}
              onChange={(e) => setNewAnswer(e.target.value)}
              placeholder="Write your answer here..."
            />
          </div>
          <div className="flex gap-2">
            <button className="rounded-md bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700" onClick={handleAdd}>
              Save Entry
            </button>
            <button className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </section>
      ) : (
        <div className="mt-4 flex gap-3">
          <button
            className="inline-flex items-center rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            onClick={() => setAdding(true)}
          >
            + Add Entry Manually
          </button>
          {entries.length > 0 && (
            <button
              className="inline-flex items-center rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
              onClick={handleClearAll}
            >
              Clear All
            </button>
          )}
        </div>
      )}

      <Toast visible={showToast} message={toastMsg} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Documents Tab (Resume / Cover Letter upload)
// ---------------------------------------------------------------------------

function DocumentsTab() {
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [showToast, setShowToast] = useState(false);
  const [toastMsg, setToastMsg] = useState('Saved');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function flash(msg = 'Saved') {
    setToastMsg(msg);
    setShowToast(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setShowToast(false), 1500);
  }

  const load = useCallback(async () => {
    setDocuments(await getAllDocuments());
  }, []);

  useEffect(() => { void load(); }, [load]);

  function handleUpload(type: StoredDocument['type']) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.doc,.docx,.txt,.rtf';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;

      // Extract text content from the file
      let textContent = '';
      if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        textContent = await file.text();
      } else {
        // For PDF/DOCX, store file and extract readable text
        textContent = await extractTextFromFile(file);
      }

      const doc: StoredDocument = {
        id: crypto.randomUUID(),
        name: type === 'resume' ? 'Resume' : type === 'coverLetter' ? 'Cover Letter' : file.name,
        type,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        textContent,
        size: file.size,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      await saveDocument(doc);
      await load();
      flash('Document uploaded');
    };
    input.click();
  }

  async function handleDelete(id: string) {
    await deleteDocument(id);
    await load();
    flash('Deleted');
  }

  function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <div>
      <Section title="Documents">
        <p className="text-xs text-gray-500 -mt-2 mb-3">
          Upload your resume and cover letter template. AutoFeel will use the text content to fill relevant fields and generate better suggestions.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border-2 border-dashed border-gray-300 p-6 text-center hover:border-blue-400 transition-colors">
            <div className="text-3xl mb-2">📄</div>
            <h3 className="text-sm font-semibold text-gray-700">Resume / CV</h3>
            <p className="text-xs text-gray-500 mt-1">PDF, DOCX, or TXT</p>
            <button
              className="mt-3 rounded-md bg-blue-600 px-3 py-1.5 text-xs text-white hover:bg-blue-700"
              onClick={() => handleUpload('resume')}
            >
              Upload Resume
            </button>
          </div>

          <div className="rounded-lg border-2 border-dashed border-gray-300 p-6 text-center hover:border-blue-400 transition-colors">
            <div className="text-3xl mb-2">✉️</div>
            <h3 className="text-sm font-semibold text-gray-700">Cover Letter Template</h3>
            <p className="text-xs text-gray-500 mt-1">PDF, DOCX, or TXT</p>
            <button
              className="mt-3 rounded-md bg-blue-600 px-3 py-1.5 text-xs text-white hover:bg-blue-700"
              onClick={() => handleUpload('coverLetter')}
            >
              Upload Cover Letter
            </button>
          </div>
        </div>

        {documents.length > 0 && (
          <div className="mt-6 space-y-2">
            <h3 className="text-sm font-medium text-gray-700">Uploaded Documents</h3>
            {documents.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between rounded-md border border-gray-200 p-3">
                <div>
                  <p className="text-sm font-medium text-gray-800">
                    {doc.name}
                    <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">
                      {doc.type === 'resume' ? '📄 Resume' : doc.type === 'coverLetter' ? '✉️ Cover Letter' : '📎 Other'}
                    </span>
                  </p>
                  <p className="text-xs text-gray-500">
                    {doc.fileName} · {formatSize(doc.size)} · {new Date(doc.createdAt).toLocaleDateString()}
                  </p>
                  {doc.textContent && (
                    <p className="mt-1 text-xs text-gray-400 line-clamp-2">
                      {doc.textContent.slice(0, 150)}…
                    </p>
                  )}
                </div>
                <button
                  className="ml-3 shrink-0 text-xs text-red-600 hover:text-red-800"
                  onClick={() => handleDelete(doc.id)}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4">
          <button
            className="inline-flex items-center rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            onClick={() => handleUpload('other')}
          >
            + Upload Other Document
          </button>
        </div>
      </Section>

      <Toast visible={showToast} message={toastMsg} />
    </div>
  );
}

async function extractTextFromFile(file: File): Promise<string> {
  // For text files, read directly
  if (file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.rtf')) {
    return file.text();
  }

  // For PDF files, try to extract text using basic PDF parsing
  if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      // Simple text extraction — look for text between BT and ET operators
      const text = extractTextFromPDFBytes(bytes);
      if (text.length > 50) return text;
    } catch {
      // Fall through to fallback
    }
  }

  // For DOCX, try to read the XML content
  if (file.name.endsWith('.docx') || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    try {
      const buffer = await file.arrayBuffer();
      const text = await extractTextFromDocx(buffer);
      if (text.length > 10) return text;
    } catch {
      // Fall through
    }
  }

  // Fallback: just note that the file was uploaded but text extraction failed
  return `[Document: ${file.name}] — Text extraction not available for this format. Please paste the text content in a custom field or knowledge entry for best results.`;
}

function extractTextFromPDFBytes(bytes: Uint8Array): string {
  // Basic PDF text extraction — looks for text streams
  const str = new TextDecoder('latin1').decode(bytes);
  const textParts: string[] = [];

  // Find text between parentheses in Tj/TJ operators (simplified)
  const regex = /\(([^)]*)\)\s*Tj/g;
  let match;
  while ((match = regex.exec(str)) !== null) {
    textParts.push(match[1]!);
  }

  // Also try stream content
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  while ((match = streamRegex.exec(str)) !== null) {
    const content = match[1]!;
    // Extract readable ASCII text
    const readable = content.replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();
    if (readable.length > 20) {
      textParts.push(readable);
    }
  }

  return textParts.join(' ').replace(/\s+/g, ' ').trim();
}

async function extractTextFromDocx(buffer: ArrayBuffer): Promise<string> {
  // DOCX files are ZIP archives. Try to find document.xml
  // Simple approach: look for text content between XML tags
  const bytes = new Uint8Array(buffer);
  const str = new TextDecoder('utf-8', { fatal: false }).decode(bytes);

  // Look for <w:t> tags which contain the text in DOCX
  const textParts: string[] = [];
  const regex = /<w:t[^>]*>([^<]*)<\/w:t>/g;
  let match;
  while ((match = regex.exec(str)) !== null) {
    if (match[1]) textParts.push(match[1]);
  }

  if (textParts.length > 0) {
    return textParts.join(' ').replace(/\s+/g, ' ').trim();
  }

  // Fallback: extract any readable text
  return str.replace(/<[^>]+>/g, ' ').replace(/[^\x20-\x7E\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 5000);
}

// ---------------------------------------------------------------------------
// Main App with Tabs
// ---------------------------------------------------------------------------

type Tab = 'profile' | 'knowledge' | 'documents' | 'settings';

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
            tab === 'knowledge'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setTab('knowledge')}
        >
          Knowledge Base
        </button>
        <button
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === 'documents'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setTab('documents')}
        >
          Documents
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
      {tab === 'knowledge' && <KnowledgeBaseTab />}
      {tab === 'documents' && <DocumentsTab />}
      {tab === 'settings' && <SettingsTab />}
    </div>
  );
}

export default App;
