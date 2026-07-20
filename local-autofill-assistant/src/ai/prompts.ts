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
// Reply generation prompt
// ---------------------------------------------------------------------------

export function buildReplyPrompt(
  selectedText: string,
  context: string,
): string {
  return `Write 3 short reply suggestions to the following message.
Tone: helpful, concise, natural.
Do not use hashtags or emojis.
Keep each reply under 2 sentences.

Context: ${context.slice(0, 200)}

Message:
"${selectedText.slice(0, 500)}"

Return ONLY a JSON array of 3 strings:
["reply1", "reply2", "reply3"]`;
}

// ---------------------------------------------------------------------------
// Cursor completion prompt
// ---------------------------------------------------------------------------

export function buildCompletionPrompt(
  precedingText: string,
  context: string,
): string {
  return `Complete the following text naturally. Write only the completion, not the original text. Keep it under 1 sentence.

Context: ${context.slice(0, 200)}

Text so far:
"${precedingText.slice(-300)}"

Completion:`;
}

// ---------------------------------------------------------------------------
// Sanitize model output — strip HTML tags
// ---------------------------------------------------------------------------

export function sanitizeModelOutput(text: string): string {
  return text.replace(/<[^>]+>/g, '').trim();
}
