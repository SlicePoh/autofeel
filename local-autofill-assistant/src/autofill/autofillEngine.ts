import type { FieldMeta } from '../messaging/types';
import type { SuggestionData } from '../components/SuggestionCard';
import { sendToBackground } from '../messaging/handlers';

// ---------------------------------------------------------------------------
// Autofill coordination — called from the content script
// ---------------------------------------------------------------------------

export async function requestSuggestion(
  fieldMeta: FieldMeta,
): Promise<SuggestionData | null> {
  try {
    const response = await sendToBackground({
      type: 'GET_SUGGESTION',
      fieldMeta,
    });

    if (response.type === 'SUGGESTION_RESULT' && response.suggestion) {
      return {
        suggestion: response.suggestion,
        source: response.source as 'rule' | 'ai' | 'knowledge',
        confidence: response.confidence,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export async function reportAccepted(
  fieldId: string,
  value: string,
): Promise<void> {
  try {
    await sendToBackground({
      type: 'ACCEPT_SUGGESTION',
      fieldId,
      value,
    });
  } catch {
    // Background may not be available — ignore
  }
}
