For this requirement, I would not build a traditional frontend + backend web app. The core product should be a Chrome/Edge browser extension running primarily on-device.

The requirement itself points in that direction: it needs to observe focused fields, selected text, and editable areas across arbitrary websites, then show suggestions directly beside those elements. A normal web app cannot do that; a browser extension can.

Stack I would choose for you
Layer	Recommended technology	Why
Language	TypeScript	One language across the entire extension
Extension framework	WXT	Modern extension tooling, good MV3 support, Chrome/Edge/Firefox capable
UI	React + TypeScript	Fits your existing frontend experience
Styling	Tailwind CSS	Fast for popup/settings/floating UI
Browser standard	Manifest V3	Current Chrome/Edge extension architecture
Page integration	Content Scripts + DOM APIs	Detect inputs, selections and editable fields
Extension orchestration	Background Service Worker	Permissions, messaging, lifecycle
Small settings	chrome.storage.local	Preferences and lightweight configuration
Structured local data	IndexedDB + idb	Profiles, templates, history, model metadata
Local AI	WebLLM initially	Better fit for generative replies/completions
Model runtime alternative	Transformers.js	Useful for classification/smaller specialized models
AI execution	Web Worker	Keeps inference off the UI thread
Hardware acceleration	WebGPU → WASM fallback	Local inference across different machines
Floating UI	Floating UI	Position suggestions beside fields/selections
Validation	Zod	Typed storage and message contracts
Testing	Vitest + Playwright	Unit tests + real browser extension E2E

This is slightly different from the document's recommendation of Plasmo + React + TypeScript + Transformers.js + IndexedDB + Manifest V3.

I would personally choose WXT over Plasmo for a new project in 2026, but either architecture works.

Architecture
Chrome / Edge
┌─────────────────────────────────────────────────────────┐
│                  Browser Extension                      │
│                                                         │
│  Website                                                │
│     │                                                   │
│     ▼                                                   │
│  Content Script                                         │
│  ├── Field Detector                                     │
│  ├── Selection Detector                                 │
│  ├── DOM Context Extractor                              │
│  └── Floating Suggestion UI                             │
│          │                                              │
│          ▼                                              │
│     Rule Engine ──────────────┐                         │
│          │                    │                         │
│     High confidence      Needs AI                       │
│          │                    │                         │
│          ▼                    ▼                         │
│   Local Profile        Local AI Worker                  │
│                        WebLLM / Transformers.js          │
│                              │                          │
│                              ▼                          │
│                         WebGPU / WASM                    │
│                                                         │
│  Background Service Worker                              │
│  ├── Messaging                                          │
│  ├── Permissions                                        │
│  └── Extension lifecycle                                │
│                                                         │
│  Local Storage                                          │
│  ├── chrome.storage.local                               │
│  └── IndexedDB                                          │
└─────────────────────────────────────────────────────────┘

                  NO SERVER REQUIRED
                  NO DATABASE SERVER
                  NO HOSTED LLM REQUIRED

That separation matches the four major components described in the requirement: content script, suggestion UI, extension service worker, and local inference worker.

The important architectural decision: don't make everything AI

I would build this as a hybrid rules + AI system.

For example, suppose the page contains:

<input
  name="email"
  autocomplete="email"
  placeholder="Enter your email"
/>

You already know what this field is.

There is zero reason to run an LLM.

Focused Field
      ↓
Extract metadata
      ↓
Rule Engine
      ↓
Confidence > 0.9?
   /          \
 YES           NO
  ↓             ↓
Local Profile   AI classifier
  ↓             ↓
Suggestion ← Result

The requirements explicitly recommend deterministic mappings for fields such as email, tel, given-name, and family-name, using AI only when necessary.

I would implement three AI lanes:

LANE 1 — Deterministic
No AI

"Email" → profile.email
"Phone" → profile.phone
"First Name" → profile.firstName

Latency: effectively instant


LANE 2 — Classification
Small ML/model

"Where should we send your goodies?"
        ↓
AI determines:
{ slot: "address_1", confidence: 0.91 }


LANE 3 — Generation
Small local LLM

Selected LinkedIn post
        ↓
"Suggest a professional reply"
        ↓
Local LLM
        ↓
3 short responses

This is important because running a generative model for every field would make the extension unnecessarily slow and resource-heavy.

WebLLM vs Transformers.js

I wouldn't automatically use the same model/runtime for every feature.

Autofill classification

Use:

Rules first → Transformers.js if ambiguous

You don't need a full generative LLM just to classify:

"Company / Organization"

→ company

A lightweight classifier or even fuzzy matching can handle most cases.

Reply generation

Use:

WebLLM + a small instruct model

Example:

Selected text:

"We're excited to announce the launch
of our new AI platform..."

User clicks:
Suggest Reply

        ↓

Local LLM

        ↓

1. "Congratulations on the launch. Looking
   forward to seeing how the platform evolves."

2. "Interesting direction. I'd be curious to
   see how you're approaching..."

3. "Great milestone for the team..."
Cursor autocomplete

Also use the local generative model, but implement this last.

The document correctly puts cursor-aware suggestions after deterministic autofill and selected-text replies because inline generation is significantly harder to get right.

Storage architecture

