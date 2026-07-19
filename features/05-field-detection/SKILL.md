# DOM Field Detection — Skill

## When This Applies

Follow these rules whenever you create or modify code in `src/autofill/fieldDetector.ts`, `src/context/domContext.ts`, or any content script code that reads from the DOM.

## Field Detection Patterns

### Supported element types

AutoFeel must detect these interactive elements:
- `<input>` (all types except password, hidden, and credit card)
- `<textarea>`
- `<select>`
- Elements with `contenteditable="true"` or `contenteditable=""`
- Elements with `role="textbox"`

### Label resolution priority

Always try label sources in this order:
1. `<label for="id">` — explicit `for` attribute pointing to the field's `id`
2. `<label>` ancestor — the field is nested inside a `<label>` element
3. `aria-label` attribute on the field
4. `aria-labelledby` → resolve each referenced ID to its `.textContent`
5. `placeholder` attribute
6. Nearest preceding visible text (sibling text node, `<span>`, `<div>`) within the same parent, max 100px above

Combine label text with placeholder for richer signals when both exist.

### Generating stable field IDs

Generate `fieldId` by combining:
- Page URL path (not query params)
- Form index on the page (nth `<form>`)
- Field index within the form
- Field `name` or `id` attribute

This allows the rule engine to recognize the same field across page reloads.

### Heading resolution

Walk up the DOM from the field looking for the nearest:
1. `<legend>` (inside a `<fieldset>`)
2. `<h1>` through `<h6>`
3. Element with `role="heading"`

Stop at `<form>` boundary or after 10 ancestor levels.

## Rules

1. **Never read field values.** Only read metadata (label, name, type, placeholder). Reading values is a privacy concern.
2. **Never read password fields.** Skip `input[type="password"]` unconditionally.
3. **Never read credit card fields.** Skip any field where `autocomplete` contains `cc-` or name/id suggests credit card data.
4. **Handle dynamic DOMs gracefully.** SPAs may add/remove fields. Use MutationObserver if needed, but don't observe the entire document body — only observe forms or known containers.
5. **Debounce rapid focus changes.** If the user tabs through fields quickly, don't fire a detection for every intermediate field. Use a 150ms debounce.
6. **Normalize text.** Trim whitespace, collapse multiple spaces, lowercase for matching purposes (but preserve original case in FieldMeta).
7. **Be defensive.** Any DOM read can throw if the element is removed mid-read. Wrap in try/catch and return null on failure.
8. **contenteditable regions** may not have standard attributes. For these, extract `role`, `aria-label`, and surrounding heading/context.
