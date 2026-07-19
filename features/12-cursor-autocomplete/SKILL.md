# Cursor Autocomplete — Skill

## When This Applies

Follow these rules when implementing inline completion (ghost text) in `src/context/cursorContext.ts`, ghost text rendering, or cursor-related code in the content script.

## This Is the Hardest Feature

Cursor autocomplete is significantly more complex than form autofill or reply suggestions. The challenges:

1. **Timing.** Fire too early = wasteful. Fire too late = feels unresponsive.
2. **Positioning.** Ghost text must pixel-align with the field's actual text rendering.
3. **Cancellation.** Every keystroke potentially invalidates an in-flight request.
4. **Contenteditable complexity.** Rich text editors (Gmail, Notion, Slack) have deeply nested DOMs.

## Debouncing & Timing

- **800ms debounce** on `input` events before triggering completion
- **Cancel-on-type**: any keystroke during the debounce window resets the timer
- **Cancel-in-flight**: if a request is pending and the user types, cancel it
- **Minimum 20 characters** of preceding text before attempting completion
- **Cooldown**: after dismissal, wait 2 seconds before offering another completion

## Ghost Text Rendering

### Textarea approach

Textareas don't support mixed-style content. Use an overlay technique:

1. Create a transparent `<div>` overlay positioned exactly over the textarea
2. Copy all computed styles: `font-family`, `font-size`, `line-height`, `padding`, `border`, `letter-spacing`
3. Fill the overlay with the existing text (invisible) + ghost text (visible, gray)
4. Sync scroll position: `overlay.scrollTop = textarea.scrollTop`
5. Make the overlay `pointer-events: none` so clicks pass through to the textarea

### Contenteditable approach

1. Get the current cursor position via `window.getSelection()`
2. Insert a `<span data-autofeel-ghost="true" style="opacity:0.4;color:gray;">` at the cursor
3. On accept: remove the span, insert the text as real content
4. On dismiss: remove the span entirely
5. **Never leave ghost spans in the DOM** after dismiss — always clean up

### Cleanup rules

- Remove ghost text on: blur, keydown (non-Tab), scroll, mousedown
- Use a `MutationObserver` or `beforeinput` to detect when the field content changes externally (e.g., React re-render)
- Always clean up before inserting new ghost text

## Prompt Rules

1. **Keep prompts tiny.** The completion prompt should be < 200 tokens total.
2. **Include minimal context.** Last 300 chars of preceding text + field label/heading.
3. **Request short output.** "Keep it under 1 sentence."
4. **Cap output to 50 tokens.** Hard limit in the worker.
5. **Don't repeat the input.** Instruct the model to output only the new text.

## Performance Budget

- Ghost text must appear within **2 seconds** of the typing pause (800ms debounce + inference time)
- If inference takes longer than 3 seconds, don't show the result — the user has likely moved on
- Never block the UI thread — all inference in the worker
- Don't trigger completion if the AI worker is currently handling another request

## UX Rules

1. **Ghost text is always dismissable.** Any key other than Tab removes it.
2. **Never insert without explicit Tab press.** Ghost text is a suggestion, not an action.
3. **Don't show ghost text in single-line inputs.** Only in textarea and contenteditable regions where the user is writing longer text.
4. **Show a subtle cursor-like indicator** at the junction between real and ghost text so the user can see where their text ends and the suggestion begins.
5. **Respect `prefers-reduced-motion`.** If set, show ghost text instantly (no fade-in).

## Known Limitations for V1

- Rich text editors (Google Docs, Notion) may not work due to custom rendering
- Virtual DOMs (React, Vue) may re-render and remove ghost text — handle gracefully
- Mobile browsers won't support this well — disable on mobile user agents
- Performance on WASM (no WebGPU) may make completions too slow to be useful — consider disabling if device is WASM-only
