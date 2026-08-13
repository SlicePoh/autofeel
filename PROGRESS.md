# AutoFeel — Build Progress

> Last updated: 2026-08-08 (session 6 — Q&A learning feature + skeuomorphic UI redesign)

## Completed Features (Phase 1–3)

### Feature 01 — Extension Shell ✅
- **Branch:** `feature-01-shell` (merged)
- Initialized WXT 0.20.27 project with React + TypeScript (`local-autofill-assistant/`)
- Configured Tailwind CSS v4 via `@tailwindcss/vite` plugin in `wxt.config.ts`
- Manifest V3 with permissions `["storage", "activeTab"]`, extension name "AutoFeel"
- Popup and Options pages scaffolded

### Feature 02 — Messaging & Types ✅
- **Branch:** `feature-02-messaging` (merged)
- `src/messaging/types.ts` — All Zod schemas for message contracts:
  - `ProfileSlotSchema` (17 slots + 'unknown')
  - `FieldMetaSchema` (12 DOM metadata fields)
  - `ContentToBackgroundMessageSchema` (5 discriminated union message types)
  - `BackgroundToContentMessageSchema` (4 response types)
  - `BackgroundToWorkerMessageSchema` (3 types with requestId)
  - `WorkerToBackgroundMessageSchema` (5 types)
- `src/messaging/handlers.ts` — Typed wrappers: `sendToBackground()`, `sendToContentScript()`, `onBackgroundMessage()` (Zod-validates, returns ERROR on malformed), `onContentMessage()`
- Uses `Browser.runtime.MessageSender` from `'wxt/browser'` (lowercase `runtime`)

### Feature 03 — Storage Layer ✅
- **Branch:** `feature-03-storage` (merged)
- `src/storage/profileStore.ts` — Zod schemas: `UserProfileSchema` (18 string fields), `ReplyTemplateSchema`, `AcceptedSuggestionSchema`, `createDefaultProfile()` helper
- `src/storage/indexedDb.ts` — IndexedDB via `idb`: database `autofeel-db` v1, stores: profiles (keyPath: id), replyTemplates (keyPath: id), acceptedSuggestions (autoIncrement). Lazy singleton `getDb()`. All reads validated with Zod `safeParse`.
- `src/storage/settingsStore.ts` — `chrome.storage.local` wrapper: `SettingsSchema` (enabled, enableAutofill, enableReplySuggestions, enableCursorCompletion, modelChoice, blockedDomains, showIndicator). `getSettings()`, `updateSettings()`, `onSettingsChanged()`.

### Feature 04 — Profile Management UI ✅
- **Branch:** `feature-04-profile` (merged)
- `entrypoints/options/App.tsx` — Full profile editing UI:
  - 3 sections: Personal, Address, Professional
  - Auto-save on blur with toast notification
  - Zod validation on email/URL fields
  - JSON export/import for profile data
  - Reply Templates section with full CRUD

### Feature 05 — DOM Field Detection ✅
- **Branch:** `feature-05-field-detection` (merged)
- `src/autofill/fieldDetector.ts` — `detectActiveField(): FieldMeta | null`:
  - Security: skips password, hidden, and credit card fields
  - Label resolution: 6 strategies in priority order
  - Heading resolution: walks DOM up to 10 levels
  - Stable `fieldId` from URL + form index + field index + name/id
  - Defensive try/catch throughout
- `src/context/domContext.ts` — `extractDOMContext(element): DOMContext` with formHeading, siblingLabels, formAction, pageTitle, domain

### Feature 06 — Rule Engine ✅
- **Branch:** `feature-06-rule-engine` (merged)
- `src/autofill/ruleEngine.ts` — `matchFieldToProfile(fieldMeta, profile): RuleMatch | null`:
  - 5-tier matching: autocomplete (0.95) → input type (0.85) → name/id keywords (0.80) → label text (0.70) → placeholder (0.60)
  - Returns highest confidence match, null if profile has no value for matched slot
  - `RuleMatch` type: `{ slot, value, confidence, source: 'rule', matchedOn }`
- `entrypoints/background.ts` — Handles all message types:
  - `GET_SUGGESTION`: settings check → domain block → load profile → rule engine → return result (confidence threshold ≥ 0.6)
  - `ACCEPT_SUGGESTION`: logs to IndexedDB
  - `GET_REPLY_SUGGESTIONS` and `GET_CURSOR_COMPLETION`: placeholder handlers

