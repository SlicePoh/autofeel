# AutoFeel — UI Bug Fix, Suggestion Pipeline Debugging, and Document Parsing Refactor

## Context

AutoFeel is a WXT + React + TypeScript Manifest V3 browser extension with local-first autofill, local AI field classification, selected-text reply generation, cursor completion, profile storage, and document upload.

The major features already exist. Do **not** rebuild the application or replace the architecture.

This task is a focused debugging and UX refactor based on current manual testing.

There are three visible problems:

1. The floating autofill suggestion card opens but does not visibly show the actual suggested value.
2. The suggestion card UI is visually poor and appears detached/misaligned from the active field.
3. Uploaded resume documents show random numeric/token-like content instead of clean extracted resume text.

Fix these issues systematically and add regression tests.

---

# 1. Current Stack

Keep the existing stack and architecture:

- WXT 0.20.x
- React
- TypeScript
- Manifest V3
- Tailwind CSS v4 for extension pages
- Shadow DOM for injected page UI
- `@floating-ui/dom`
- Zod
- IndexedDB through `idb`
- `chrome.storage.local`
- `@huggingface/transformers`
- `@mlc-ai/web-llm`
- Web Workers
- Vitest

Do not introduce a backend.

Do not introduce a cloud database.

Do not replace WXT.

Do not replace the existing rule-engine-first architecture.

---

# 2. Bug 1 — Suggestion Card Opens but Suggested Value Is Missing

## What is visible during manual testing

On a registration form, the user focuses the **Email Address** field.

The field currently contains:

```text
shanit
```

AutoFeel correctly detects the field and opens its floating suggestion card.

However, the card visually contains only:

```text
[ Rule ]

Accept Tab    Edit    Dismiss Esc
```

There is a large empty area where the suggested value should appear.

This means the extension is successfully reaching at least part of the suggestion flow:

```text
focusin
  ->
field detection
  ->
background request
  ->
rule matching
  ->
SuggestionCard.show(...)
```

but the actual suggestion value is either:

1. missing before it reaches the UI,
2. incorrectly mapped between message types,
3. present but not rendered,
4. rendered with invisible CSS,
5. overwritten by state/render logic,
6. clipped by layout/CSS.

Do not assume this is only a CSS problem.

Trace the complete data flow.

---

# 3. Debug the Suggestion Data Pipeline

Trace this exact path:

```text
entrypoints/content.ts
    |
    v
detectActiveField()
    |
    v
requestSuggestion()
    |
    v
sendToBackground()
    |
    v
entrypoints/background.ts
    |
    v
matchFieldToProfile()
    |
    v
GET_SUGGESTION response
    |
    v
content script
    |
    v
SuggestionCardManager.show(...)
    |
    v
rendered Shadow DOM
```

At every boundary verify:

```text
slot
value
confidence
source
matchedOn
```

The expected suggestion contract should be explicit.

For example:

```ts
interface AutofillSuggestion {
  slot: ProfileSlot
  value: string
  confidence: number
  source: "rule" | "ai"
  matchedOn?: string
}
```

Do not allow inconsistent property names such as:

```text
text
suggestion
suggestedValue
profileValue
value
```

across different layers.

Choose one canonical property:

```ts
value
```

and use it throughout the autofill suggestion pipeline.

---

# 4. Add Runtime Validation

Before displaying a suggestion, validate that the value is actually usable.

Example:

```ts
function isValidSuggestionValue(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}
```

The UI should never display an empty suggestion card.

If the value is missing:

```text
do not show the card
```

and log a development-only diagnostic.

Example:

```ts
if (import.meta.env.DEV) {
  console.warn("[AutoFeel] Suggestion missing value", suggestion)
}
```

Do not log personal profile values in production.

---

# 5. Inspect SuggestionCard Rendering

Review:

```text
src/components/SuggestionCard.tsx
```

Verify that the value element is actually created and populated.

The structure should conceptually be:

```html
<div class="autofeel-card">

  <div class="autofeel-header">
    <span class="autofeel-brand">AutoFeel</span>
    <span class="autofeel-source">Rule</span>
  </div>

  <div class="autofeel-value">
    shanit@example.com
  </div>

  <div class="autofeel-actions">
    ...
  </div>

</div>
```

Check specifically for CSS such as:

```css
color: transparent;
opacity: 0;
display: none;
visibility: hidden;
font-size: 0;
height: 0;
max-height: 0;
overflow: hidden;
position: absolute;
```

Also inspect inherited/custom-property issues inside Shadow DOM.

