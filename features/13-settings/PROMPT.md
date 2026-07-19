# Feature 13 — Settings & Feature Flags

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-12 are complete.

## Task

Build a comprehensive settings page and feature flag system.

### 1. Update `entrypoints/options/App.tsx`

Add a "Settings" tab alongside the existing Profile tab. The settings page should have:

**General**
- Master enable/disable toggle
- Show extension icon badge when active

**Features**
- Enable form autofill suggestions (toggle)
- Enable reply suggestions (toggle)
- Enable cursor autocomplete (toggle)

**AI Settings**
- Model choice for classification (dropdown, currently just one option)
- Model choice for generation (dropdown, currently just one option)
- Confidence threshold for rule engine (slider: 0.5 - 0.9, default 0.6)
- Confidence threshold for AI classification (slider: 0.3 - 0.9, default 0.5)

**Privacy & Security**
- Blocked domains list (textarea, one domain per line)
- Default blocked domains suggestion: add common banking domains
- Clear accepted suggestions history (button with confirmation)
- Export all data (button — downloads everything as JSON)
- Delete all data (button with confirmation)

**Model Management**
- Show currently loaded model(s) and their size
- "Unload model" button to free memory
- "Clear model cache" button to delete downloaded model files
- Show WebGPU/WASM status

### 2. Update `entrypoints/popup/App.tsx`

The popup should be a quick-access panel:

- Extension name and status (enabled/disabled)
- Toggle to enable/disable on the current domain
- Quick toggles for the three features (autofill, replies, cursor)
- "Open full settings" link to options page
- Model status indicator (loaded/not loaded/loading)

### 3. Settings reactivity

When settings change:
- `chrome.storage.onChanged` fires in all contexts
- Background service worker updates its cached settings
- Content script checks settings before each action
- Popup reflects current state on open

### 4. Domain-specific settings

Support per-domain overrides:
- User can disable AutoFeel on specific domains
- Popup shows current domain status
- Content script checks domain before activating

## Acceptance Criteria

- [ ] Settings page has all sections with working controls
- [ ] Feature toggles immediately affect behavior
- [ ] Blocked domains list persists and is checked
- [ ] Popup shows quick toggles and current status
- [ ] Settings sync across popup, options, content script, background
- [ ] Data export downloads complete JSON
- [ ] Data deletion works with confirmation
- [ ] Model management shows status and allows unloading