### Feature 07 — Floating Suggestion UI ✅
- **Branch:** `feature-7-8` (pushed)
- `src/components/SuggestionCard.tsx` — `SuggestionCardManager` class:
  - Shadow DOM isolation (`<div id="autofeel-host">` with `z-index: 2147483647`)
  - Self-contained CSS (light + dark mode via `prefers-color-scheme`, reduced motion)
  - Card shows: slot label, source badge (⚡ Rule / ✦ AI), value (truncated 60 chars)
  - Accept / Edit / Dismiss buttons
  - Edit mode: inline input field, Enter to accept
  - `@floating-ui/dom`: `computePosition` with `flip()`, `shift()`, `offset(4)`, `autoUpdate()`
  - Keyboard: Tab = accept, Escape = dismiss (capturing phase)
  - Outside click via `composedPath()` check

### Feature 08 — Autofill Integration ✅
- **Branch:** `feature-7-8` (pushed, combined with Feature 07)
- `src/autofill/insertSuggestion.ts` — `insertValue(element, value)`:
  - Input/textarea: sets `.value` + dispatches `input`/`change` events (React/Vue/Angular compat)
  - Contenteditable: `execCommand('insertText')` with textContent fallback
  - Never auto-submits
- `src/autofill/autofillEngine.ts` — Coordination: `requestSuggestion()` and `reportAccepted()`
- `entrypoints/content.ts` — Full end-to-end flow:
  - `focusin` → 150ms debounce → detect field → request suggestion → show card
  - Accept → insert value → report to background → hide card
  - `focusout` → delayed dismiss (100ms for card interaction)
  - Null safety: verifies same field is still focused after async request

## Not Started (Phase 4–5)

All features complete! See below.

## Key Decisions & Gotchas

- **React 19**: `useRef<ReturnType<typeof setTimeout>>()` requires initial value → use `useRef<... | null>(null)`
- **WXT browser types**: It's `Browser.runtime.MessageSender` (lowercase `runtime`), imported from `'wxt/browser'`
- **Tailwind v4**: No `tailwind.config.ts` — uses `@import "tailwindcss"` in CSS and `@tailwindcss/vite` plugin
- **Shadow DOM CSS**: SuggestionCard uses inline styles, not Tailwind (isolated from host page)
- **TypeScript strict**: `noUncheckedIndexedAccess` and `forceConsistentCasingInFileNames` enabled
- **Build output**: ~470 KB total (content script ~99 KB with Floating UI bundled)

## File Inventory

Files with real implementation (not just `export {}`):

| File | Status |
|------|--------|
| `wxt.config.ts` | ✅ Complete |
| `entrypoints/background.ts` | ✅ Complete (rule path; AI placeholders) |
| `entrypoints/content.ts` | ✅ Complete |
| `entrypoints/popup/App.tsx` | ✅ Simple (name + "Open Settings" link) |
| `entrypoints/options/App.tsx` | ✅ Complete (profile + templates) |
| `src/messaging/types.ts` | ✅ Complete |
| `src/messaging/handlers.ts` | ✅ Complete |
| `src/storage/profileStore.ts` | ✅ Complete |
| `src/storage/indexedDb.ts` | ✅ Complete |
| `src/storage/settingsStore.ts` | ✅ Complete |
| `src/autofill/fieldDetector.ts` | ✅ Complete |
| `src/autofill/ruleEngine.ts` | ✅ Complete |
| `src/autofill/autofillEngine.ts` | ✅ Complete |
| `src/autofill/insertSuggestion.ts` | ✅ Complete |
| `src/context/domContext.ts` | ✅ Complete |
| `src/components/SuggestionCard.tsx` | ✅ Complete |

Placeholder files (still `export {}`):
`types/index.ts`

## Completed in Sessions 2–3

### Feature 09 — AI Worker Infrastructure ✅
- **Branch:** `feature-9-10`
- `src/ai/inference.worker.ts` — Web Worker with LOAD_MODEL, CLASSIFY_FIELD, GENERATE_REPLIES, GENERATE_COMPLETION, UNLOAD_MODEL handlers
- `src/ai/modelManager.ts` — Promise-based API over worker postMessage with timeouts (30s classify, 60s generate, 120s load)
- Classifier: @huggingface/transformers zero-shot pipeline
- Generator: @mlc-ai/web-llm (Llama-3.2-1B-Instruct-q4f16_1-MLC)

### Feature 10 — AI Field Classification ✅
- **Branch:** `feature-9-10`
- `src/autofill/fieldClassifier.ts` — Builds candidate text from FieldMeta, calls modelManager.classifyField()
- Background.ts updated: rule engine first → if no match, AI classification → threshold gate