Do not depend on host-page CSS variables.

The Shadow DOM UI must define all essential visual properties itself.

---

# 6. Fix the Suggestion Card UX

The current card is too large and visually disconnected from the active input.

In the screenshot:

- the Email Address field is near the upper-middle section,
- the suggestion card appears much lower on the page,
- it overlaps the area around the form's submit button,
- it has a large empty body,
- the source badge is visually more prominent than the suggestion itself,
- Accept/Edit/Dismiss dominate the UI,
- the user cannot immediately tell what AutoFeel is suggesting.

Redesign it as a compact contextual autocomplete card.

## Target layout

```text
┌───────────────────────────────────────┐
│ AutoFeel                       Rule   │
│ shanit@example.com                    │
│                                       │
│ Tab to accept        Edit     Esc     │
└───────────────────────────────────────┘
```

Or, for an even more compact design:

```text
┌──────────────────────────────────────────────┐
│ shanit@example.com                           │
│ AutoFeel · Rule          Tab accept · Esc    │
└──────────────────────────────────────────────┘
```

The **suggested value must be the visual focus**.

The Rule/AI source is secondary metadata.

---

# 7. Suggestion Card Styling Requirements

Use a polished extension-native appearance.

Recommended dimensions:

```css
min-width: 280px;
max-width: 420px;
width: max-content;
```

Do not use a fixed tall height.

Use content-driven height.

Suggested visual structure:

```css
border-radius: 10px;
padding: 10px 12px;
box-shadow:
  0 8px 24px rgba(0, 0, 0, 0.16),
  0 2px 6px rgba(0, 0, 0, 0.08);
```

The value:

```css
font-size: 14px;
font-weight: 500;
line-height: 1.4;
overflow-wrap: anywhere;
```

Metadata:

```css
font-size: 11px;
opacity: 0.7;
```

Actions should be visually secondary.

Avoid three large button boxes unless the card is in explicit edit mode.

Prefer:

```text
Tab Accept
Edit
Esc Dismiss
```

with compact controls.

Do not use emoji as the primary visual indicator.

The current lightning-style Rule badge should be replaced with a subtle text badge.

---

# 8. Positioning Bug

The card should be anchored directly to the active field.

Use Floating UI correctly:

```ts
computePosition(referenceElement, floatingElement, {
  placement: "bottom-start",
  middleware: [
    offset(6),
    flip({
      fallbackPlacements: [
        "top-start",
        "bottom-end",
        "top-end"
      ]
    }),
    shift({
      padding: 8
    })
  ]
})
```

Use:

```ts
autoUpdate(referenceElement, floatingElement, update)
```

The card must reposition on:

- scroll,
- resize,
- layout changes,
- field movement.

Important:

The reference passed to Floating UI must be the **actual active form element**.

Do not anchor the card to:

```text
document.body
Shadow DOM host
previously focused element
form container
submit button
```

When focus changes:

```text
cleanup old autoUpdate
hide old card
bind to new active element
```

There must never be multiple stale positioning subscriptions.

---

# 9. Partial Existing Values

The screenshot shows the Email Address field already containing:

```text
shanit
```

The rule engine may still suggest the full stored email.

This is valid.

Define clear behavior.

If:

```text
currentValue = "shanit"
profileValue = "shanit@example.com"
```

show:

```text
shanit@example.com
```

and accepting should replace the field with the full value.

However, if:

```text
currentValue === profileValue
```

do not show a suggestion.

Also do not show suggestions when the field already contains a different substantial value unless the user explicitly invokes AutoFeel.

Suggested helper:

```ts
function shouldSuggest(
  currentValue: string,
  suggestedValue: string
): boolean
```

Rules:

```text
empty current value
    -> suggest

suggestedValue starts with currentValue
    -> suggest

currentValue equals suggestedValue
    -> do not suggest

unrelated non-empty current value
    -> do not automatically show
```

This prevents intrusive replacements.

---

# 10. Edit Mode

Edit mode should be visually distinct.

Normal:

```text
┌──────────────────────────────────┐
│ shanit@example.com               │
│ AutoFeel · Rule     Tab · Edit   │
└──────────────────────────────────┘
```

Edit:

```text
┌──────────────────────────────────┐
│ [ shanit@example.com           ] │
│ Enter save             Esc       │
└──────────────────────────────────┘
```

Do not show a disabled-looking Edit button during normal state.

Keyboard rules:

```text
Tab
-> accept suggestion when card is active

Escape
-> dismiss

Enter
-> accept edited value while editing
```

