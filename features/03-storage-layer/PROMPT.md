# Feature 03 — Storage Layer

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-02 are complete.

Also read `features/03-storage-layer/SKILL.md` for storage-specific patterns.

## Task

Build the local storage layer with two tiers: chrome.storage.local for settings and IndexedDB for structured profile data.

### 1. Create `src/storage/indexedDb.ts`

Set up IndexedDB using the `idb` library:

- Database name: `autofeel-db`
- Version: 1
- Object stores:
  - `profiles` — keyed by `id`, stores user profile objects
  - `replyTemplates` — keyed by `id`, stores saved reply templates
  - `acceptedSuggestions` — keyed by `id`, auto-increment, stores history of accepted suggestions with timestamp

Create typed CRUD helpers:
- `getProfile(id): Promise<UserProfile | undefined>`
- `saveProfile(profile: UserProfile): Promise<void>`
- `getDefaultProfile(): Promise<UserProfile | undefined>`
- `getAllReplyTemplates(): Promise<ReplyTemplate[]>`
- `saveReplyTemplate(template: ReplyTemplate): Promise<void>`
- `deleteReplyTemplate(id: string): Promise<void>`
- `logAcceptedSuggestion(entry: AcceptedSuggestion): Promise<void>`

### 2. Create `src/storage/profileStore.ts`

Define the `UserProfile` type using Zod:

```typescript
const UserProfileSchema = z.object({
  id: z.string(),
  isDefault: z.boolean(),
  firstName: z.string().default(""),
  lastName: z.string().default(""),
  fullName: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  address1: z.string().default(""),
  address2: z.string().default(""),
  city: z.string().default(""),
  state: z.string().default(""),
  postalCode: z.string().default(""),
  country: z.string().default(""),
  company: z.string().default(""),
  jobTitle: z.string().default(""),
  website: z.string().default(""),
  linkedin: z.string().default(""),
  bio: z.string().default(""),
});
```

Export a `profileStore` object with methods wrapping the IndexedDB CRUD operations and Zod validation.

### 3. Create `src/storage/settingsStore.ts`

Use `chrome.storage.local` for lightweight settings:

```typescript
interface Settings {
  enabled: boolean;
  enableAutofill: boolean;
  enableReplySuggestions: boolean;
  enableCursorCompletion: boolean;
  modelChoice: "transformers" | "webllm";
  blockedDomains: string[];
  showIndicator: boolean;
}
```

Create:
- `getSettings(): Promise<Settings>`
- `updateSettings(partial: Partial<Settings>): Promise<void>`
- `onSettingsChanged(callback): void`

Use `chrome.storage.onChanged` listener for reactive updates.

### 4. Define supporting types

- `ReplyTemplate`: `{ id, name, tone, prompt, createdAt }`
- `AcceptedSuggestion`: `{ id, fieldMeta, acceptedValue, source, timestamp }`

All types must have Zod schemas. Validate on read from storage.

## Acceptance Criteria

- [ ] IndexedDB opens and creates object stores on first use
- [ ] Profile CRUD works (save, read, get default)
- [ ] Settings read/write via chrome.storage.local works
- [ ] All data types validated with Zod on read
- [ ] Reply templates CRUD works
- [ ] Accepted suggestion logging works
- [ ] Settings change listener fires on updates