### Feature 11 — Reply Suggestions ✅
- **Branch:** `feature-11-12`
- `src/context/selectionContext.ts` — Captures selected text, surrounding context, page metadata
- `src/ai/prompts.ts` — System/user prompts for reply generation and cursor completion
- `src/components/ReplySuggestions.tsx` — Shadow DOM panel with loading skeleton, copy/insert actions
- Content script: mouseup handler (300ms debounce) triggers reply suggestions for text selections

### Feature 12 — Cursor Autocomplete ✅
- **Branch:** `feature-11-12`
- `src/context/cursorContext.ts` — Extracts preceding text (max 300 chars, min 20) from textarea/contenteditable
- `src/ai/generation.ts` — GhostTextManager: textarea overlay + contenteditable inline span, Tab=accept, Escape=dismiss
- Content script: input handler (800ms debounce, 2s cooldown) triggers completions

### Feature 13 — Settings & Feature Flags ✅
- **Branch:** `feature-13-14`
- `entrypoints/options/App.tsx` — Full tabbed options page (Profile + Settings tabs)
  - General toggles, Feature toggles, AI threshold sliders
  - Privacy: blocked domains, clear history, export data, delete all
  - Model Management: unload button with status display
- `entrypoints/popup/App.tsx` — Quick-access popup with domain-specific blocking, feature toggles, status indicator
- `src/storage/settingsStore.ts` — Added ruleConfidenceThreshold (0.6) and aiConfidenceThreshold (0.5)
- Background.ts uses configurable thresholds from settings

### Feature 14 — Testing & Polish ✅
- **Branch:** `feature-13-14`
- `vitest.config.ts` — jsdom environment, v8 coverage, setup file
- `tests/setup.ts` — Mocks browser APIs, fake-indexeddb, CSS.escape polyfill
- `src/autofill/ruleEngine.test.ts` — 28 tests covering all rule tiers + edge cases
- `src/autofill/fieldDetector.test.ts` — 16 tests: security filters, supported fields, label resolution, metadata
- `src/messaging/types.test.ts` — 24 tests: all Zod schemas validate/reject correctly
- `tests/fixtures/test-form.html` — E2E fixture with standard forms, ambiguous fields, security fields, contenteditable, textarea
- All 68 tests passing, TypeScript compiles clean, WXT build succeeds (87.97 MB)

## Runtime & Manual Testing Notes (Session 4)

- **How to run locally:** Start WXT dev mode from `local-autofill-assistant/` with `npm run dev`, then load `.output/chrome-mv3` as an unpacked extension in Chrome.
- **Autofill behavior:** The extension does not silently fill fields on focus. It shows a floating suggestion card after ~150 ms on supported fields, and the user must accept the suggestion via click or `Tab`.
- **Profile requirement:** A default profile is auto-created, but all fields start blank. Autofill only appears when the matched profile slot has a non-empty value.
- **Supported autofill targets:** Standard `input`, `textarea`, `select`, and `contenteditable` fields. Password, hidden, and credit-card-like fields are intentionally skipped.
- **Reply suggestions trigger:** Select at least 10 characters of text, wait ~300 ms, then use the `Suggest Reply` action. The first AI run may be slower because the generator model loads on demand.
- **Cursor autocomplete trigger:** Disabled by default. After enabling it in popup/settings, it only runs on `textarea` and `contenteditable` fields after at least 20 characters of preceding text and ~800 ms of idle time.
- **Workday testing caveat:** Workday is not a reliable first validation target because many controls are custom widgets. Baseline validation should be done first on simple HTML forms, then Workday can be used as a compatibility test.
- **Practical test order:** Fill profile data in Options → verify popup toggles/domain block state → test autofill on standard fields → test reply suggestions on selected text → test cursor autocomplete in a textarea.

## Next Steps

All 14 features are implemented. Potential future work:
- E2E tests with Playwright (requires browser extension testing setup)
- Performance optimization (reduce bundle size, lazy-load AI models)
- Publish to Chrome Web Store

---

## Session 5 — Bug Fixes & Feature Expansion (2026-08-07)

**Branch:** `suggestion-bug`

### Bug Fixes (3 critical issues from manual testing)

1. **Empty suggestion card** — `slot` field was never passed in the response, and no runtime validation existed. Fixed by adding `slot` to `SuggestionResultSchema`, passing through background→autofillEngine→card, adding empty-value guards in content.ts and SuggestionCard.
2. **Poor card styling/positioning** — Rewrote entire SuggestionCard CSS, improved Floating UI config with `offset(6)`, `flip({ fallbackPlacements })`, `shift({ padding: 8 })`.
3. **PDF upload showing garbage** — Naive regex PDF parser was extracting binary stream content. Created proper `src/documents/documentParser.ts` using `pdfjs-dist` getTextContent() API + `mammoth` for DOCX, with quality validation (`validateExtractionQuality()`).