Do not hijack Tab when no valid visible suggestion exists.

---

# 11. Bug 2 — Resume Upload Shows Random Numbers

The Documents page currently shows an uploaded resume card similar to:

```text
Resume

Shanit's Resume '26.pdf · 1.2 MB · 25/07/2026

0.556152 0 0.016602 0.000000 0.520996 0.678711
d1 0.500000 0.000977 -0.013672 0.498535
0.461914 d1 H 2 35 30036 3 bz& f F@ 9P D! \ V ...
```

This is wrong.

These numbers and binary-like tokens are **not meaningful resume text**.

The UI is likely displaying:

- raw PDF stream content,
- font positioning operands,
- drawing commands,
- compressed/binary PDF data,
- parser internals,
- or a malformed extraction result.

Do not display raw PDF internals to users.

---

# 12. Separate File Reading from Text Extraction

The document pipeline should explicitly separate:

```text
File Upload
    |
    v
File Type Detection
    |
    +--------------------------+
    |            |             |
   PDF          DOCX          TXT
    |            |             |
    v            v             v
PDF parser    DOCX parser   decode text
    |            |             |
    +------------+-------------+
                 |
                 v
        Normalized Plain Text
                 |
                 v
          Validate Quality
                 |
        +--------+--------+
        |                 |
      Valid             Invalid
        |                 |
        v                 v
Store extracted text   Show extraction error
```

Never use:

```ts
await file.text()
```

for a PDF and assume the result is readable text.

PDF files are structured binary documents.

---

# 13. PDF Extraction

Use a proper browser-compatible PDF text extraction library.

Preferred option:

```text
pdfjs-dist
```

The extraction logic should:

1. load the PDF as an ArrayBuffer,
2. parse it using PDF.js,
3. iterate pages,
4. call `getTextContent()`,
5. collect textual items,
6. reconstruct readable text,
7. normalize whitespace,
8. store only normalized extracted text.

Conceptual implementation:

```ts
async function extractPdfText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()

  const pdf = await getDocument({
    data: buffer
  }).promise

  const pages: string[] = []

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber)
    const content = await page.getTextContent()

    const text = content.items
      .filter((item): item is TextItem => "str" in item)
      .map(item => item.str)
      .join(" ")

    pages.push(text)
  }

  return normalizeExtractedText(pages.join("\n\n"))
}
```

Adapt imports/workers correctly for WXT/Vite.

Do not copy this blindly if PDF.js worker configuration requires a WXT-specific setup.

---

# 14. DOCX Extraction

For DOCX, use a proper DOCX text extraction library suitable for browser execution.

A reasonable option is:

```text
mammoth
```

Extract raw text rather than rendering arbitrary document HTML.

Conceptually:

```ts
const arrayBuffer = await file.arrayBuffer()

const result = await mammoth.extractRawText({
  arrayBuffer
})

const text = normalizeExtractedText(result.value)
```

Do not store OOXML ZIP internals.

---

# 15. TXT Extraction

TXT can use:

```ts
await file.text()
```

Then normalize.

---

# 16. Create a Dedicated Document Parser

Create a dedicated module such as:

```text
src/documents/documentParser.ts
```

Suggested API:

```ts
export interface ParsedDocument {
  fileName: string
  mimeType: string
  extractedText: string
  characterCount: number
  extractionStatus: "success" | "failed" | "low-quality"
}

export async function parseDocument(
  file: File
): Promise<ParsedDocument>
```

Internally:

```text
parseDocument
|
+-- extractPdfText
|
+-- extractDocxText
|
+-- extractTxtText
|
+-- normalizeExtractedText
|
+-- validateExtractionQuality
```

Keep parsing out of React components.

---

# 17. Normalize Extracted Text

Create:

```ts
function normalizeExtractedText(text: string): string
```

It should:

- normalize line endings,
- collapse excessive spaces,
- collapse excessive blank lines,
- remove null bytes,
- remove obvious control characters,
- trim leading/trailing whitespace.

Do not aggressively remove punctuation because resumes contain:

```text
emails
URLs
dates
technologies
job titles
bullet points
```

---

# 18. Validate Extraction Quality

Before storing/displaying extracted text, detect obvious parsing failures.

Example heuristic:

```ts
function validateExtractionQuality(text: string): boolean
```

Check:

- minimum readable character count,
- ratio of letters to total characters,
- excessive numeric/operator sequences,
- excessive non-printable characters,
- suspiciously low word count.

Example concept:

