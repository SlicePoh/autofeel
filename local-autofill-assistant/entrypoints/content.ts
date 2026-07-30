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

    
    // FEATURE: Autofill suggestions on focus
    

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

        // Runtime validation: never show empty cards
        if (!data || !data.suggestion || data.suggestion.trim().length === 0) {
          if (import.meta.env.DEV && data) {
            console.warn('[AutoFeel][Suggestion] Empty suggestion value, not showing card', {
              slot: data.slot,
              source: data.source,
              confidence: data.confidence,
              hasValue: Boolean(data.suggestion),
            });
          }
          return;
        }

        // Make sure the same field is still focused
        if (document.activeElement !== currentFieldElement) return;
        if (!currentFieldElement) return;

        // Check if we should suggest (don't replace existing matching values)
        const currentValue = getCurrentFieldValue(currentFieldElement);
        if (!shouldSuggest(currentValue, data.suggestion)) {
          if (import.meta.env.DEV) {
            console.debug('[AutoFeel][Suggestion] Skipping — field already has matching value');
          }
          return;
        }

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

    
    // FEATURE: Reply suggestions on text selection
    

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

    
    // FEATURE: Cursor autocomplete (ghost text)
    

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

    
    // HELPERS: Suggestion filtering
    

    function getCurrentFieldValue(element: Element): string {
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        return element.value;
      }
      if (element instanceof HTMLElement && element.isContentEditable) {
        return element.textContent ?? '';
      }
      return '';
    }

    function shouldSuggest(currentValue: string, suggestedValue: string): boolean {
      const current = currentValue.trim();
      const suggested = suggestedValue.trim();

      // Empty field — always suggest
      if (!current) return true;

      // Exact match — don't suggest
      if (current === suggested) return false;

      // Suggested value starts with current (partial match / user is typing) — suggest
      if (suggested.toLowerCase().startsWith(current.toLowerCase())) return true;

      // Current starts with suggested — already has more than suggestion
      if (current.toLowerCase().startsWith(suggested.toLowerCase())) return false;

      // Unrelated non-empty value — don't automatically suggest replacement
      if (current.length > 3) return false;

      return true;
    }

    
    // FEATURE: Q&A Knowledge Learning — capture user-typed answers
    

    // Track which fields had content before focus (to detect new entries)
    const fieldInitialValues = new WeakMap<Element, string>();

    document.addEventListener('focusin', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement)) return;
      // Store initial value when user focuses a field
      fieldInitialValues.set(target, target.value);
    });

    document.addEventListener('focusout', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement)) return;

      const currentValue = target.value.trim();
      const initialValue = (fieldInitialValues.get(target) ?? '').trim();

      // Only capture if user typed substantial new text (>50 chars)
      if (currentValue.length < 50) return;
      if (currentValue === initialValue) return;

      // Get the question context from the field
      const question = getFieldQuestion(target);
      if (!question || question.length < 5) return;

      // Skip basic fields that the rule engine already handles
      if (isBasicField(target)) return;

      // Save to knowledge base
      sendToBackground({
        type: 'SAVE_KNOWLEDGE',
        question,
        answer: currentValue,
        domain: location.hostname,
        category: guessCategory(question),
      }).catch(() => { /* ignore errors */ });
    });

    function getFieldQuestion(el: HTMLElement): string {
      // Try label element
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        if (el.id) {
          const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
          if (label?.textContent?.trim()) return label.textContent.trim();
        }
      }

      // Try aria-label
      const ariaLabel = el.getAttribute('aria-label');
      if (ariaLabel?.trim()) return ariaLabel.trim();

      // Try placeholder
      const placeholder = el.getAttribute('placeholder');
      if (placeholder?.trim() && placeholder.length > 10) return placeholder.trim();

      // Try preceding label/heading
      const prev = el.previousElementSibling;
      if (prev && (prev.tagName === 'LABEL' || prev.tagName === 'P' || prev.tagName === 'SPAN')) {
        const text = prev.textContent?.trim();
        if (text && text.length > 5) return text;
      }

      // Try parent with label-like content
      const parent = el.closest('.form-group, .field-wrapper, .question, [class*="field"], [class*="question"]');
      if (parent) {
        const labelEl = parent.querySelector('label, .label, legend, h3, h4, p');
        if (labelEl?.textContent?.trim()) return labelEl.textContent.trim();
      }

      return '';
    }

    function isBasicField(el: HTMLElement): boolean {
      const name = (el.getAttribute('name') ?? '').toLowerCase();
      const type = (el.getAttribute('type') ?? '').toLowerCase();
      const autocomplete = (el.getAttribute('autocomplete') ?? '').toLowerCase();

      const basicPatterns = /^(email|phone|tel|name|first|last|address|city|state|zip|postal|country)$/i;
      if (basicPatterns.test(name) || basicPatterns.test(type) || basicPatterns.test(autocomplete)) {
        return true;
      }
      // Short inputs are likely basic fields
      if (el instanceof HTMLInputElement && type !== 'text') return true;
      return false;
    }

    function guessCategory(question: string): string {
      const q = question.toLowerCase();
      if (/project|work|built|developed|created/i.test(q)) return 'project';
      if (/experience|role|responsib/i.test(q)) return 'experience';
      if (/why|motivation|interest|reason|passion/i.test(q)) return 'motivation';
      if (/strength|weakness|challenge/i.test(q)) return 'personal';
      if (/goal|plan|future|aspir/i.test(q)) return 'goals';
      if (/education|degree|university|school/i.test(q)) return 'education';
      if (/skill|expertise|proficien/i.test(q)) return 'skills';
      if (/cover|letter|introduction/i.test(q)) return 'cover_letter';
      return 'general';
    }
  },
});