### Profile & Storage Expansion

- Extended `UserProfile` from 18 to 34+ fields (education, certifications, custom fields)
- Added `KnowledgeEntry` and `StoredDocument` schemas to profileStore.ts
- IndexedDB upgraded to v2 with `knowledgeBase` and `documents` stores
- Added knowledge base CRUD + word-overlap search in indexedDb.ts
- Background.ts now has a 3-tier suggestion pipeline: Rule Engine → Knowledge Base → AI Classification

### New Test Coverage

- `src/documents/documentParser.test.ts` — 17 tests for document parsing and quality validation
- `src/autofill/fieldDetector.test.ts` — expanded to 16 tests
- `src/autofill/ruleEngine.test.ts` — expanded to 28 tests covering new profile fields
- Total: **100 tests passing**, TypeScript compiles clean

---

## Session 6 — Q&A Learning Feature & Skeuomorphic UI (2026-08-08)

**Branch:** `suggestion-bug`

### Q&A Learning with User Choice

New feature: when a user fills a form field, the extension offers to save the question+answer to the knowledge base, showing similar existing entries so the user can make an informed choice.

**New message types:**
- `FIND_SIMILAR_QA` — content script asks background for similar existing Q&A entries
- `SIMILAR_QA_RESULT` — background returns scored similar entries

**New files:**
- `src/components/QASavePrompt.tsx` — Floating Shadow DOM card that asks "Remember this?", shows the captured Q&A, displays up to 3 similar existing entries, with Save/Update/Skip buttons. Auto-dismisses after 8s.

**Changes to existing files:**
- `src/storage/indexedDb.ts` — Added `findSimilarQA(question, answer)` with normalized scoring (question-keyword overlap weighted 2x, answer-word overlap, exact-match bonus)
- `src/messaging/types.ts` — Added `FindSimilarQAMessageSchema`, `SimilarQAResultSchema`, `SimilarQAEntrySchema`
- `entrypoints/background.ts` — Added `FIND_SIMILAR_QA` handler calling `findSimilarQA()`
- `entrypoints/content.ts` — Complete rewrite of Q&A learning section:
  - Captures any field with ≥3 chars of new input (down from 50)
  - Hooks into form `submit` events to capture all filled fields
  - Skips sensitive fields (passwords, credit cards, SSN, tokens)
  - Shows QASavePrompt with similar matches for user to confirm
  - Queues prompts one-at-a-time for batch form captures
  - Auto-saves silently if identical Q&A already exists
  - Improved `getFieldQuestion()` now also humanizes `name` attribute

### Skeuomorphic UI Redesign (Full Extension)

Applied a consistent skeuomorphic design language across every UI surface:

**Design characteristics:**
- Warm parchment gradients (`#fefdfb → #f5f0e6`) replacing flat whites
- Embossed text with `text-shadow: 0 1px 0 white` on labels
- Raised 3D buttons with dual-tone gradients, lighter `border-top`, inner highlights
- Inset input fields with `inset box-shadow` for engraved feel
- Physical toggle switches with gradient tracks and depth-shadow thumbs
- Amber/gold accent color (`#8b6914`) replacing blue (#3b82f6)
- Warm tan borders (`#c4b89a`) and dark wood text (`#2c1f0e`)
- Full dark mode support with rich leather tones (`#3a3228`, `#2a2318`)

**Files restyled:**
| File | What changed |
|------|-------------|
| `src/components/SuggestionCard.tsx` | All CSS rewritten — parchment card, gold accept button, embossed labels |
| `src/components/QASavePrompt.tsx` | Born with skeuomorphic style — matching card design |
| `src/components/ReplySuggestions.tsx` | All CSS rewritten — warm cards, leather dark mode |
| `entrypoints/popup/App.tsx` | Replaced Tailwind utility classes with custom skeu-* classes |
| `entrypoints/popup/style.css` | Added full skeuomorphic design system (toggles, buttons, badges) |
| `entrypoints/options/App.tsx` | Updated shared components (Field, Section, Toggle, Toast) + all buttons |
| `entrypoints/options/style.css` | Added comprehensive skeuomorphic CSS (page, tabs, inputs, cards, sliders, upload zones) |
| `entrypoints/content.ts` | Reply button restyled with gradient + gold accent |

### Test Status

- **100/100 tests passing**
- TypeScript compiles with zero errors
- All existing functionality preserved