```text
letters / non-whitespace characters < 0.25
    -> suspicious

word count < 10 for a large PDF
    -> suspicious
```

Do not treat these exact thresholds as immutable.

If extraction is poor:

```text
We couldn't reliably extract text from this document.
The PDF may be scanned or use unsupported encoding.
```

Do not display garbage.

Future enhancement:

```text
OCR for scanned PDFs
```

OCR is not required for this fix unless already available.

---

# 19. Documents UI Must Not Dump Raw Extracted Text

The current uploaded-document card displays raw extraction output directly.

Remove this behavior.

The Documents page should show metadata, not a raw text dump.

Target:

```text
┌─────────────────────────────────────────────────────────┐
│ Resume                                                  │
│ Shanit's Resume '26.pdf                                 │
│ PDF · 1.2 MB · Uploaded 25 Jul 2026                    │
│                                                         │
│ ✓ Text extracted · 4,382 characters                    │
│                                                         │
│ [Preview text]                              [Delete]    │
└─────────────────────────────────────────────────────────┘
```

If extraction failed:

```text
⚠ Text extraction failed
```

If low quality:

```text
⚠ Text extraction may be incomplete
```

Do not show the first arbitrary 200 characters automatically.

---

# 20. Add a Text Preview

If the user clicks:

```text
Preview text
```

show a modal or expandable panel containing normalized extracted text.

Example:

```text
Extracted Resume Text

Shanit Paul

Frontend Developer

Experience

Siemens Technology and Services...
```

The preview is useful for debugging and lets users verify what AutoFeel will use.

Provide:

```text
Close
Re-process
Delete
```

if appropriate.

---

# 21. Resume Data Should Support Autofill

The document feature should eventually complement the structured Profile and Knowledge Base.

Do not directly dump the entire resume into every AI prompt.

Store:

```text
document metadata
normalized extracted text
document type
```

Then use relevant portions when needed.

Examples:

```text
"Describe your current role"
    -> profile + relevant resume context

"List your technical skills"
    -> relevant resume context

"Why are you interested in this role?"
    -> resume + cover-letter context + current page/job context
```

This should be retrieval/context selection, not unconditional full-document injection.

For this bug-fix task, prioritize correct extraction and storage.

---

# 22. Existing Documents Need Migration/Reprocessing

Previously uploaded PDFs may already contain garbage extraction data in IndexedDB.

Changing the parser will not automatically fix existing records.

Add one of these approaches.

Preferred:

```text
Re-process
```

button for existing documents if the original Blob/File is stored.

If the original file is not stored:

```text
Delete and re-upload this document to extract its text correctly.
```

Do not silently continue using known-corrupted extraction data.

Consider adding:

```ts
parserVersion: number
```

to stored documents.

Example:

```ts
parserVersion: 2
```

Then documents parsed with older versions can be marked:

```text
Needs re-processing
```

---

# 23. Improve the Documents Page Styling

The current Documents page is functional but visually sparse.

Keep the existing tab structure:

```text
Profile
Knowledge Base
Documents
Settings
```

Improve hierarchy.

Recommended page structure:

```text
Documents

Use resumes, cover letters, and supporting documents to improve
AutoFeel's application-field suggestions.

+----------------------+  +----------------------+
| Resume / CV          |  | Cover Letter         |
| PDF, DOCX, TXT       |  | PDF, DOCX, TXT       |
|                      |  |                      |
| Upload               |  | Upload               |
+----------------------+  +----------------------+

Uploaded Documents

+------------------------------------------------+
| Resume                                         |
| Shanit's Resume '26.pdf                        |
| PDF · 1.2 MB · Text extracted successfully    |
|                                                |
| Preview                           Delete        |
+------------------------------------------------+
```

Avoid decorative emoji file icons as the primary visual language.

Use consistent simple icons if an icon library already exists.

Do not add a large dependency only for icons.

---

# 24. Fix Branding Consistency

Use one spelling everywhere:

```text
AutoFeel
```

The repository/package may remain lowercase:

```text
autofeel
```

But visible product branding should consistently be:

```text
AutoFeel
```

Check:

```text
manifest
popup
options
suggestion card
documents
settings
model status
toast messages
```

---

# 25. Suggested Card State Model

Refactor the suggestion card around explicit state.

```ts
type SuggestionCardState =
  | {
      status: "hidden"
    }
  | {
      status: "loading"
      anchor: HTMLElement
    }
  | {
      status: "ready"
      anchor: HTMLElement
      suggestion: AutofillSuggestion
    }
  | {
      status: "editing"
      anchor: HTMLElement
      suggestion: AutofillSuggestion
      editedValue: string
    }
```

