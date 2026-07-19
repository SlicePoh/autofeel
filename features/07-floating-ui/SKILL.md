# Floating Suggestion UI — Skill

## When This Applies

Follow these rules whenever you create or modify UI that appears on arbitrary web pages (content script UI), or anything in `src/components/SuggestionCard.tsx` and related content script rendering code.

## Shadow DOM Isolation

All extension UI injected into web pages **must** live inside a Shadow DOM. This is non-negotiable.

### Why

- Website CSS can break extension UI (conflicting class names, resets, `!important` rules)
- Extension CSS can break website layouts
- Shadow DOM provides full style encapsulation

### Implementation pattern

```
document.body
  └── <div id="autofeel-host">  ← regular DOM element
        └── #shadow-root (open)
              └── <style>...</style>  ← extension styles
              └── <div class="autofeel-card">  ← React renders here
```

### Rules for Shadow DOM

1. **Attach with `mode: "open"`** so the extension can still query its own elements.
2. **Inject styles into the shadow root**, not the document head. Use either:
   - A `<style>` element with compiled CSS inserted into shadow root
   - `adoptedStyleSheets` for modern browsers
3. **Use a single host element.** Don't create multiple shadow roots — reuse one host and show/hide content within it.
4. **Set `z-index: 2147483647`** on the host to ensure it appears above all page content.
5. **Set `position: fixed`** or `absolute` on the host element depending on Floating UI's strategy.

## Floating UI Usage

### Positioning

- Use `computePosition` from `@floating-ui/dom`
- Apply `flip()`, `shift()`, and `offset(4)` middleware
- Use `autoUpdate()` to keep position correct during scroll and resize
- **Always clean up** the auto-update listener when hiding the card

### Anchor element

The anchor is the currently focused form field. Pass the actual DOM element to Floating UI, not a coordinate.

## Value Insertion

### Input and textarea

```typescript
element.value = suggestion;
element.dispatchEvent(new Event("input", { bubbles: true }));
element.dispatchEvent(new Event("change", { bubbles: true }));
```

Dispatching events is critical — React, Angular, and Vue all listen for these to update their internal state.

### Contenteditable

```typescript
document.execCommand("insertText", false, suggestion);
```

This preserves undo history. If `execCommand` is not available, fall back to:
```typescript
element.textContent = suggestion;
```

### Never

- Never call `form.submit()`
- Never dispatch `submit` events
- Never press Enter programmatically
- Never modify fields the user didn't approve

## UX Rules

1. **Never block interaction.** The user must be able to keep typing even when the card is visible.
2. **Dismiss on outside click.** If the user clicks anywhere other than the card, dismiss it.
3. **Dismiss on field blur.** If the field loses focus (and focus didn't move to the card itself), dismiss.
4. **Don't stack cards.** Only one suggestion card should be visible at a time.
5. **Animate subtly.** A slight fade-in (150ms) is fine. No bounce, slide, or scale animations.
6. **Respect reduced motion.** Check `prefers-reduced-motion` and skip animation if set.
