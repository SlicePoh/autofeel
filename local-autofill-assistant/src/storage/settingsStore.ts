import { z } from 'zod';

// ---------------------------------------------------------------------------
// Settings schema
// ---------------------------------------------------------------------------

export const SettingsSchema = z.object({
  enabled: z.boolean().default(true),
  enableAutofill: z.boolean().default(true),
  enableReplySuggestions: z.boolean().default(true),
  enableCursorCompletion: z.boolean().default(false),
  modelChoice: z.enum(['transformers', 'webllm']).default('webllm'),
  blockedDomains: z.array(z.string()).default([]),
  showIndicator: z.boolean().default(true),
  ruleConfidenceThreshold: z.number().min(0.3).max(0.99).default(0.6),
  aiConfidenceThreshold: z.number().min(0.3).max(0.99).default(0.5),
});

export type Settings = z.infer<typeof SettingsSchema>;

const STORAGE_KEY = 'autofeel-settings';

const DEFAULT_SETTINGS: Settings = SettingsSchema.parse({});

// ---------------------------------------------------------------------------
// Read / Write
// ---------------------------------------------------------------------------

export async function getSettings(): Promise<Settings> {
  const result = await browser.storage.local.get(STORAGE_KEY);
  const raw = result[STORAGE_KEY];
  if (!raw) return DEFAULT_SETTINGS;
  const parsed = SettingsSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export async function updateSettings(partial: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  const merged = { ...current, ...partial };
  await browser.storage.local.set({ [STORAGE_KEY]: merged });
}

// ---------------------------------------------------------------------------
// Reactive listener
// ---------------------------------------------------------------------------

export type SettingsChangeCallback = (
  newSettings: Settings,
  oldSettings: Settings,
) => void;

export function onSettingsChanged(callback: SettingsChangeCallback): void {
  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    const change = changes[STORAGE_KEY];
    if (!change) return;

    const newParsed = SettingsSchema.safeParse(change.newValue);
    const oldParsed = SettingsSchema.safeParse(change.oldValue);

    callback(
      newParsed.success ? newParsed.data : DEFAULT_SETTINGS,
      oldParsed.success ? oldParsed.data : DEFAULT_SETTINGS,
    );
  });
}
