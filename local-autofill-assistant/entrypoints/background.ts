import { onBackgroundMessage } from '../src/messaging/handlers';
import type { BackgroundToContentMessage } from '../src/messaging/types';
import { matchFieldToProfile } from '../src/autofill/ruleEngine';
import { getDefaultProfile } from '../src/storage/indexedDb';
import { logAcceptedSuggestion } from '../src/storage/indexedDb';
import { getSettings } from '../src/storage/settingsStore';

export default defineBackground(() => {
  console.log('AutoFeel background loaded', { id: browser.runtime.id });

  onBackgroundMessage(async (message, _sender): Promise<BackgroundToContentMessage> => {
    switch (message.type) {
      case 'DETECT_FIELD': {
        // For now, just log — suggestion flow uses GET_SUGGESTION
        console.log('AutoFeel: field detected', message.fieldMeta.fieldId);
        return { type: 'SUGGESTION_RESULT', suggestion: null, source: 'rule', confidence: 0 };
      }

      case 'GET_SUGGESTION': {
        const settings = await getSettings();
        if (!settings.enabled || !settings.enableAutofill) {
          return { type: 'SUGGESTION_RESULT', suggestion: null, source: 'rule', confidence: 0 };
        }

        // Check domain block list
        const url = _sender.tab?.url ?? _sender.url ?? '';
        try {
          const domain = new URL(url).hostname;
          if (settings.blockedDomains.some((d) => domain.endsWith(d))) {
            return { type: 'SUGGESTION_RESULT', suggestion: null, source: 'rule', confidence: 0 };
          }
        } catch {
          // Invalid URL — proceed anyway
        }

        const profile = await getDefaultProfile();
        if (!profile) {
          return { type: 'SUGGESTION_RESULT', suggestion: null, source: 'rule', confidence: 0 };
        }

        const match = matchFieldToProfile(message.fieldMeta, profile);
        if (match && match.confidence >= 0.6) {
          return {
            type: 'SUGGESTION_RESULT',
            suggestion: match.value,
            source: 'rule',
            confidence: match.confidence,
          };
        }

        // No confident match — AI will handle this in a future feature
        return { type: 'SUGGESTION_RESULT', suggestion: null, source: 'rule', confidence: 0 };
      }

      case 'ACCEPT_SUGGESTION': {
        await logAcceptedSuggestion({
          fieldMeta: {
            fieldId: message.fieldId,
            tagName: '',
            inputType: '',
            name: '',
            label: '',
          },
          acceptedValue: message.value,
          source: 'rule',
          timestamp: Date.now(),
        });
        return { type: 'SUGGESTION_RESULT', suggestion: null, source: 'rule', confidence: 0 };
      }

      case 'GET_REPLY_SUGGESTIONS': {
        // Placeholder — AI feature not yet implemented
        return { type: 'REPLY_RESULT', replies: [] };
      }

      case 'GET_CURSOR_COMPLETION': {
        // Placeholder — AI feature not yet implemented
        return { type: 'COMPLETION_RESULT', completion: '' };
      }
    }
  });
});