Do not render a ready card without a valid suggestion value.

This prevents the current empty-card state.

---

# 26. Loading State

If suggestion resolution takes noticeable time, especially for AI classification, do not show a large blank card.

Either:

```text
show nothing until ready
```

or use a compact loading state:

```text
┌─────────────────────────────┐
│ AutoFeel is checking...     │
└─────────────────────────────┘
```

For deterministic rule suggestions, resolution should normally be fast enough that a loading card is unnecessary.

---

# 27. AI Classification UX

If the rule engine cannot confidently classify a field:

```text
Rule Engine
    |
    v
No valid result
    |
    v
AI classification
    |
    v
Profile slot
    |
    v
Profile value exists?
    |
 +--+--+
 |     |
Yes    No
 |     |
 v     v
Show   Do not show empty card
```

An AI classification result alone is not enough.

A suggestion should only be shown when:

```text
classification is valid
AND
confidence >= configured threshold
AND
mapped profile value exists
AND
mapped value is non-empty
```

---

# 28. Logging for Development

Add structured development logs behind a DEV check.

Example:

```text
[AutoFeel][FieldDetector]
[AutoFeel][RuleEngine]
[AutoFeel][AIClassifier]
[AutoFeel][Suggestion]
[AutoFeel][DocumentParser]
```

Useful diagnostic shape:

```ts
console.debug("[AutoFeel][Suggestion]", {
  fieldId,
  slot,
  source,
  confidence,
  hasValue: Boolean(value)
})
```

Do not log actual personal values unnecessarily.

For document parsing:

```ts
console.debug("[AutoFeel][DocumentParser]", {
  fileName,
  mimeType,
  fileSize,
  extractedCharacterCount,
  extractionStatus
})
```

---

# 29. Tests Required for Suggestion Bug

Add tests covering the regression.

## Rule pipeline

```text
known email field
+
profile.email populated
->
response contains non-empty `value`
```

## Missing profile value

```text
known email field
+
profile.email empty
->
no suggestion
```

## Existing partial value

```text
field value = "shanit"
suggested = "shanit@example.com"
->
suggestion shown
```

## Already complete

```text
field value = "shanit@example.com"
suggested = "shanit@example.com"
->
no suggestion
```

## Unrelated value

```text
field value = "someone@other.com"
suggested = "shanit@example.com"
->
do not automatically suggest replacement
```

## Suggestion card

Verify:

```text
value is visible
source is visible
accept action exists
empty suggestion cannot render
```

---

# 30. Tests Required for Document Parsing

Create fixtures where practical.

Test:

```text
TXT
-> readable text

DOCX
-> readable extracted text

PDF
-> readable extracted text

unsupported extension
-> controlled error

empty file
-> controlled error

bad/corrupted PDF
-> extraction failure

garbage extraction
-> low-quality status
```

Also test normalization:

```text
null bytes removed
excess spaces normalized
line endings normalized
normal punctuation retained
```

---

# 31. Security Regression Requirements

Do not weaken existing security behavior while fixing UI.

Continue skipping:

```text
input[type="password"]
input[type="hidden"]
credit-card-like fields
CVV
OTP/security-code fields where detected
```

The screenshot contains:

```text
Password
Verify New Password
```

AutoFeel must not show suggestions for either password field.

The Email Address field may receive an autofill suggestion.

Never use resume/document content to suggest passwords.

---

# 32. Accessibility

Suggestion UI must support:

- keyboard navigation,
- visible focus states,
- sufficient contrast,
- screen-reader-friendly labels,
- reduced-motion preferences.

Use semantic button elements.

Examples:

```text
aria-label="Accept AutoFeel suggestion"
aria-label="Edit AutoFeel suggestion"
aria-label="Dismiss AutoFeel suggestion"
```

Do not rely only on:

```text
Tab
Esc
```

as visible labels without accessible descriptions.

---

# 33. Performance

Do not increase the base content-script bundle significantly for document parsing.

Document parsing libraries should only be loaded in the Options/Documents context where uploads occur.

Do not bundle:

```text
pdfjs-dist
mammoth
```

into the content script.

Use dynamic imports if appropriate.

Example architecture:

```text
Options Page
    |
    v
Document Parser
    |
    +-- dynamic PDF parser
    |
    +-- dynamic DOCX parser
```

The content script should remain focused on:

