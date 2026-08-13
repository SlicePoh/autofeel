import { onBackgroundMessage } from '../src/messaging/handlers';
import type { BackgroundToContentMessage } from '../src/messaging/types';
import { matchFieldToProfile } from '../src/autofill/ruleEngine';
import { classifyAndMatch } from '../src/autofill/fieldClassifier';
import { getDefaultProfile, logAcceptedSuggestion, searchKnowledge, saveKnowledgeEntry, incrementKnowledgeUsage, findSimilarQA, getKnowledgeEntry } from '../src/storage/indexedDb';
import { getSettings } from '../src/storage/settingsStore';
import { generateReplies, generateCompletion } from '../src/ai/modelManager';
import { sanitizeModelOutput } from '../src/ai/prompts';
import type { KnowledgeEntry } from '../src/storage/profileStore';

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
            slot: ruleMatch.slot,
            source: 'rule',
            confidence: ruleMatch.confidence,
          };
        }

        // Step 2: Check knowledge base for similar questions
        // Use the label as the primary search signal — it's the closest to a "question"
        // that the user would have answered before. Supplement with other metadata.
        const labelText = message.fieldMeta.label || message.fieldMeta.ariaLabel || '';
        const fieldContext = [
          labelText,
          message.fieldMeta.name,
          message.fieldMeta.placeholder,
          message.fieldMeta.nearestHeading,
        ].filter(Boolean).join(' ');

        if (fieldContext.trim().length > 2) {
          const knowledgeMatches = await searchKnowledge(fieldContext);

          // If we have a clear label, also search specifically by label for better precision
          if (labelText.length > 3 && knowledgeMatches.length === 0) {
            const labelMatches = await searchKnowledge(labelText);
            if (labelMatches.length > 0) {
              const best = labelMatches[0]!;
              await incrementKnowledgeUsage(best.id);
              return {
                type: 'SUGGESTION_RESULT',
                suggestion: best.answer,
                source: 'knowledge',
                confidence: 0.75,
              };
            }
          }

          if (knowledgeMatches.length > 0) {
            const best = knowledgeMatches[0]!;
            await incrementKnowledgeUsage(best.id);
            return {
              type: 'SUGGESTION_RESULT',
              suggestion: best.answer,
              source: 'knowledge',
              confidence: 0.75,
            };
          }
        }

        // Step 3: Fall back to AI classification
        try {
          const aiMatch = await classifyAndMatch(message.fieldMeta, profile);
          if (aiMatch && aiMatch.confidence >= settings.aiConfidenceThreshold) {
            return {
              type: 'SUGGESTION_RESULT',
              suggestion: aiMatch.value,
              slot: aiMatch.slot,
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

      case 'SAVE_KNOWLEDGE': {
        const keywords = extractKeywords(message.question);

        // Update an existing entry in place when an id is provided
        if (message.id) {
          const existing = await getKnowledgeEntry(message.id);
          if (existing) {
            await saveKnowledgeEntry({
              ...existing,
              question: message.question,
              answer: message.answer,
              keywords,
              domain: message.domain,
              category: message.category,
              updatedAt: Date.now(),
            });
            return { type: 'SUGGESTION_RESULT', suggestion: null, source: 'rule', confidence: 0 };
          }
          // Fall through to create if the id no longer exists
        }

        const entry: KnowledgeEntry = {
          id: crypto.randomUUID(),
          question: message.question,
          answer: message.answer,
          keywords,
          domain: message.domain,
          category: message.category,
          usageCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        await saveKnowledgeEntry(entry);
        return { type: 'SUGGESTION_RESULT', suggestion: null, source: 'rule', confidence: 0 };
      }

      case 'FIND_SIMILAR_QA': {
        const matches = await findSimilarQA(message.question, message.answer);
        return {
          type: 'SIMILAR_QA_RESULT',
          similar: matches.map((m) => ({
            id: m.entry.id,
            question: m.entry.question,
            answer: m.entry.answer,
            score: m.score,
          })),
        };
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


// Helper: extract keywords from question text


const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'shall', 'can', 'to', 'of', 'in', 'for',
  'on', 'with', 'at', 'by', 'from', 'as', 'into', 'about', 'between',
  'through', 'during', 'before', 'after', 'above', 'below', 'up', 'down',
  'and', 'but', 'or', 'nor', 'not', 'so', 'yet', 'both', 'either',
  'neither', 'each', 'every', 'all', 'any', 'few', 'more', 'most',
  'other', 'some', 'such', 'no', 'only', 'own', 'same', 'than', 'too',
  'very', 'just', 'because', 'if', 'when', 'where', 'how', 'what',
  'which', 'who', 'whom', 'this', 'that', 'these', 'those', 'it', 'its',
  'your', 'you', 'we', 'our', 'their', 'my', 'me', 'him', 'her', 'us',
  'them', 'please', 'enter', 'provide', 'describe', 'explain', 'write',
  'tell', 'give', 'words', 'characters', 'minimum', 'maximum',
]);

function extractKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
    .filter((w, i, arr) => arr.indexOf(w) === i) // deduplicate
    .slice(0, 20);
}
