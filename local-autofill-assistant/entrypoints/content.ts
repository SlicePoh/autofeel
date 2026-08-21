import { detectActiveField } from '../src/autofill/fieldDetector';
import { requestSuggestion, reportAccepted } from '../src/autofill/autofillEngine';
import { insertValue } from '../src/autofill/insertSuggestion';
import { SuggestionCardManager } from '../src/components/SuggestionCard';
import { QASavePromptManager } from '../src/components/QASavePrompt';
import { ReplySuggestionsManager } from '../src/components/ReplySuggestions';
import { captureSelectionContext } from '../src/context/selectionContext';
import { captureCursorContext, isLongFormField } from '../src/context/cursorContext';
import { sendToBackground } from '../src/messaging/handlers';
import { GhostTextManager } from '../src/ai/generation';
import { getSettings, onSettingsChanged } from '../src/storage/settingsStore';

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    console.log('AutoFeel content script loaded on:', location.href);

    const card = new SuggestionCardManager();
    const qaPrompt = new QASavePromptManager();
    const replyPanel = new ReplySuggestionsManager();
    const ghostText = new GhostTextManager();

    let autofillDebounce: ReturnType<typeof setTimeout> | null = null;
    let currentFieldElement: Element | null = null;

    // Whether AutoFeel is active on this page. Reflects the master `enabled`
    // switch and the per-site block list so that turning the app off for a
    // website disables ALL features here, not just background suggestions.
    let active = true;
    const currentDomain = location.hostname;

    function computeActive(settings: { enabled: boolean; blockedDomains: string[] }): boolean {
      if (!settings.enabled) return false;
      return !settings.blockedDomains.some((d) => d && currentDomain.endsWith(d));
    }

    void getSettings().then((s) => {
      active = computeActive(s);
      if (!active) {
        card.hide();
        hideReplyButton();
        ghostText.dismiss();
      }
    });

    onSettingsChanged((next) => {
      active = computeActive(next);
      if (!active) {
        card.hide();
        hideReplyButton();
        ghostText.dismiss();
        currentFieldElement = null;
      }
    });

    // Returns true if a click/focus target is an editable field we handle.
    function isFieldTarget(el: EventTarget | null): el is Element {
      if (!(el instanceof Element)) return false;
      const tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (el instanceof HTMLElement && el.isContentEditable) return true;
      return el.getAttribute('role') === 'textbox';
    }

    
    // FEATURE: Autofill suggestions on focus / click

    async function runAutofill(): Promise<void> {
      if (!active) return;

      const fieldMeta = detectActiveField();
      if (!fieldMeta) {
        card.hide();
        currentFieldElement = null;
        return;
      }

      currentFieldElement = document.activeElement;
      const data = await requestSuggestion(fieldMeta);

      // Runtime validation: never show empty cards
      if (!data?.suggestion || data.suggestion.trim().length === 0) {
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
    }

    function scheduleAutofill(): void {
      if (!active) return;
      if (autofillDebounce) clearTimeout(autofillDebounce);
      autofillDebounce = setTimeout(() => {
        autofillDebounce = null;
        void runAutofill();
      }, 150);
    }

    document.addEventListener('focusin', scheduleAutofill);

    // Re-trigger on click for fields that are already focused (focusin won't
    // fire again). This makes suggestions reappear reliably when a user clicks
    // back into a field after dismissing, or when the initial focus was missed.
    document.addEventListener('click', (e) => {
      if (!active) return;
      if (!isFieldTarget(e.target)) return;
      if (card.isVisible()) return;
      scheduleAutofill();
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
      if (!active) return;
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
        background: linear-gradient(180deg, #8b6914, #6b4e00);
        color: #fff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        font-weight: 600;
        padding: 5px 12px;
        border-radius: 5px;
        border: 1px solid #5a4200;
        border-top-color: #a88514;
        cursor: pointer;
        box-shadow: 0 2px 6px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.15);
        user-select: none;
        pointer-events: auto;
        text-shadow: 0 1px 0 rgba(0,0,0,0.2);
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
      if (!active) return;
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
    // Track fields already prompted (avoid duplicate prompts in same session)
    const promptedFields = new WeakSet<Element>();

    document.addEventListener('focusin', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement)) return;
      // Store initial value when user focuses a field
      fieldInitialValues.set(target, target.value);
    });

    document.addEventListener('focusout', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement)) return;
      if (promptedFields.has(target)) return;

      const currentValue = target.value.trim();
      const initialValue = (fieldInitialValues.get(target) ?? '').trim();

      // Only capture if user typed new content (minimum 3 chars for short answers, changed from initial)
      if (currentValue.length < 3) return;
      if (currentValue === initialValue) return;

      // Get the question context from the field
      const question = getFieldQuestion(target);
      if (!question || question.length < 3) return;

      // Skip password/sensitive fields
      if (isSensitiveField(target)) return;

      // Mark as prompted so we don't ask again for this element
      promptedFields.add(target);

      // Ask background for similar existing Q&A entries
      triggerQASavePrompt(target, question, currentValue);
    });

    // Also capture on form submission
    document.addEventListener('submit', (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;

      // Gather all filled fields from the form
      const fields = form.querySelectorAll('input, textarea, select');
      for (const field of fields) {
        if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) continue;
        if (promptedFields.has(field)) continue;
        if (isSensitiveField(field)) continue;

        const value = field.value.trim();
        if (value.length < 3) continue;

        const question = getFieldQuestion(field);
        if (!question || question.length < 3) continue;

        const initialValue = (fieldInitialValues.get(field) ?? '').trim();
        if (value === initialValue) continue;

        promptedFields.add(field);
        // Queue prompts (show one at a time after a brief delay)
        queueFieldForSave(field, question, value);
      }
    }, true);

    // Queue for batch processing form fields
    const saveQueue: Array<{ field: Element; question: string; answer: string }> = [];
    let processingQueue = false;

    function queueFieldForSave(field: Element, question: string, answer: string): void {
      saveQueue.push({ field, question, answer });
      if (!processingQueue) {
        processingQueue = true;
        processNextInQueue();
      }
    }

    function processNextInQueue(): void {
      if (saveQueue.length === 0) {
        processingQueue = false;
        return;
      }
      const item = saveQueue.shift()!;
      triggerQASavePrompt(item.field, item.question, item.answer);
    }

    async function triggerQASavePrompt(field: Element, question: string, answer: string): Promise<void> {
      try {
        // Find similar existing Q&A entries
        const response = await sendToBackground({
          type: 'FIND_SIMILAR_QA',
          question,
          answer,
          domain: location.hostname,
        });

        if (response.type !== 'SIMILAR_QA_RESULT') return;

        const similar = response.similar;

        // If an exact match exists (score > 0.8) with same answer, skip silently
        if (similar.length > 0 && similar[0]!.score > 0.8) {
          const existingAnswer = similar[0]!.answer.trim().toLowerCase();
          if (existingAnswer === answer.trim().toLowerCase()) {
            processNextInQueue();
            return;
          }
        }

        // Don't show prompt if suggestion card or reply panel is visible
        if (card.isVisible() || replyPanel.isVisible()) {
          // Auto-save short answers without prompting
          if (answer.length < 20 && similar.length === 0) {
            await saveQA(question, answer);
          }
          processNextInQueue();
          return;
        }

        // Show the QA save prompt to the user
        qaPrompt.show(field, { question, answer, similar, domain: location.hostname }, {
          onSave: () => {
            saveQA(question, answer);
            processNextInQueue();
          },
          onUpdate: (existingId: string) => {
            updateQA(existingId, question, answer);
            processNextInQueue();
          },
          onSkip: () => {
            processNextInQueue();
          },
        });
      } catch {
        processNextInQueue();
      }
    }

    async function saveQA(question: string, answer: string): Promise<void> {
      try {
        await sendToBackground({
          type: 'SAVE_KNOWLEDGE',
          question,
          answer,
          domain: location.hostname,
          category: guessCategory(question),
        });
      } catch { /* ignore */ }
    }

    async function updateQA(existingId: string, question: string, answer: string): Promise<void> {
      try {
        await sendToBackground({
          type: 'SAVE_KNOWLEDGE',
          id: existingId,
          question,
          answer,
          domain: location.hostname,
          category: guessCategory(question),
        });
      } catch { /* ignore */ }
    }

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
      if (placeholder?.trim() && placeholder.length > 5) return placeholder.trim();

      // Try name attribute (humanize)
      const name = el.getAttribute('name');
      if (name && name.length > 2) {
        const humanized = name.replace(/[_\-[\]]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
        if (humanized.length > 2) return humanized;
      }

      // Try preceding label/heading
      const prev = el.previousElementSibling;
      if (prev && (prev.tagName === 'LABEL' || prev.tagName === 'P' || prev.tagName === 'SPAN')) {
        const text = prev.textContent?.trim();
        if (text && text.length > 3) return text;
      }

      // Try parent with label-like content
      const parent = el.closest('.form-group, .field-wrapper, .question, [class*="field"], [class*="question"]');
      if (parent) {
        const labelEl = parent.querySelector('label, .label, legend, h3, h4, p');
        if (labelEl?.textContent?.trim()) return labelEl.textContent.trim();
      }

      return '';
    }

    function isSensitiveField(el: HTMLElement): boolean {
      const type = (el.getAttribute('type') ?? '').toLowerCase();
      const name = (el.getAttribute('name') ?? '').toLowerCase();
      const autocomplete = (el.getAttribute('autocomplete') ?? '').toLowerCase();

      // Never capture passwords, credit cards, or hidden fields
      if (type === 'password' || type === 'hidden') return true;
      if (/password|passwd|secret|token|ssn|social.?security/i.test(name)) return true;
      if (/cc-|credit.?card|card.?number|cvv|cvc|expir/i.test(name)) return true;
      if (/cc-|new-password|current-password/i.test(autocomplete)) return true;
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
      if (/name|first|last/i.test(q)) return 'personal_info';
      if (/email|phone|tel|address|city|zip/i.test(q)) return 'contact';
      if (/company|employer|organization/i.test(q)) return 'professional';
      return 'general';
    }
  },
});
