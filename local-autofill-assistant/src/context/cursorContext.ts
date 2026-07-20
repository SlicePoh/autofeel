import { detectActiveField } from '../autofill/fieldDetector';
import type { FieldMeta } from '../messaging/types';

// ---------------------------------------------------------------------------
// Cursor context — captures text before cursor + field metadata
// ---------------------------------------------------------------------------

export interface CursorContext {
  precedingText: string;
  fieldMeta: FieldMeta;
  pageTitle: string;
  domain: string;
}

const MAX_PRECEDING_TEXT = 300;
const MIN_PRECEDING_TEXT = 20;

export function captureCursorContext(element: Element): CursorContext | null {
  const precedingText = getPrecedingText(element);
  if (!precedingText || precedingText.length < MIN_PRECEDING_TEXT) return null;

  const fieldMeta = detectActiveField();
  if (!fieldMeta) return null;

  return {
    precedingText: precedingText.slice(-MAX_PRECEDING_TEXT),
    fieldMeta,
    pageTitle: document.title,
    domain: location.hostname,
  };
}

function getPrecedingText(element: Element): string | null {
  // Textarea / input
  if (element instanceof HTMLTextAreaElement) {
    const pos = element.selectionStart;
    if (pos == null) return null;
    return element.value.slice(0, pos);
  }

  if (element instanceof HTMLInputElement) {
    // Don't trigger on single-line inputs (per skill: only textarea/contenteditable)
    return null;
  }

  // ContentEditable
  if (element instanceof HTMLElement && element.isContentEditable) {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;

    const range = selection.getRangeAt(0);
    // Create a range from the start of the element to the cursor
    const preRange = document.createRange();
    preRange.setStart(element, 0);
    preRange.setEnd(range.startContainer, range.startOffset);

    const fragment = preRange.cloneContents();
    const div = document.createElement('div');
    div.appendChild(fragment);
    return div.textContent ?? null;
  }

  return null;
}

/**
 * Check if an element is a long-form text field (textarea or contenteditable).
 * Single-line inputs are excluded.
 */
export function isLongFormField(element: Element): boolean {
  if (element instanceof HTMLTextAreaElement) return true;
  if (element instanceof HTMLElement && element.isContentEditable) return true;
  return false;
}
