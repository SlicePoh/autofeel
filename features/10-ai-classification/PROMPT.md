# Feature 10 — AI Field Classification

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-09 are complete. The AI worker infrastructure is built.

## Task

Add AI-powered field classification for cases where the rule engine has low confidence or no match.

### 1. Update `src/ai/prompts.ts`

Add the field classification prompt:

```typescript
export function buildClassificationPrompt(fieldMeta: FieldMeta): string {
  return `Classify this form field into one of these slots:
first_name, last_name, full_name, email, phone, address_1, address_2, city, state, postal_code, country, company, job_title, website, linkedin, bio, other

Field label: "${fieldMeta.label}"
Placeholder: "${fieldMeta.placeholder}"
Name attribute: "${fieldMeta.name}"
Autocomplete: "${fieldMeta.autocomplete}"
Input type: "${fieldMeta.inputType}"

Return JSON:
{"slot":"...","confidence":0.0}`;
}
```

### 2. Implement classification in the worker

In `src/ai/inference.worker.ts`, handle `CLASSIFY_FIELD`:

**Option A: Zero-shot classification (Transformers.js)**
- Use a zero-shot classification pipeline with candidate labels matching profile slots
- Map the top result to a `ProfileSlot`

**Option B: Text generation (if zero-shot is insufficient)**
- Use the classification prompt from `prompts.ts`
- Parse the JSON response to extract slot and confidence

Start with Option A. Fall back to Option B if accuracy is poor.

### 3. Update the autofill flow

Modify `entrypoints/background.ts` to add the AI fallback:

```
Receive GET_SUGGESTION
  → rule engine match
  → if match.confidence >= 0.6:
      → return rule-based suggestion
  → else:
      → classify via AI worker
      → if AI confidence >= 0.5:
          → look up profile value for the classified slot
          → return suggestion with source: "ai"
      → else:
          → return null (no suggestion)
```

### 4. Show AI indicator

When the suggestion comes from AI (source: "ai"), the SuggestionCard should show a small "AI" badge or icon to differentiate from rule-based suggestions.

### 5. Confidence thresholds

- Rule match >= 0.6 → use rule, skip AI
- Rule match < 0.6 → invoke AI
- AI classification >= 0.5 → suggest with AI badge
- AI classification < 0.5 → no suggestion

These thresholds should be configurable in settings for power users.

## Acceptance Criteria

- [ ] Ambiguous fields (no clear name/autocomplete/label) trigger AI classification
- [ ] Classification prompt produces valid JSON with slot and confidence
- [ ] AI result maps to profile value correctly
- [ ] AI badge shows on AI-sourced suggestions
- [ ] Clear fields still use fast rule engine (no regression)
- [ ] AI is not invoked when rules have high confidence
- [ ] Model loads lazily on first AI classification request
