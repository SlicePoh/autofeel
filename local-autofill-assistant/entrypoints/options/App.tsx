import { useCallback, useEffect, useRef, useState } from 'react';
import { UserProfileSchema, createDefaultProfile, type UserProfile, type ReplyTemplate,
  type Tone } from '../../src/storage/profileStore';
import { getDefaultProfile, saveProfile, getAllReplyTemplates, saveReplyTemplate,
  deleteReplyTemplate as deleteReplyTemplateFn } from '../../src/storage/indexedDb';

// Field component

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


// Section wrapper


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

// Toast
function Toast({ visible }: { visible: boolean }) {
  return (
    <div
      className={`fixed bottom-6 right-6 rounded-md bg-green-600 px-4 py-2 text-sm text-white shadow-lg transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      Saved
    </div>
  );
}


// Reply Templates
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
            <p className="mt-1 text-sm text-gray-600 whitespace-pre-wrap">
              {t.prompt}
            </p>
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
            <label className="block text-sm font-medium text-gray-700">
              Name
            </label>
            <input
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. LinkedIn Reply"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Tone
            </label>
            <select
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={newTone}
              onChange={(e) => setNewTone(e.target.value as Tone)}
            >
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Prompt text
            </label>
            <textarea
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm resize-y focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              rows={3}
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
              placeholder="Write a short, professional reply..."
            />
          </div>
          <div className="flex gap-2">
            <button
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700"
              onClick={handleAdd}
            >
              Save Template
            </button>
            <button
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              onClick={() => setAdding(false)}
            >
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


// Main App


type ProfileKey = keyof Omit<UserProfile, 'id' | 'isDefault'>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/.+/;

function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [errors, setErrors] = useState<Partial<Record<ProfileKey, string>>>({});
  const [showToast, setShowToast] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load or create profile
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
    if (key === 'email' && value && !EMAIL_RE.test(value)) {
      return 'Enter a valid email address';
    }
    if (
      (key === 'website' || key === 'linkedin') &&
      value &&
      !URL_RE.test(value)
    ) {
      return 'Enter a valid URL starting with http:// or https://';
    }
    return undefined;
  }

  function updateField(key: ProfileKey, value: string) {
    if (!profile) return;
    setProfile({ ...profile, [key]: value });
    // Clear error on edit
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleBlur(key: ProfileKey) {
    if (!profile) return;
    const err = validate(key, profile[key] as string);
    if (err) {
      setErrors((prev) => ({ ...prev, [key]: err }));
      return;
    }
    await saveProfile(profile);
    flash();
  }

  // Import / Export
  async function handleExport() {
    if (!profile) return;
    const { id, isDefault, ...data } = profile;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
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
        // Merge imported fields into current profile, keeping id/isDefault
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

  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl p-8 text-gray-500">Loading…</div>
    );
  }

  function field(
    key: ProfileKey,
    label: string,
    opts?: { type?: string; multiline?: boolean },
  ) {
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
    <div className="mx-auto max-w-2xl p-8 pb-24">
      <h1 className="text-2xl font-bold text-gray-900">AutoFeel Settings</h1>
      <p className="mt-1 text-sm text-gray-500">
        Your profile data is stored locally and never sent to any server.
      </p>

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

export default App;
