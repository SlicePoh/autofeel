import { detectActiveField } from '../src/autofill/fieldDetector';
import { sendToBackground } from '../src/messaging/handlers';

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    console.log('AutoFeel content script loaded on:', location.href);

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    document.addEventListener('focusin', () => {
      // Debounce rapid focus changes (150ms)
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const fieldMeta = detectActiveField();
        if (!fieldMeta) return;

        sendToBackground({ type: 'DETECT_FIELD', fieldMeta }).catch(() => {
          // Background may not be ready yet — ignore
        });
      }, 150);
    });

    document.addEventListener('focusout', () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
    });
  },
});
