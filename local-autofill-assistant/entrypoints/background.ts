import { onBackgroundMessage } from '../src/messaging/handlers';
import type { BackgroundToContentMessage } from '../src/messaging/types';
import { matchFieldToProfile } from '../src/autofill/ruleEngine';
import { classifyAndMatch } from '../src/autofill/fieldClassifier';
import { getDefaultProfile, logAcceptedSuggestion } from '../src/storage/indexedDb';
import { getSettings } from '../src/storage/settingsStore';
import { generateReplies, generateCompletion } from '../src/ai/modelManager';
import { sanitizeModelOutput } from '../src/ai/prompts';

export default defineBackground(() => {
  console.log('AutoFeel background loaded', { id: browser.runtime.id });

  onBackgroundMessage(async (message, _sender): Promise<BackgroundToContentMessage> => {
    switch (message.type) {
      case 'DETECT_FIELD': {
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

        // Step 1: Try rule engine first (use configurable threshold)
        const ruleMatch = matchFieldToProfile(message.fieldMeta, profile);
        if (ruleMatch && ruleMatch.confidence >= settings.ruleConfidenceThreshold) {
          return {
            type: 'SUGGESTION_RESULT',
            suggestion: ruleMatch.value,
            source: 'rule',
            confidence: ruleMatch.confidence,
          };
        }

        // Step 2: Fall back to AI classification
        try {
          const aiMatch = await classifyAndMatch(message.fieldMeta, profile);
          if (aiMatch && aiMatch.confidence >= settings.aiConfidenceThreshold) {
            return {
              type: 'SUGGESTION_RESULT',
              suggestion: aiMatch.value,
              source: 'ai',
              confidence: aiMatch.confidence,
            };
          }
        } catch (err) {
          console.warn('AutoFeel: AI classification error in background', err);
        }

        // No match from either engine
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
        const settings = await getSettings();
        if (!settings.enabled || !settings.enableReplySuggestions) {
          return { type: 'REPLY_RESULT', replies: [] };
        }

        try {
          const replies = await generateReplies(
            message.selectedText,
            message.context,
          );
          const sanitized = replies.map(sanitizeModelOutput).filter((r) => r.length > 0);
          return { type: 'REPLY_RESULT', replies: sanitized.slice(0, 3) };
        } catch (err) {
          console.warn('AutoFeel: reply generation failed', err);
          return { type: 'REPLY_RESULT', replies: [] };
        }
      }

      case 'GET_CURSOR_COMPLETION': {
        const settings = await getSettings();
        if (!settings.enabled || !settings.enableCursorCompletion) {
          return { type: 'COMPLETION_RESULT', completion: '' };
        }

        try {
          const completion = await generateCompletion(
            message.precedingText,
            message.context,
          );
          return { type: 'COMPLETION_RESULT', completion: sanitizeModelOutput(completion) };
        } catch (err) {
          console.warn('AutoFeel: cursor completion failed', err);
          return { type: 'COMPLETION_RESULT', completion: '' };
        }
      }
    }
  });
});
