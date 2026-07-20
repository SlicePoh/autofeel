import type { FieldMeta } from '../messaging/types';

// ---------------------------------------------------------------------------
// Field classification prompt (used as fallback if zero-shot is insufficient)
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Reply generation prompt (Feature 11 placeholder)
// ---------------------------------------------------------------------------

export function buildReplyPrompt(
  selectedText: string,
  tone: string,
): string {
  return `Write a ${tone} reply to the following message. Keep it to 2-3 sentences maximum.

Message:
"${selectedText}"

Reply:`;
}

// ---------------------------------------------------------------------------
// Cursor completion prompt (Feature 12 placeholder)
// ---------------------------------------------------------------------------

export function buildCompletionPrompt(
  precedingText: string,
): string {
  return `Complete the following text naturally. Write only the completion, not the original text. Keep it to 1-2 sentences.

Text so far:
"${precedingText}"

Completion:`;
}

// ---------------------------------------------------------------------------
// Sanitize model output — strip HTML tags
// ---------------------------------------------------------------------------

export function sanitizeModelOutput(text: string): string {
  return text.replace(/<[^>]+>/g, '').trim();
}
