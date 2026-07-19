import { detectActiveField } from '../src/autofill/fieldDetector';
import { requestSuggestion, reportAccepted } from '../src/autofill/autofillEngine';
import { insertValue } from '../src/autofill/insertSuggestion';
import { SuggestionCardManager } from '../src/components/SuggestionCard';

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    console.log('AutoFeel content script loaded on:', location.href);

    const card = new SuggestionCardManager();
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let currentFieldElement: Element | null = null;

    // -----------------------------------------------------------------------
    // Focus handler — detect field, request suggestion, show card
    // -----------------------------------------------------------------------
    document.addEventListener('focusin', () => {
      if (debounceTimer) clearTimeout(debounceTimer);

      debounceTimer = setTimeout(async () => {
        const fieldMeta = detectActiveField();
        if (!fieldMeta) {
          card.hide();
          currentFieldElement = null;
          return;
        }

        // Keep a reference to the actual focused element for insertion
        currentFieldElement = document.activeElement;

        const data = await requestSuggestion(fieldMeta);
        if (!data) return;

        // Make sure the same field is still focused
        if (document.activeElement !== currentFieldElement) return;
        if (!currentFieldElement) return;

        card.show(currentFieldElement, data, {
          onAccept: (value: string) => {
            if (currentFieldElement) {
              insertValue(currentFieldElement, value);
              reportAccepted(fieldMeta.fieldId, value);
            }
          },
          onDismiss: () => {
            // Nothing extra needed — card hides itself
          },
        });
      }, 150);
    });

    // -----------------------------------------------------------------------
    // Blur handler — dismiss card when field loses focus
    // -----------------------------------------------------------------------
    document.addEventListener('focusout', (e) => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }

      // Delay to check if focus moved to the card itself (shadow DOM)
      setTimeout(() => {
        const newFocus = document.activeElement;
        // If focus went to body or another field, dismiss
        if (!newFocus || newFocus === document.body || newFocus !== currentFieldElement) {
          // Don't dismiss if the card is being interacted with (click on button)
          // The card's handleOutsideClick will handle that
          if (card.isVisible() && newFocus !== currentFieldElement) {
            card.hide();
            currentFieldElement = null;
          }
        }
      }, 100);
    });
  },
});
