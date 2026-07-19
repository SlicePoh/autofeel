# Feature 07 — Floating Suggestion UI

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-06 are complete.

Also read `features/07-floating-ui/SKILL.md` for UI-specific patterns.

## Task

Build the floating suggestion card that appears next to focused form fields, isolated in a Shadow DOM.

### 1. Create `src/components/SuggestionCard.tsx`

A React component that renders inside a Shadow DOM and shows:

- The suggested value (truncated if longer than 60 chars)
- The matched slot name as a subtle label (e.g., "Email", "Phone")
- The confidence indicator (rule icon vs AI icon)
- Three action buttons:
  - **Accept** (Tab or click) — inserts the value
  - **Edit** — opens inline editing of the suggestion before accepting
  - **Dismiss** (Esc or click) — hides the card

### 2. Create the Shadow DOM host

In the content script:

- Create a `<div id="autofeel-host">` and append it to `document.body`
- Attach a Shadow DOM (`mode: "open"`)
- Render the React suggestion card inside the shadow root
- Inject Tailwind styles into the shadow root (use a separate compiled CSS file or inline critical styles)

### 3. Positioning with Floating UI

Use `@floating-ui/dom` to position the suggestion card:

- Anchor to the currently focused field element
- Default placement: `bottom-start`
- Fallback placements: `top-start`, `bottom-end`, `top-end`
- Offset: 4px from the field
- Use `autoUpdate` to reposition on scroll/resize
- Clean up the auto-update listener when the card is hidden

### 4. Keyboard handling

- `Tab` — accept the suggestion
- `Escape` — dismiss
- `ArrowDown` — if multiple suggestions, cycle through them
- Prevent these keys from propagating to the page when the card is visible

### 5. Show/hide logic

In `entrypoints/content/index.ts`:

- When a `SUGGESTION_RESULT` is received with a non-null suggestion:
  - Show the floating card anchored to the focused field
  - Populate with the suggestion data
- When the user focuses a different field or clicks outside:
  - Hide the card
- When accepted:
  - Insert the value into the field (see step 6)
  - Hide the card
  - Log the accepted suggestion via messaging

### 6. Create `src/autofill/insertSuggestion.ts`  (or keep in content as `insert-suggestion.ts`)

Implement `insertValue(element: Element, value: string)`:

- For `<input>` and `<textarea>`:
  - Set `.value`
  - Dispatch `input` and `change` events (so React/Angular/Vue forms detect the change)
- For `contenteditable`:
  - Use `document.execCommand("insertText", false, value)` as primary
  - Fallback to setting `textContent` if needed
- Never auto-submit — only fill the field

### 7. Styling

- Tailwind classes for the card
- Subtle shadow, rounded corners, small font
- Light background with slight border
- Should not look intrusive on any website
- Max width: 350px
- Dark mode support via `prefers-color-scheme`

## Acceptance Criteria

- [ ] Shadow DOM host created and isolated from page styles
- [ ] Suggestion card renders with value, slot label, actions
- [ ] Floating UI positions card next to focused field
- [ ] Card repositions on scroll/resize
- [ ] Accept inserts value and dispatches change events
- [ ] Dismiss hides the card
- [ ] Keyboard shortcuts work (Tab, Escape)
- [ ] No style leakage to/from the host page
- [ ] Dark mode works
