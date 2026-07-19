# Feature 05 — DOM Field Detection

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-04 are complete.

Also read `features/05-field-detection/SKILL.md` for field detection patterns.

## Task

Build the content script module that detects focused form fields and extracts rich metadata about them.

### 1. Create `src/autofill/fieldDetector.ts`

Implement a `FieldDetector` class or module with:

#### `detectActiveField(): FieldMeta | null`

When called, inspect `document.activeElement` and return a `FieldMeta` object (type from `src/messaging/types.ts`) with:

- `fieldId` — generate a stable ID from element position/attributes
- `tagName` — the element's tag name
- `inputType` — `type` attribute (default `"text"`)
- `name` — `name` attribute
- `id` — `id` attribute
- `placeholder` — `placeholder` attribute
- `autocomplete` — `autocomplete` attribute
- `label` — resolved label text (see label resolution below)
- `ariaLabel` — `aria-label` attribute
- `nearestHeading` — text of the closest `<h1>`-`<h6>` above the element
- `formAction` — parent `<form>` action attribute
- `isContentEditable` — whether it's a `contenteditable` element

#### Label resolution strategy

Try in order:
1. `<label for="fieldId">` — explicit label
2. `<label>` wrapping the input — implicit label
3. `aria-label` attribute
4. `aria-labelledby` → resolve to referenced element text
5. `placeholder` as fallback
6. Nearest preceding text node or `<span>` within 100px

### 2. Create `src/context/domContext.ts`

Implement `extractDOMContext(element: Element)`:
- Get surrounding form structure
- Find the form heading (nearest `<h1>`-`<h6>` or `<legend>` above)
- Get sibling field labels (to understand form context)
- Return a `DOMContext` object with this ambient information

### 3. Update `entrypoints/content/index.ts`

Wire up event listeners:
- `focusin` — detect when user focuses a field
- `focusout` — clear current field state
- Filter out: `input[type="password"]`, `input[type="hidden"]`, `input[autocomplete*="cc-"]`
- On valid field focus, extract `FieldMeta` and send `DETECT_FIELD` message to background

### 4. Security filters

Skip these elements entirely:
- `input[type="password"]`
- `input[type="hidden"]`
- Any field with `autocomplete` containing `cc-` (credit card)
- Any field with `name` or `id` containing `password`, `passwd`, `pwd`
- Fields inside iframes from different origins (cannot access anyway)

## Acceptance Criteria

- [ ] Focused input/textarea/contenteditable detected
- [ ] FieldMeta populated with all available attributes
- [ ] Label resolution works across all strategies
- [ ] Nearest heading found correctly
- [ ] Password and credit card fields are skipped
- [ ] DETECT_FIELD message sent to background on field focus
- [ ] No errors on pages with no forms
