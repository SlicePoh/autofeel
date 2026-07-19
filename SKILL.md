# AutoFeel — Master Project Skill

## Identity

AutoFeel is a privacy-first Chrome/Edge browser extension that watches page context and suggests form autofill values, reply drafts, and short text completions — all using local-only inference.

## Tech Stack (Non-Negotiable)

| Layer | Technology |
|---|---|
| Language | TypeScript (strict mode) |
| Extension framework | WXT |
| UI | React 18+ |
| Styling | Tailwind CSS |
| Browser standard | Manifest V3 |
| Small settings | chrome.storage.local |
| Structured local data | IndexedDB via `idb` |
| Validation | Zod |
| Classification AI | Transformers.js |
| Generative AI | WebLLM |
| AI execution | Web Worker |
| Hardware accel | WebGPU → WASM fallback |
| Floating UI | @floating-ui/dom |
| Content isolation | Shadow DOM |
| Testing | Vitest + Playwright |

## Project Structure

```
local-autofill-assistant/
├── entrypoints/
│   ├── background.ts
│   ├── content/
│   │   ├── index.ts
│   │   └── style.css
│   ├── popup/
│   │   ├── App.tsx
│   │   └── index.html
│   └── options/
│       ├── App.tsx
│       └── index.html
├── src/
│   ├── autofill/
│   │   ├── fieldDetector.ts
│   │   ├── fieldClassifier.ts
│   │   ├── ruleEngine.ts
│   │   └── autofillEngine.ts
│   ├── context/
│   │   ├── domContext.ts
│   │   ├── selectionContext.ts
│   │   └── cursorContext.ts
│   ├── ai/
│   │   ├── modelManager.ts
│   │   ├── prompts.ts
│   │   ├── inference.worker.ts
│   │   └── generation.ts
│   ├── storage/
│   │   ├── profileStore.ts
│   │   ├── indexedDb.ts
│   │   └── settingsStore.ts
│   ├── messaging/
│   │   ├── types.ts
│   │   └── handlers.ts
│   ├── components/
│   │   ├── SuggestionCard.tsx
│   │   ├── ReplySuggestions.tsx
│   │   └── ModelDownload.tsx
│   └── types/
│       └── index.ts
├── public/
├── wxt.config.ts
├── tailwind.config.ts
├── package.json
└── tsconfig.json
```

## Coding Rules — Follow on Every Iteration

### Architecture

1. **Rules first, AI second.** Deterministic matching handles known fields. AI is only invoked when rules have low confidence or generation is needed.
2. **Three AI lanes:**
   - Lane A: Deterministic rules (instant, no model)
   - Lane B: Classification via Transformers.js (ambiguous fields)
   - Lane C: Generation via WebLLM (replies, completions)
3. **Keep inference off the main thread.** All model work runs in a dedicated Web Worker.
4. **Lazy-load models.** Never download or initialize a model until the user actually needs it.
5. **Content script UI must use Shadow DOM.** Arbitrary website CSS must not leak into suggestion UI and vice versa.

### Security & Privacy

6. **Never auto-submit a form.** Insertion happens only after explicit user acceptance.
7. **Never auto-fill without visible user approval.**
8. **Never store passwords.** Skip `input[type="password"]` entirely.
9. **Never read credit card fields.** Skip `input[autocomplete*="cc-"]`.
10. **Skip banking and medical domains** unless the user explicitly allowlists them.
11. **All data stays local.** No network calls for inference. No telemetry. No analytics.
12. **Show a clear indicator** when the model is running.

### Code Quality

13. **TypeScript strict mode.** No `any` types unless wrapping an untyped third-party API, and even then wrap it in a typed adapter.
14. **Validate at system boundaries** with Zod schemas — message passing, storage reads, DOM metadata extraction.
15. **Do not over-abstract.** No wrapper classes for things used once. No "manager" classes unless they genuinely manage lifecycle.
16. **Keep prompt strings in `src/ai/prompts.ts`.** Never inline prompt text in business logic.
17. **Messages between content script ↔ background ↔ worker must use typed contracts** defined in `src/messaging/types.ts`.
18. **Prefer `chrome.storage.local`** for small settings. Use **IndexedDB** (via `idb`) for profile data, templates, and model metadata.
19. **No external API calls in V1.** If a feature requires a hosted service, defer it.

### UX Principles

20. **Short suggestions only.** Cap generated text to 2-3 sentences max.
21. **Always offer Accept / Edit / Dismiss.** Never force a suggestion.
22. **Progressive enhancement.** The extension must be useful with rules alone, before any model is downloaded.
23. **Show model download progress** when the user first triggers an AI feature.
24. **Debounce cursor suggestions.** Do not fire inference on every keystroke — wait for a pause.

### Testing

25. **Unit test rule engine and field detection** with Vitest.
26. **E2E test the full autofill flow** with Playwright on a test HTML page.
27. **Mock the AI worker** in tests — do not require model download in CI.

## Profile Fields (Canonical List)

These are the user-editable profile slots stored locally:

| Slot | Key |
|---|---|
| First Name | `firstName` |
| Last Name | `lastName` |
| Full Name | `fullName` |
| Email | `email` |
| Phone | `phone` |
| Address Line 1 | `address1` |
| Address Line 2 | `address2` |
| City | `city` |
| State / Province | `state` |
| ZIP / Postal Code | `postalCode` |
| Country | `country` |
| Company | `company` |
| Job Title | `jobTitle` |
| Website | `website` |
| LinkedIn | `linkedin` |
| Bio | `bio` |

## Message Flow

```
Content Script  ──msg──►  Background Service Worker  ──msg──►  AI Worker
     ▲                            │                              │
     │                            │                              │
     └────────── response ────────┘◄──────── result ─────────────┘
```

- Content script sends field metadata or selected text.
- Background decides: rules (instant) or AI (worker).
- Worker returns classification or generated text.
- Background relays result to content script.
- Content script renders the floating suggestion UI.
- User accepts → content script inserts into the DOM.

## Build Order

See `features/README.md` for the phased build plan with individual prompts for each feature chunk.
