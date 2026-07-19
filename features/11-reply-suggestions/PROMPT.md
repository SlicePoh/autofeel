# Feature 11 — Selection & Reply Suggestions

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-10 are complete.

Also read `features/11-reply-suggestions/SKILL.md` for reply generation patterns.

## Task

Build the selected-text reply suggestion feature. When the user selects text on a page, offer to generate short reply suggestions using the local LLM.

### 1. Create `src/context/selectionContext.ts`

Implement `captureSelectionContext()`:

- Get the current text selection via `window.getSelection()`
- Extract the selected text (max 500 characters)
- Extract surrounding context:
  - The parent element's text content (truncated to 200 chars before and after selection)
  - The page title
  - The domain name
- Return a `SelectionContext` object:

```typescript
interface SelectionContext {
  selectedText: string;
  surroundingText: string;
  pageTitle: string;
  domain: string;
  anchorElement: Element | null;
}
```

### 2. Update content script for selection detection

In `entrypoints/content/index.ts`:

- Listen for `mouseup` events
- After mouseup, check if there's a non-empty text selection
- If selection length > 10 characters:
  - Show a small floating action button near the selection: "Suggest Reply"
  - On click → capture context → send `GET_REPLY_SUGGESTIONS` to background
  - Show a loading state in the suggestion card
  - On result → show `ReplySuggestions` component with the generated replies

### 3. Create `src/components/ReplySuggestions.tsx`

A component (rendered inside the existing Shadow DOM host) that shows:

- 1-3 reply suggestions as clickable cards
- Each card shows the full reply text
- Click to copy to clipboard
- "Insert" button if a reply field is detected nearby
- Dismiss button to close all suggestions
- Loading skeleton while waiting for generation

### 4. Add reply generation prompt

In `src/ai/prompts.ts`:

```typescript
export function buildReplyPrompt(selectedText: string, context: string): string {
  return `Write 3 short reply suggestions.
Tone: helpful, concise, natural.
Do not use hashtags or emojis.
Keep each reply under 2 sentences.

Source text:
"${selectedText}"

Context:
${context}

Return as JSON array:
["reply1", "reply2", "reply3"]`;
}
```

### 5. Implement generation in the worker

Handle `GENERATE_REPLIES` in the inference worker:
- Load the WebLLM generator model (lazy)
- Send the reply prompt
- Parse the JSON array response
- Return up to 3 replies
- Handle malformed JSON gracefully (try to extract text even if JSON parsing fails)

### 6. Wire into background

Update `entrypoints/background.ts`:
- Handle `GET_REPLY_SUGGESTIONS` message
- Check `settings.enableReplySuggestions` is true
- Forward to AI worker
- Return `REPLY_RESULT` with the replies array

### 7. Reply insertion

If the user clicks "Insert" on a reply:
- Look for the nearest reply field (textarea, contenteditable, or input near the selection)
- If found, insert the reply text using the same `insertValue` function from feature 07
- If no reply field found, copy to clipboard and show "Copied!" toast

## Acceptance Criteria

- [ ] Text selection triggers a "Suggest Reply" floating button
- [ ] Clicking the button generates 1-3 replies via local LLM
- [ ] Replies display in a card UI near the selection
- [ ] Click to copy works
- [ ] Insert into nearby reply field works
- [ ] Loading state shows while generating
- [ ] Short selections (<10 chars) don't trigger the button
- [ ] Works on common sites: X, LinkedIn, Gmail, Reddit
- [ ] Generated replies are concise and natural