No PostgreSQL, MongoDB, Supabase, Firebase, or Node backend is necessary for V1.

Use:

chrome.storage.local
│
├── settings
├── feature flags
├── permissions
└── lightweight preferences


IndexedDB
│
├── userProfile
│   ├── firstName
│   ├── lastName
│   ├── email
│   ├── phone
│   ├── addresses[]
│   ├── company
│   └── website
│
├── replyTemplates
├── acceptedSuggestions
├── modelMetadata
└── cachedData

This aligns with the privacy-first requirement to keep profile data, templates, model choices, settings, and accepted suggestions locally.

One key limitation: your extension cannot simply extract Chrome's saved passwords, cards, addresses, etc. as raw autofill data. You need your own extension-managed local profile or an import mechanism.

What I would build as V1

Don't attempt Grammarly + Chrome Autofill + Copilot simultaneously.

Build in this order:

Extension shell
WXT
React
TypeScript
Tailwind
Manifest V3
Local Profile Manager
Personal
First Name
Last Name
Email
Phone

Address
Street
City
State
PIN
Country

Professional
Company
Job Title
Website
LinkedIn
Bio
DOM Field Detector

Detect:

<input>
<textarea>
contenteditable
autocomplete
name
id
placeholder
<label>
aria-label
surrounding text
form heading
Rule-based autofill
Focus field

Email
┌───────────────────────────────┐
│                               │
└───────────────────────────────┘
   ↓
┌──────────────────────────────┐
│ Suggested                    │
│ shanit@example.com      Tab  │
└──────────────────────────────┘

No AI yet.

At this point you already have a usable product.

Floating Suggestion UI

Use Floating UI and preferably isolate styles with a Shadow DOM, because arbitrary websites can otherwise interfere with your extension CSS.

Selected-text AI replies
User selects text
        ↓
Small floating action appears
        ↓
"Suggest reply"
        ↓
Extract limited surrounding context
        ↓
Web Worker
        ↓
WebLLM
        ↓
3 replies
AI field classification

Only invoke AI when your rules have low confidence.

Cursor autocomplete

Implement last:

I think the biggest problem with this approach is|
                                                ↑

Ghost suggestion:
"the additional complexity it introduces."
Suggested project structure
local-assistant/
│
├── entrypoints/
│   ├── background.ts
│   │
│   ├── content/
│   │   ├── index.ts
│   │   └── style.css
│   │
│   ├── popup/
│   │   ├── App.tsx
│   │   └── index.html
│   │
│   └── options/
│       ├── App.tsx
│       └── index.html
│
├── src/
│   ├── autofill/
│   │   ├── fieldDetector.ts
│   │   ├── fieldClassifier.ts
│   │   ├── ruleEngine.ts
│   │   └── autofillEngine.ts
│   │
│   ├── context/
│   │   ├── domContext.ts
│   │   ├── selectionContext.ts
│   │   └── cursorContext.ts
│   │
│   ├── ai/
│   │   ├── modelManager.ts
│   │   ├── prompts.ts
│   │   ├── inference.worker.ts
│   │   └── generation.ts
│   │
│   ├── storage/
│   │   ├── profileStore.ts
│   │   ├── indexedDb.ts
│   │   └── settingsStore.ts
│   │
│   ├── messaging/
│   │   ├── types.ts
│   │   └── handlers.ts
│   │
│   ├── components/
│   │   ├── SuggestionCard.tsx
│   │   ├── ReplySuggestions.tsx
│   │   └── ModelDownload.tsx
│   │
│   └── types/
│
├── public/
│
├── wxt.config.ts
├── package.json
└── tsconfig.json
What I would specifically avoid

I would not start with:

Angular: technically possible, but unnecessary weight for an extension like this. React fits the embedded UI model better.
Express/FastAPI backend: contradicts the local-first goal unless you later add optional cloud features.
PostgreSQL/Supabase/Firebase: unnecessary for V1 local storage.
LangChain: substantial abstraction without much benefit here.
Vector DB/RAG: there is currently no real retrieval problem requiring it.
A huge 7B+ local model as the baseline: download size, memory usage, startup latency, and weaker laptops become major problems.
AI for every autofill field: deterministic rules will be faster and more reliable.
Cursor completion first: it's probably the hardest feature while providing the least straightforward MVP validation.

The requirement also establishes security boundaries worth enforcing architecturally: never auto-submit, don't store passwords, skip password/card fields, require visible approval before insertion, and default to local processing.

Final stack
WXT
  +
React
  +
TypeScript
  +
Tailwind CSS
  +
Manifest V3
  +
Content Scripts / Shadow DOM
  +
Floating UI
  +
chrome.storage.local
  +
IndexedDB (idb)
  +
Zod
  +
Web Workers
  +
Rules Engine
  +
Transformers.js ── classification
  +
WebLLM ────────── generation
  +
WebGPU / WASM
  +
Vitest + Playwright

Given your existing React/TypeScript/frontend and browser-extension-adjacent experience, this architecture also avoids forcing you to learn an unrelated backend stack before you can build the core product. The biggest new technical areas would be Manifest V3 extension architecture, robust DOM/contenteditable handling, extension messaging, IndexedDB, Web Workers, and browser-local LLM inference—which are exactly the areas worth learning for this product.