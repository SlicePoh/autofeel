# Feature 02 — Messaging & Types

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root for full rules. Feature 01 (extension shell) is complete.

## Task

Create the typed messaging layer that content scripts, background worker, and AI worker will use to communicate.

### 1. Define message types in `src/messaging/types.ts`

Create Zod schemas and TypeScript types for all message contracts:

```typescript
// Direction: Content Script → Background
- DETECT_FIELD: { fieldMeta: FieldMeta }
- GET_SUGGESTION: { fieldMeta: FieldMeta }
- GET_REPLY_SUGGESTIONS: { selectedText: string, context: string }
- GET_CURSOR_COMPLETION: { precedingText: string, context: string }
- ACCEPT_SUGGESTION: { fieldId: string, value: string }

// Direction: Background → Content Script
- SUGGESTION_RESULT: { suggestion: string | null, source: "rule" | "ai", confidence: number }
- REPLY_RESULT: { replies: string[] }
- COMPLETION_RESULT: { completion: string }
- ERROR: { message: string }

// Direction: Background → AI Worker
- CLASSIFY_FIELD: { fieldMeta: FieldMeta }
- GENERATE_REPLIES: { selectedText: string, context: string }
- GENERATE_COMPLETION: { precedingText: string, context: string }

// Direction: AI Worker → Background
- CLASSIFICATION_RESULT: { slot: ProfileSlot, confidence: number }
- GENERATION_RESULT: { text: string | string[] }
- MODEL_PROGRESS: { stage: string, progress: number }
- MODEL_READY: {}
- WORKER_ERROR: { message: string }
```

### 2. Define `FieldMeta` type

```typescript
interface FieldMeta {
  fieldId: string;         // generated unique ID for this field instance
  tagName: string;         // "INPUT" | "TEXTAREA" | "DIV" etc
  inputType: string;       // "text" | "email" | "tel" etc
  name: string;            // name attribute
  id: string;              // id attribute
  placeholder: string;     // placeholder text
  autocomplete: string;    // autocomplete attribute
  label: string;           // associated label text
  ariaLabel: string;       // aria-label
  nearestHeading: string;  // closest heading above the field
  formAction: string;      // parent form action
  isContentEditable: boolean;
}
```

### 3. Define `ProfileSlot` type

An enum or union of all canonical profile field keys from SKILL.md:
`firstName | lastName | fullName | email | phone | address1 | address2 | city | state | postalCode | country | company | jobTitle | website | linkedin | bio | unknown`

### 4. Create typed message helpers in `src/messaging/handlers.ts`

Create helper functions:
- `sendToBackground(message)` — typed wrapper around `browser.runtime.sendMessage`
- `sendToContentScript(tabId, message)` — typed wrapper around `browser.tabs.sendMessage`
- `onBackgroundMessage(handler)` — typed listener registration

Use Zod `.parse()` to validate incoming messages at the boundary.

### 5. Validation

All messages must be validated with Zod on receipt. If validation fails, log the error and return an ERROR message.

## Acceptance Criteria

- [ ] All message types defined with Zod schemas
- [ ] FieldMeta and ProfileSlot types exported
- [ ] Typed send/receive helpers work
- [ ] Message validation catches malformed messages
- [ ] No `any` types
