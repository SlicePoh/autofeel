# Feature 12 — Cursor Autocomplete

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-11 are complete.

Also read `features/12-cursor-autocomplete/SKILL.md` for cursor completion patterns.

## Task

Add inline ghost-text suggestions while the user is typing in textareas and contenteditable regions.

### 1. Create `src/context/cursorContext.ts`

Implement `captureCursorContext(element: Element)`:

- Get the text before the cursor position:
  - For `<textarea>`: use `selectionStart` to get preceding text
  - For `contenteditable`: use `window.getSelection()` and walk the DOM to extract preceding text
- Get the last 2-3 sentences (max 300 characters)
- Get the field context (label, heading, page title)
- Return:

```typescript
interface CursorContext {
  precedingText: string;    // text before cursor, last 300 chars
  fieldMeta: FieldMeta;     // metadata about the field
  pageTitle: string;
  domain: string;
}
```

### 2. Implement typing detection

In `entrypoints/content/index.ts`:

- Listen for `input` events on textareas and contenteditable regions
- Debounce with **800ms** delay (don't fire during active typing)
- Only trigger if:
  - `settings.enableCursorCompletion` is true
  - The preceding text is at least 20 characters
  - The user has paused typing (800ms of no input)
  - No other suggestion is currently showing

### 3. Ghost text rendering

Show the completion as ghost text (semi-transparent) after the cursor:

**For textarea:**
- Create an overlay `<div>` positioned exactly over the textarea
- Mirror the textarea's font, padding, line-height
- Show the ghost text starting at the cursor position
- Ghost text is styled with `opacity: 0.4` and `color: gray`

**For contenteditable:**
- Insert a `<span>` with ghost styling at the cursor position
- Use a specific class/data attribute to identify it as a ghost suggestion
- Remove the ghost span on any user input

### 4. Accept/dismiss

- **Tab** — accept the ghost text (insert it as real text)
- **Escape** — dismiss the ghost text
- **Any other key** — dismiss and let the keystroke through
- **Arrow keys** — dismiss

### 5. Completion prompt

In `src/ai/prompts.ts`:

```typescript
export function buildCompletionPrompt(precedingText: string, context: string): string {
  return `Complete the following text naturally. Write only the completion, not the original text. Keep it under 1 sentence.

Context: ${context}

Text so far:
"${precedingText}"

Completion:`;
}
```

### 6. Wire into background and worker

- Content script sends `GET_CURSOR_COMPLETION` with `CursorContext`
- Background forwards to AI worker
- Worker generates a short completion (max 50 tokens)
- Background returns `COMPLETION_RESULT`
- Content script renders ghost text

### 7. Cancellation

If the user starts typing again while a completion request is in-flight:
- Cancel the pending request (via the requestId mechanism in modelManager)
- Don't show stale results

## Acceptance Criteria

- [ ] Ghost text appears after 800ms typing pause
- [ ] Ghost text matches the field's font and position
- [ ] Tab accepts and inserts the completion
- [ ] Escape and other keys dismiss the ghost text
- [ ] Debouncing prevents excessive AI calls
- [ ] In-flight requests are cancelled on new input
- [ ] Works in textareas and contenteditable
- [ ] Does not trigger in short text fields (< 20 chars)
- [ ] Performance is acceptable (no UI jank)
