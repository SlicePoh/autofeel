import { detectActiveField } from '../src/autofill/fieldDetector';
import { requestSuggestion, reportAccepted } from '../src/autofill/autofillEngine';
import { insertValue } from '../src/autofill/insertSuggestion';
import { SuggestionCardManager } from '../src/components/SuggestionCard';
import { ReplySuggestionsManager } from '../src/components/ReplySuggestions';
import { captureSelectionContext } from '../src/context/selectionContext';
import { captureCursorContext, isLongFormField } from '../src/context/cursorContext';
import { sendToBackground } from '../src/messaging/handlers';
import { GhostTextManager } from '../src/ai/generation';

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    console.log('AutoFeel content script loaded on:', location.href);

    const card = new SuggestionCardManager();
    const replyPanel = new ReplySuggestionsManager();
    const ghostText = new GhostTextManager();

    let autofillDebounce: ReturnType<typeof setTimeout> | null = null;
    let currentFieldElement: Element | null = null;

    // ===================================================================
    // FEATURE: Autofill suggestions on focus
    // ===================================================================

    document.addEventListener('focusin', () => {
      if (autofillDebounce) clearTimeout(autofillDebounce);

      autofillDebounce = setTimeout(async () => {
        const fieldMeta = detectActiveField();
        if (!fieldMeta) {
          card.hide();
          currentFieldElement = null;
          return;
        }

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
          onDismiss: () => {},
        });
      }, 150);
    });

    document.addEventListener('focusout', () => {
      if (autofillDebounce) {
        clearTimeout(autofillDebounce);
        autofillDebounce = null;
      }

      setTimeout(() => {
        const newFocus = document.activeElement;
        if (!newFocus || newFocus === document.body || newFocus !== currentFieldElement) {
          if (card.isVisible() && newFocus !== currentFieldElement) {
            card.hide();
            currentFieldElement = null;
          }
        }
      }, 100);
    });

    // ===================================================================
    // FEATURE: Reply suggestions on text selection
    // ===================================================================

    let selectionDebounce: ReturnType<typeof setTimeout> | null = null;
    let replyActionBtn: HTMLDivElement | null = null;

    document.addEventListener('mouseup', () => {
      if (selectionDebounce) clearTimeout(selectionDebounce);

      selectionDebounce = setTimeout(() => {
        const ctx = captureSelectionContext();
        if (!ctx) {
          hideReplyButton();
          return;
        }

        // Don't trigger inside our own Shadow DOM
        const sel = window.getSelection();
        if (sel?.anchorNode) {
          const root = sel.anchorNode.getRootNode();
          if (root instanceof ShadowRoot) return;
        }

        showReplyButton(ctx.anchorElement);
      }, 300);
    });

    // Hide reply button when selection changes to empty
    document.addEventListener('selectionchange', () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.toString().trim().length < 10) {
        hideReplyButton();
      }
    });

    function showReplyButton(anchor: Element | null): void {
      hideReplyButton();

      replyActionBtn = document.createElement('div');
      replyActionBtn.id = 'autofeel-reply-btn';
      replyActionBtn.style.cssText = `
        position: fixed;
        z-index: 2147483646;
        background: #3b82f6;
        color: #fff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        font-weight: 500;
        padding: 5px 10px;
        border-radius: 6px;
        cursor: pointer;
        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        user-select: none;
        pointer-events: auto;
      `;
      replyActionBtn.textContent = '✦ Suggest Reply';

      // Position near the selection end
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        replyActionBtn.style.top = `${rect.bottom + 6}px`;
        replyActionBtn.style.left = `${rect.right - 100}px`;
      }

      replyActionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        handleReplyRequest(anchor);
      });

      document.body.appendChild(replyActionBtn);
    }

    function hideReplyButton(): void {
      replyActionBtn?.remove();
      replyActionBtn = null;
    }

    async function handleReplyRequest(anchor: Element | null): Promise<void> {
      hideReplyButton();

      const ctx = captureSelectionContext();
      if (!ctx) return;

      // Use a virtual anchor for positioning (a span at the selection)
      const posAnchor = createSelectionAnchor();
      if (!posAnchor) return;

      const callbacks = {
        onInsert: (reply: string) => {
          // Find nearest reply field
          const replyField = findNearestReplyField(anchor);
          if (replyField) {
            insertValue(replyField, reply);
          } else {
            navigator.clipboard.writeText(reply);
          }
          removeSelectionAnchor(posAnchor);
        },
        onDismiss: () => {
          removeSelectionAnchor(posAnchor);
        },
      };

      replyPanel.showLoading(posAnchor, callbacks);

      try {
        const response = await sendToBackground({
          type: 'GET_REPLY_SUGGESTIONS',
          selectedText: ctx.selectedText,
          context: `${ctx.domain} - ${ctx.pageTitle}. ${ctx.surroundingText}`,
        });

        if (response.type === 'REPLY_RESULT' && response.replies.length > 0) {
          replyPanel.showReplies(posAnchor, response.replies, callbacks);
        } else {
          replyPanel.showError(posAnchor, callbacks);
        }
      } catch {
        replyPanel.showError(posAnchor, callbacks);
      }
    }

    function createSelectionAnchor(): HTMLSpanElement | null {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return null;

      const range = sel.getRangeAt(0);
      const anchor = document.createElement('span');
      anchor.id = 'autofeel-selection-anchor';
      anchor.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;';
      range.collapse(false); // collapse to end
      range.insertNode(anchor);
      return anchor;
    }

    function removeSelectionAnchor(anchor: HTMLSpanElement): void {
      anchor.remove();
    }

    function findNearestReplyField(anchor: Element | null): Element | null {
      if (!anchor) return null;

      // Walk up from the anchor looking for a nearby textarea or contenteditable
      let node: Element | null = anchor;
      for (let i = 0; i < 10 && node; i++) {
        // Check siblings and children for reply fields
        const textarea = node.querySelector('textarea');
        if (textarea) return textarea;

        const editable = node.querySelector('[contenteditable="true"]');
        if (editable) return editable;

        node = node.parentElement;
      }

      // Also look for the next textarea in the document after selection
      const all = document.querySelectorAll('textarea, [contenteditable="true"]');
      const anchorRect = anchor.getBoundingClientRect();
      for (const el of all) {
        const elRect = el.getBoundingClientRect();
        // Field that's below or near the selection
        if (elRect.top > anchorRect.bottom - 50 && elRect.top < anchorRect.bottom + 400) {
          return el;
        }
      }

      return null;
    }

    // ===================================================================
    // FEATURE: Cursor autocomplete (ghost text)
    // ===================================================================

    let cursorDebounce: ReturnType<typeof setTimeout> | null = null;
    let cursorCooldown = false;
    let pendingCompletionField: Element | null = null;

    document.addEventListener('input', (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (!isLongFormField(target)) return;

      // Dismiss any existing ghost text on new input
      ghostText.dismiss();

      // Cancel pending request
      if (cursorDebounce) {
        clearTimeout(cursorDebounce);
        cursorDebounce = null;
      }

      // Don't trigger during cooldown
      if (cursorCooldown) return;

      // Don't trigger if card or reply panel is showing
      if (card.isVisible() || replyPanel.isVisible()) return;

      pendingCompletionField = target;

      cursorDebounce = setTimeout(async () => {
        cursorDebounce = null;
        if (pendingCompletionField !== target) return;
        if (document.activeElement !== target) return;

        const ctx = captureCursorContext(target);
        if (!ctx) return;

        try {
          const response = await sendToBackground({
            type: 'GET_CURSOR_COMPLETION',
            precedingText: ctx.precedingText,
            context: `${ctx.domain} - ${ctx.pageTitle}`,
          });

          // Verify the field is still active and no other UI is showing
          if (document.activeElement !== target) return;
          if (card.isVisible() || replyPanel.isVisible()) return;

          if (response.type === 'COMPLETION_RESULT' && response.completion) {
            ghostText.show(target, response.completion, {
              onAccept: (completion) => {
                insertCompletionText(target, completion);
              },
              onDismiss: () => {
                // Start cooldown to avoid rapid re-triggering
                cursorCooldown = true;
                setTimeout(() => { cursorCooldown = false; }, 2000);
              },
            });
          }
        } catch {
          // Completion request failed — silently ignore
        }
      }, 800);
    });

    function insertCompletionText(element: Element, text: string): void {
      if (element instanceof HTMLTextAreaElement) {
        const pos = element.selectionStart ?? element.value.length;
        const before = element.value.slice(0, pos);
        const after = element.value.slice(pos);
        element.value = before + text + after;
        element.selectionStart = element.selectionEnd = pos + text.length;
        element.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }

      if (element instanceof HTMLElement && element.isContentEditable) {
        element.focus();
        document.execCommand('insertText', false, text);
      }
    }
  },
});
