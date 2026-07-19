# Feature 01 — Extension Shell

## Context

You are building **AutoFeel**, a privacy-first Chrome/Edge browser extension. Read `SKILL.md` at the project root for the full tech stack and coding rules.

This is the first feature. Nothing exists yet.

## Task

Scaffold a complete WXT browser extension project with the following:

### 1. Initialize the project

```bash
npx wxt@latest init local-autofill-assistant -t react
cd local-autofill-assistant
```

### 2. Install dependencies

```bash
npm install @huggingface/transformers idb zod @floating-ui/dom react react-dom
npm install -D tailwindcss @tailwindcss/vite typescript @types/react @types/react-dom vitest playwright
```

### 3. Configure Tailwind CSS

Set up Tailwind v4 with the Vite plugin in `wxt.config.ts`.

### 4. Create the entrypoints

Create these WXT entrypoints:

- **`entrypoints/background.ts`** — Empty service worker with a `console.log("AutoFeel background loaded")` and `export default defineBackground(() => { ... })`.
- **`entrypoints/content/index.ts`** — Content script that logs `"AutoFeel content script loaded on: " + location.href`. Register it to match `<all_urls>`.
- **`entrypoints/popup/App.tsx`** — Simple React popup with the extension name, a short tagline, and a link to the options page.
- **`entrypoints/popup/index.html`** — HTML shell for the popup.
- **`entrypoints/options/App.tsx`** — Simple React options page with placeholder text "Profile settings will go here."
- **`entrypoints/options/index.html`** — HTML shell for the options page.

### 5. Set up `wxt.config.ts`

Configure:
- `manifest.permissions`: `["storage", "activeTab"]`
- `manifest.name`: `"AutoFeel"`
- `manifest.description`: `"Privacy-first local autofill and suggestion assistant"`

### 6. Set up `tsconfig.json`

Enable strict mode.

### 7. Create the `src/` folder structure

Create empty placeholder files (just `export {}`) for the planned module structure:
- `src/types/index.ts`
- `src/messaging/types.ts`
- `src/storage/profileStore.ts`
- `src/storage/settingsStore.ts`

### 8. Verify

The extension should:
- Build without errors (`npm run build`)
- Load in Chrome via `chrome://extensions` → Load unpacked
- Show popup when clicking the extension icon
- Log to console on every page from the content script
- Have an options page accessible from the extension

## Acceptance Criteria

- [ ] WXT project initializes and builds
- [ ] Tailwind CSS works in popup and options
- [ ] Content script loads on all pages
- [ ] Background service worker runs
- [ ] Popup renders with React
- [ ] Options page renders with React
- [ ] TypeScript strict mode enabled
- [ ] `src/` folder structure created with placeholder files
