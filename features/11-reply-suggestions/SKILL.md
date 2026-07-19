# Reply Suggestions — Skill

## When This Applies

Follow these rules when implementing text selection detection, reply generation, or any feature in `src/context/selectionContext.ts`, `src/components/ReplySuggestions.tsx`, or reply-related prompt building.

## Selection Detection Rules

1. **Only trigger on intentional selections.** Require at least 10 characters of selected text. Single-word or accidental selections should be ignored.
2. **Debounce selection detection.** Wait 300ms after `mouseup` before checking the selection. This avoids firing during click-and-drag scrolling.
3. **Don't trigger inside the extension's own UI.** Check that the selection isn't inside the Shadow DOM host.
4. **Respect the selection lifecycle:**
   - Show "Suggest Reply" button on valid selection
   - Hide the button if the selection changes or is cleared
   - Hide everything if the user clicks elsewhere
5. **Limit context capture.** Max 500 chars of selected text, 200 chars of surrounding context on each side. Truncate with `...` at word boundaries.

## Reply Generation Rules

1. **Keep replies SHORT.** Each reply should be 1-2 sentences max. Users can expand after accepting.
2. **Generate exactly 3 replies** with varied tones:
   - One agreeable/supportive
   - One that adds a perspective or question
   - One that's brief/acknowledgment
3. **No hashtags, no emojis, no markdown** in generated replies. Plain text only.
4. **Sanitize output.** Strip HTML tags, trim whitespace, collapse newlines.
5. **Handle generation failures gracefully.** If the model returns garbage, show "Could not generate suggestions. Try selecting different text." Don't show empty cards.
6. **Parse JSON defensively.** The model may return malformed JSON. Try:
   1. Parse as JSON array
   2. If that fails, split by newlines and numbered list patterns (`1.`, `2.`, `3.`)
   3. If that fails, treat the entire output as a single reply

## Prompt Construction Rules

1. **Never include user profile data in prompts.** The prompt contains only the selected text and page context.
2. **Cap prompt length.** Total prompt (template + selected text + context) must not exceed 1024 tokens. Truncate context first, then selected text.
3. **Include page domain** in context so the model can adjust tone (LinkedIn → professional, Reddit → casual, etc.)
4. **Keep the system prompt minimal.** Don't over-specify — the model works better with brief instructions.

## UX for Reply Suggestions

1. **Floating action button** appears near the end of the selection (bottom-right).
2. **Don't overlap the selection.** Position below or beside it.
3. **Reply cards stack vertically** below the action button.
4. **Each card has two actions:**
   - Click the card text → copy to clipboard
   - "Insert" button → insert into nearest reply field
5. **Show "Copied!" feedback** for 1.5 seconds after copying.
6. **Dismiss all on Escape** or clicking outside.

## Site-Specific Considerations

Different sites structure reply areas differently:

- **X (Twitter):** Reply box is a `contenteditable` div with complex nesting
- **LinkedIn:** Comment boxes are contenteditable with specific data attributes
- **Gmail:** Compose/reply uses contenteditable iframes in some cases
- **Reddit:** Mix of textarea and contenteditable depending on old/new Reddit

For V1, focus on:
1. Finding the nearest `textarea` or `contenteditable` to the selection
2. Inserting via the standard `insertValue` function
3. Don't attempt site-specific handling yet — that's V2
