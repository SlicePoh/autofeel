# Feature 04 — Profile Management UI

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-03 are complete. The storage layer (`profileStore`, `settingsStore`, IndexedDB) is already built.

## Task

Build the options page UI where the user creates and edits their local profile.

### 1. Update `entrypoints/options/App.tsx`

Create a full profile editing form with sections:

**Personal Information**
- First Name
- Last Name
- Email
- Phone

**Address**
- Address Line 1
- Address Line 2
- City
- State / Province
- ZIP / Postal Code
- Country

**Professional**
- Company
- Job Title
- Website
- LinkedIn URL
- Bio (textarea, multi-line)

### 2. Form behavior

- On mount, load the default profile from `profileStore.getDefaultProfile()`
- If no profile exists, create one with `crypto.randomUUID()` as ID and `isDefault: true`
- Auto-save on blur for each field (debounced, 500ms)
- Show a subtle "Saved" toast/indicator when data is persisted
- Validate email and URL fields with Zod before saving

### 3. Profile import/export

Add two buttons at the bottom:
- **Export Profile** — downloads the profile as a `.json` file
- **Import Profile** — opens a file picker, reads JSON, validates with Zod, merges into current profile

### 4. Reply Templates section

Below the profile form, add a "Reply Templates" section:
- List existing templates with name and tone
- "Add Template" button that opens an inline form with: name, tone (dropdown: professional, casual, friendly, brief), and prompt text
- Delete button on each template
- Templates are stored via `profileStore` in IndexedDB

### 5. Styling

- Use Tailwind CSS for all styling
- Clean, simple form layout — single column, clear labels
- Responsive but primarily designed for the options page width (~600-800px)

## Acceptance Criteria

- [ ] Options page loads and displays profile form
- [ ] Profile data persists to IndexedDB on blur
- [ ] Profile export downloads valid JSON
- [ ] Profile import reads JSON and populates fields
- [ ] Reply templates CRUD works
- [ ] Saved indicator appears after edits
- [ ] Form validates email and URL fields
