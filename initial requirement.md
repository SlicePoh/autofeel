# Local Autofill Assistant Project Guide

## Goal

Build a privacy-first assistant that runs on the user's machine, watches the current page context, and suggests:

- form autofill values
- reply or comment drafts for selected text
- short text completions near the active cursor

The closest fit is **not** a normal website. It is a **browser extension** with a local inference engine.

Rift Cut already proves the key technical idea: download a model in the browser, run it in a worker, and keep inference local. For this new product, reuse that pattern, but move it into a browser-extension architecture.

## Short Answer

Yes, you can build this without a hosted LLM API.

Good options:

- **Transformers.js** for browser-based local inference with WebGPU or WASM
- **ONNX Runtime Web** if you want tighter control over model execution
- **WebLLM** if you want a chat-style local model optimized for browser use

For your use case, start with **Transformers.js** or **WebLLM**.

## Important Constraint

You **cannot directly read Chrome or Google-saved autofill data** such as saved addresses, cards, or passwords from a normal website or browser extension.

That means:

- you can detect fields on the page
- you can suggest values from data the user stores inside your extension
- you can let the user create a local profile like name, email, phone, address, company, bio, and common replies
- you can trigger a suggestion UI when a field is focused
- you cannot extract the browser's private autofill vault and read it as raw data

If your product depends on browser-saved personal data, the safe product design is:

- let the user maintain their own local profile in the extension
- optionally import profile data from a JSON or CSV file
- store everything in browser local storage or IndexedDB

## Recommended Product Shape

Build a **Chrome or Edge extension** with four parts:

1. **Content script**
   Detects focused inputs, textareas, editable regions, and text selections on the current page.

2. **Suggestion UI**
   Renders a small floating suggestion card near the cursor or active field.

3. **Background or extension service worker**
   Coordinates settings, storage, permissions, and messaging.

4. **Local inference worker**
   Downloads and runs the model in the browser, similar to Rift Cut's worker pattern.

## Recommended Architecture

```mermaid
flowchart LR
    A[User focuses field or selects text] --> B[Content Script]
    B --> C[Page Context Extractor]
    C --> D[Rule Engine]
    D -->|simple case| E[Local Profile Suggestion]
    D -->|needs generation| F[Inference Worker]
    F --> G[Transformers.js or WebLLM Model]
    E --> H[Floating Suggestion UI]
    G --> H
    H --> I[Accept / Edit / Dismiss]
    I --> B
    J[Extension Storage] --> E
    J --> F
```

## Why a Browser Extension Instead of a Web App

A normal web app cannot observe arbitrary pages, active fields, selections, or cursor context across the browser.

A browser extension can:

- inspect the DOM of the current tab after permission is granted
- listen for focus, input, and selection changes
- place UI next to the current field
- insert accepted suggestions into the page
- keep all inference on-device

If you want this to work outside the browser too, the next step would be an **Electron** or **Tauri** desktop app, but the browser extension is the right MVP.

## Recommended Tech Stack

### Core

- **Plasmo** for browser extension scaffolding
- **React + TypeScript** for popup, options page, and side panel
- **Transformers.js** for local model inference
- **IndexedDB** for local cached profiles, prompt presets, and model metadata
- **Chrome Extension Manifest V3**

### Helpful libraries

- `idb` for IndexedDB access
- `zod` for schema validation
- `webextension-polyfill` for cleaner browser APIs
- `floating-ui` for positioning the suggestion panel near the active field

## Product Capabilities to Build First

Start with three narrow features.

### 1. Form autofill suggestions

When the user focuses a field, detect:

- field name
- placeholder
- label text
- nearest form heading
- input type
- autocomplete attribute

Then match the field to a local profile slot:

- first name
- last name
- full name
- email
- phone
- address line 1
- address line 2
- city
- state
- country
- ZIP or postal code
- company
- website

This feature should be mostly **rules + classification**, not full text generation.

### 2. Selected-text reply suggestions

When the user highlights text in X, LinkedIn, email, or a comment box:

- capture the selected text
- capture a small amount of nearby context
- send it to the local model
- return 1 to 3 short reply suggestions

### 3. Cursor-aware writing suggestions

When the user is typing in a textarea or contenteditable region:

- inspect the last few sentences
- infer the writing intent
- suggest a short completion or rewrite

## Architecture by Layer

### Content script

Responsibilities:

- track `focusin`, `input`, `selectionchange`, and `mouseup`
- detect the active element
- extract DOM metadata for the current field
- capture selected text when relevant
- ask the background worker for a suggestion
- render a floating accept or dismiss UI

### Rule engine

Do not send every interaction to a model.

Use a rule engine first for cases like:

- `email` field maps to saved email
- `tel` field maps to saved phone
- `given-name` maps to first name
- `family-name` maps to last name

This keeps latency low and avoids loading a model for easy cases.

### Local model worker

Use a dedicated worker exactly like Rift Cut does for image inference.

Responsibilities:

- lazy-load the model on first use
- choose `webgpu` when available and `wasm` otherwise
- stream model download progress to the UI
- keep the main thread responsive
- reuse a loaded model instance across requests

### Storage

Store locally only:

- user profile data
- reusable reply templates
- feature flags
- model choice
- generation settings
- recent accepted suggestions

Use:

- `chrome.storage.local` for small settings
- `IndexedDB` for larger cached data

## Model Strategy

Use two lanes.

### Lane A: rules and mapping

