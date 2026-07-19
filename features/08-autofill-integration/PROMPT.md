# Feature 08 — Autofill Flow Integration

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-07 are complete individually. Now wire them into a complete autofill flow.

## Task

Connect field detection → rule engine → floating UI → value insertion into one end-to-end flow.

### 1. Update `entrypoints/content/index.ts`

Implement the full content script lifecycle:

```
User focuses a field
  → fieldDetector.detectActiveField()
  → security filter (skip password/cc/hidden)
  → sendToBackground({ type: "GET_SUGGESTION", fieldMeta })
  → receive SUGGESTION_RESULT
  → if suggestion exists:
      → show SuggestionCard anchored to the field
  → if user accepts:
      → insertValue(field, suggestion)
      → sendToBackground({ type: "ACCEPT_SUGGESTION", fieldId, value })
      → hide card
  → if user dismisses:
      → hide card
```

### 2. Update `entrypoints/background.ts`

Handle the full message flow:

```
Receive GET_SUGGESTION
  → load default profile
  → check settings.enabled && settings.enableAutofill
  → check domain not in blockedDomains
  → run ruleEngine.matchFieldToProfile(fieldMeta, profile)
  → return SUGGESTION_RESULT

Receive ACCEPT_SUGGESTION
  → log to IndexedDB via profileStore.logAcceptedSuggestion()
```

### 3. Create `src/autofill/autofillEngine.ts`

A coordination module that ties the pieces together:

```typescript
export async function handleFieldFocus(fieldMeta: FieldMeta): Promise<SuggestionResult | null>
export async function handleAccept(fieldId: string, value: string): Promise<void>
export async function handleDismiss(fieldId: string): Promise<void>
```

### 4. Domain blocking

Check the current tab URL against `settings.blockedDomains` before processing. Default blocked domains:
- Banking sites (user-configured)
- Medical sites (user-configured)
- No hardcoded list — let the user manage it

### 5. End-to-end test scenario

Verify this flow manually:

1. Open a page with a registration form
2. Focus the email field
3. See "shanit@example.com" (or whatever is in profile) in the suggestion card
4. Press Tab to accept
5. Email field is filled, card disappears
6. Focus the name field
7. See first name suggestion
8. Press Escape to dismiss
9. Card disappears, field unchanged

## Acceptance Criteria

- [ ] Full autofill flow works: focus → detect → match → suggest → accept/dismiss
- [ ] Accepted suggestions are logged to IndexedDB
- [ ] Domain blocking works
- [ ] Settings toggle (enabled/disabled) is respected
- [ ] Multiple fields on the same form work sequentially
- [ ] No errors when moving between pages (SPA navigation)
- [ ] Content script cleans up listeners on unload
