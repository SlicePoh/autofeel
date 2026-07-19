# AutoFeel — Feature Build Plan

## How to Use This Folder

Each numbered folder contains a **PROMPT.md** — a self-contained prompt you paste into an AI coding assistant to build that feature. Work through them **in order**; each assumes the previous ones are complete.

Broader features also include a **SKILL.md** — reference instructions the AI should follow while implementing that specific feature. Attach the root `SKILL.md` **plus** the feature's `SKILL.md` when working on those features.

## Build Order

### Phase 1 — Foundation

| # | Feature | Folder | Has Skill? | Description |
|---|---------|--------|------------|-------------|
| 01 | Extension Shell | `01-extension-shell/` | No | WXT + React + TS + Tailwind + MV3 scaffold |
| 02 | Messaging & Types | `02-messaging-types/` | No | Typed message contracts, Zod schemas |
| 03 | Storage Layer | `03-storage-layer/` | **Yes** | chrome.storage.local + IndexedDB via idb |

**Milestone:** Extension loads in Chrome, has popup/options pages, typed message passing works, storage reads/writes work.

### Phase 2 — Profile & Detection

| # | Feature | Folder | Has Skill? | Description |
|---|---------|--------|------------|-------------|
| 04 | Profile Management UI | `04-profile-management/` | No | Options page for editing user profile |
| 05 | DOM Field Detection | `05-field-detection/` | **Yes** | Detect inputs, extract labels, metadata |
| 06 | Rule Engine | `06-rule-engine/` | No | Deterministic field → profile slot matching |

**Milestone:** Extension detects focused fields, matches them to profile data via rules, no AI yet.

### Phase 3 — Suggestion UI & Autofill

| # | Feature | Folder | Has Skill? | Description |
|---|---------|--------|------------|-------------|
| 07 | Floating Suggestion UI | `07-floating-ui/` | **Yes** | Shadow DOM card with accept/edit/dismiss |
| 08 | Autofill Flow Integration | `08-autofill-integration/` | No | Wire detection → rules → UI → DOM insertion |

**Milestone:** User focuses a field, sees a suggestion card, clicks accept, value is inserted. **Usable product without AI.**

### Phase 4 — AI Features

| # | Feature | Folder | Has Skill? | Description |
|---|---------|--------|------------|-------------|
| 09 | AI Worker Infrastructure | `09-ai-worker/` | **Yes** | Web Worker, model loading, progress, WebGPU/WASM |
| 10 | AI Field Classification | `10-ai-classification/` | No | Transformers.js classifier for ambiguous fields |
| 11 | Selection & Reply Suggestions | `11-reply-suggestions/` | **Yes** | Selected text → WebLLM → 3 short replies |

**Milestone:** AI classifies ambiguous fields, generates reply suggestions for selected text.

### Phase 5 — Advanced

| # | Feature | Folder | Has Skill? | Description |
|---|---------|--------|------------|-------------|
| 12 | Cursor Autocomplete | `12-cursor-autocomplete/` | **Yes** | Inline ghost-text suggestions while typing |
| 13 | Settings & Feature Flags | `13-settings/` | No | Granular controls, domain allowlist/blocklist |
| 14 | Testing & Polish | `14-testing/` | No | Vitest unit tests, Playwright E2E |

**Milestone:** Full feature set, tested, polished.

## Feature Dependency Graph

```mermaid
flowchart TD
    A[01 Extension Shell] --> B[02 Messaging & Types]
    A --> C[03 Storage Layer]
    B --> D[04 Profile Management UI]
    C --> D
    B --> E[05 Field Detection]
    D --> F[06 Rule Engine]
    E --> F
    F --> G[07 Floating Suggestion UI]
    G --> H[08 Autofill Integration]
    B --> I[09 AI Worker]
    I --> J[10 AI Classification]
    I --> K[11 Reply Suggestions]
    J --> H
    H --> L[12 Cursor Autocomplete]
    K --> L
    H --> M[13 Settings]
    L --> N[14 Testing]
    M --> N
```

## Tips

- Always attach the root **SKILL.md** alongside any feature prompt.
- After each phase milestone, manually test in Chrome before moving on.
- You can skip Phase 5 features (12-14) for an MVP and still have a working product after Phase 3.