```text
field detection
context extraction
suggestion UI
text insertion
selection/cursor events
```

---

# 34. Implementation Order

Implement in this order.

## Step 1

Reproduce the empty suggestion card.

Inspect the actual `GET_SUGGESTION` response.

Confirm whether `value` exists.

Do not change CSS before verifying the data.

## Step 2

Normalize the suggestion contract across:

```text
rule engine
background
messaging schema
autofill engine
content script
SuggestionCard
```

Use:

```ts
value: string
```

consistently.

## Step 3

Prevent empty cards.

Only render when a non-empty value exists.

## Step 4

Refactor SuggestionCard UI.

Make the suggested value dominant and the controls compact.

## Step 5

Fix Floating UI anchoring and cleanup.

Verify positioning while:

```text
scrolling
resizing
switching fields
opening dropdowns
changing page layout
```

## Step 6

Inspect the current document-upload implementation.

Identify exactly where PDF data is converted to text.

Remove raw `file.text()` or equivalent binary decoding for PDF/DOCX.

## Step 7

Create:

```text
src/documents/documentParser.ts
```

with proper format-specific extraction.

## Step 8

Add normalization and quality validation.

## Step 9

Update document storage schema if necessary.

Add:

```text
extractionStatus
characterCount
parserVersion
```

Use a safe IndexedDB migration if the DB schema changes.

## Step 10

Refactor Documents UI.

Do not render raw extracted text on cards.

Add preview.

## Step 11

Handle old corrupted documents.

Provide re-processing or clear re-upload guidance.

## Step 12

Add regression tests.

Run:

```bash
npm run compile
npm run test
npm run build
```

Use the actual package scripts if names differ.

Do not finish with TypeScript errors or failing existing tests.

---

# 35. Acceptance Criteria

The task is complete when all of the following are true.

## Autofill

- Focusing an Email Address field with a populated profile email displays a visible email suggestion.
- The suggestion value is clearly readable.
- The card appears adjacent to the focused field.
- The card does not overlap unrelated controls unless Floating UI has no better placement.
- Tab accepts the suggestion only while a valid suggestion is active.
- Escape dismisses it.
- Edit works.
- The card does not appear if the mapped profile value is empty.
- The card does not appear when the field already exactly matches the suggestion.
- Password fields never receive suggestions.
- Existing tests continue passing.

## Documents

- Uploading a text-based PDF resume produces readable extracted text.
- Uploading DOCX produces readable extracted text.
- Uploading TXT produces readable extracted text.
- Raw PDF operators/numeric streams are never shown as document content.
- Uploaded document cards show metadata and extraction status.
- Users can preview normalized extracted text.
- Failed/low-quality extraction is clearly reported.
- Existing corrupted uploads can be reprocessed or identified for re-upload.
- Document parsers are not bundled into the content script.

## Build quality

- TypeScript compiles cleanly.
- Tests pass.
- WXT build succeeds.
- No backend is introduced.
- No existing local-first/privacy behavior is removed.

---

# 36. Expected Final UX

## Autofill

Before:

```text
                  [Rule]



Accept Tab   Edit   Dismiss Esc
```

After:

```text
┌──────────────────────────────────────┐
│ shanit@example.com                   │
│ AutoFeel · Rule     Tab accept · Esc │
└──────────────────────────────────────┘
```

The card should appear immediately below or above the Email Address field.

It should not float near the submit button when the Email field is the active reference.

---

## Documents

Before:

```text
Shanit's Resume '26.pdf

0.556152 0 0.016602 0.000000 0.520996...
d1 H 2 35 30036 bz& f F@...
```

After:

```text
Shanit's Resume '26.pdf
PDF · 1.2 MB · Uploaded 25 Jul 2026

✓ Text extracted successfully · 4,382 characters

Preview text                                  Delete
```

Preview:

```text
Shanit Paul
Frontend Developer

Experience
Siemens Technology and Services...

Skills
React, TypeScript, Angular...
```

The user should never see raw PDF internals.

---

# 37. Important Constraint

Do not treat this task as a rewrite.

Preserve the existing completed architecture:

```text
fieldDetector
ruleEngine
autofillEngine
insertSuggestion
messaging
storage
AI worker
fieldClassifier
reply suggestions
cursor completion
settings
tests
```

Refactor only where necessary to:

1. fix the missing suggestion value,
2. improve the suggestion card UX and positioning,
3. correctly extract document text,
4. improve the Documents UI,
5. add regression coverage.

First inspect the existing implementation and determine the root cause of each bug before modifying code.