Use heuristics for structured form filling. This is faster and more reliable than generation.

Examples:

- `autocomplete="email"` -> saved email
- label contains `company` -> saved company
- label contains `postal` or `zip` -> saved postal code

### Lane B: local generation

Use a small local instruction model for:

- reply suggestions
- short rewrites
- one-line completions
- field interpretation when the labels are ambiguous

Practical guidance:

- keep the first model small enough to feel usable on laptop hardware
- prefer short outputs over long completions
- cap prompt context aggressively
- expect much better performance on desktop Chrome with WebGPU enabled

## Suggested MVP Flow

### Form fill

1. User focuses an input.
2. Content script extracts label, type, placeholder, and autocomplete.
3. Rule engine tries a deterministic match.
4. If confidence is high, show a one-click suggestion.
5. If confidence is low, ask the model to classify the field.
6. Insert only after the user accepts.

### Reply suggestion

1. User selects text or focuses a reply box.
2. Content script collects selected text and nearby page context.
3. Worker prompts the local model for 3 short replies.
4. UI shows suggestions near the selection or field.
5. Accepted suggestion is inserted into the page.

## Minimal Prompt Design

Keep prompts short and structured.

### Field classification prompt

```text
Classify this form field into one of these slots:
first_name, last_name, full_name, email, phone, address_1, address_2, city, state, postal_code, country, company, website, other

Field label: "{{label}}"
Placeholder: "{{placeholder}}"
Name attribute: "{{name}}"
Autocomplete: "{{autocomplete}}"
Input type: "{{type}}"

Return JSON:
{"slot":"...","confidence":0.0}
```

### Reply suggestion prompt

```text
Write 3 short reply suggestions.
Tone: helpful, concise, natural.
Do not use hashtags or emojis.
Source text:
"{{selectedText}}"
```

## Security and Privacy Rules

Set these rules early.

- never auto-submit a form
- never auto-fill without visible user approval
- never store passwords
- never read credit card fields
- skip `input[type="password"]`
- skip banking and medical domains unless the user explicitly allows them
- process everything locally by default
- show a clear indicator when the model is running

## Practical Limitations

You should expect these constraints.

- small local models are weaker than hosted frontier models
- first-run model download can still be large
- mobile browser support is limited
- some sites aggressively virtualize the DOM and will need site-specific handling
- WebGPU availability varies by browser and hardware

Because of that, design the UX around:

- short suggestions
- user approval
- fast fallback rules
- progressive enhancement

## Suggested Project Structure

```text
local-autofill-assistant/
  package.json
  tsconfig.json
  public/
    icon.png
  src/
    background/
      index.ts
    content/
      index.ts
      field-detector.ts
      selection-detector.ts
      dom-context.ts
      insert-suggestion.ts
    worker/
      inference.worker.ts
      prompts.ts
      model.ts
    ui/
      floating-suggestion.tsx
      popup.tsx
      options.tsx
      sidepanel.tsx
    lib/
      profile-store.ts
      rules.ts
      schemas.ts
      message-types.ts
      permissions.ts
```

## Step-by-Step Build Plan

### Phase 1: Scaffold the extension

Use Plasmo for the cleanest start.

```bash
npx plasmo init local-autofill-assistant
cd local-autofill-assistant
npm install @huggingface/transformers idb zod webextension-polyfill @floating-ui/dom
```

### Phase 2: Build field detection

Implement:

- current active element tracking
- label and placeholder extraction
- field type normalization
- detection for input, textarea, and contenteditable

### Phase 3: Add local profile storage

Create an options page where the user stores:

- name
- contact info
- address
- company
- bio
- reusable comment styles

Keep it local only.

### Phase 4: Add rules-based suggestions

Before adding a model, make deterministic autofill work for standard fields.

This will give you a useful product very quickly.

### Phase 5: Add the inference worker

Mirror Rift Cut's pattern:

- one shared worker
- lazy model load
- progress events
- reusable model instance
- `webgpu` or `wasm` device selection

### Phase 6: Add reply generation

Start with selected-text reply suggestions only. That is easier to evaluate than full cursor prediction.

### Phase 7: Add cursor suggestions

Only after the first two flows are stable, add inline suggestions while typing.

## How Rift Cut's Pattern Transfers

Rift Cut already uses the right primitives for local inference:

- browser-side model loading
- dedicated worker execution
- progress updates during model download
- hardware-aware fallback from WebGPU to WASM

The main difference is the input surface:

- Rift Cut processes uploaded files and images
- your new app will process DOM context, selected text, and focused inputs

## Recommendation for Version 1

Do **not** start with a full general-purpose local LLM assistant.

Start with this narrower product:

- profile-based autofill suggestions
- selected-text reply suggestions
- local-only storage
- visible accept or dismiss UX

That version is much more realistic, faster to ship, and still aligned with the privacy-first idea.

## If You Want a Simple Decision

Use this stack for V1:

- **Plasmo**
- **React + TypeScript**
- **Transformers.js**
- **IndexedDB**
- **Manifest V3**
- **Rules first, model second**

## Next Build Order

1. Create the extension shell.
2. Build local profile storage.
3. Build field detection and deterministic autofill.
4. Add floating suggestion UI.
5. Add local model worker for reply suggestions.
6. Add model-based field classification only for ambiguous fields.

If you want, the next step can be a full starter spec with:

- manifest structure
- folder layout
- core TypeScript interfaces
- worker message contracts
- first-pass implementation plan for each file