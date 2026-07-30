import { computePosition, flip, shift, offset, autoUpdate } from '@floating-ui/dom';
import type { ProfileSlot } from '../messaging/types';


// Styles (injected into Shadow DOM) — compact, value-focused card


const CARD_STYLES = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  .af-card {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    font-size: 13px;
    line-height: 1.4;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.06);
    min-width: 220px;
    max-width: 420px;
    width: max-content;
    padding: 10px 14px;
    z-index: 2147483647;
    animation: af-fadein 120ms ease-out;
    color: #1a202c;
  }
  @media (prefers-reduced-motion: reduce) {
    .af-card { animation: none; }
  }
  @media (prefers-color-scheme: dark) {
    .af-card {
      background: #1e293b;
      border-color: #334155;
      color: #e2e8f0;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35), 0 2px 6px rgba(0, 0, 0, 0.15);
    }
    .af-value { color: #f1f5f9; }
    .af-meta { color: #94a3b8; }
    .af-source { color: #94a3b8; background: #334155; }
    .af-action { color: #94a3b8; }
    .af-action:hover { color: #e2e8f0; background: #334155; }
    .af-action-accept { color: #60a5fa; }
    .af-action-accept:hover { color: #93c5fd; background: #1e3a5f; }
    .af-sep { color: #475569; }
    .af-edit-input {
      background: #0f172a;
      border-color: #3b82f6;
      color: #f1f5f9;
    }
    .af-edit-hint { color: #94a3b8; }
  }
  @keyframes af-fadein {
    from { opacity: 0; transform: translateY(-3px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* Value is the primary visual focus */
  .af-value {
    font-size: 14px;
    font-weight: 500;
    line-height: 1.4;
    color: #1e293b;
    overflow-wrap: anywhere;
    padding: 2px 0;
  }

  /* Footer: metadata + actions on one line */
  .af-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 6px;
    gap: 8px;
  }
  .af-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: #64748b;
    white-space: nowrap;
  }
  .af-brand {
    font-weight: 600;
    color: #3b82f6;
  }
  .af-source {
    font-size: 10px;
    color: #64748b;
    padding: 1px 5px;
    border-radius: 3px;
    background: #f1f5f9;
  }
  .af-actions {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .af-action {
    font-size: 11px;
    font-family: inherit;
    color: #64748b;
    background: none;
    border: none;
    cursor: pointer;
    padding: 2px 6px;
    border-radius: 3px;
    transition: color 100ms, background 100ms;
  }
  .af-action:hover {
    color: #1e293b;
    background: #f1f5f9;
  }
  .af-action:focus-visible {
    outline: 2px solid #3b82f6;
    outline-offset: 1px;
  }
  .af-action-accept {
    font-weight: 600;
    color: #3b82f6;
  }
  .af-action-accept:hover {
    color: #2563eb;
    background: #eff6ff;
  }
  .af-kbd {
    font-size: 10px;
    opacity: 0.6;
    margin-left: 2px;
  }
  .af-sep {
    color: #cbd5e1;
    font-size: 10px;
    user-select: none;
  }

  /* Edit mode */
  .af-edit-input {
    width: 100%;
    font-size: 14px;
    font-weight: 500;
    padding: 5px 8px;
    border: 1.5px solid #3b82f6;
    border-radius: 6px;
    outline: none;
    font-family: inherit;
    color: #1e293b;
    background: #fff;
  }
  .af-edit-input:focus {
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15);
  }
  .af-edit-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 6px;
  }
  .af-edit-hint {
    font-size: 11px;
    color: #64748b;
  }
`;


// Suggestion Card Manager — owns the Shadow DOM + Floating UI lifecycle


export interface SuggestionData {
  suggestion: string;
  source: 'rule' | 'ai' | 'knowledge';
  confidence: number;
  slot?: ProfileSlot;
}

export interface SuggestionCardCallbacks {
  onAccept: (value: string) => void;
  onDismiss: () => void;
}

export class SuggestionCardManager {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private card: HTMLDivElement | null = null;
  private cleanupAutoUpdate: (() => void) | null = null;
  private callbacks: SuggestionCardCallbacks | null = null;
  private currentValue = '';
  private editing = false;

  private ensureHost(): ShadowRoot {
    if (this.shadow) return this.shadow;

    this.host = document.createElement('div');
    this.host.id = 'autofeel-host';
    this.host.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;top:0;left:0;width:0;height:0;';
    document.body.appendChild(this.host);

    this.shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = CARD_STYLES;
    this.shadow.appendChild(style);

    return this.shadow;
  }

  show(
    anchor: Element,
    data: SuggestionData,
    callbacks: SuggestionCardCallbacks,
  ): void {
    // Never show an empty card
    if (!data.suggestion || data.suggestion.trim().length === 0) {
      if (import.meta.env.DEV) {
        console.warn('[AutoFeel][SuggestionCard] Refusing to show card with empty value');
      }
      return;
    }

    this.hide(); // dismiss any existing card first
    this.callbacks = callbacks;
    this.currentValue = data.suggestion;
    this.editing = false;

    const shadow = this.ensureHost();

    // Build card DOM
    this.card = document.createElement('div');
    this.card.className = 'af-card';
    this.card.style.cssText = 'position:fixed;pointer-events:auto;';
    this.card.setAttribute('role', 'tooltip');
    this.card.setAttribute('aria-label', `AutoFeel suggestion: ${data.suggestion}`);

    const sourceLabel = data.source === 'ai' ? 'AI' : data.source === 'knowledge' ? 'Learned' : 'Rule';
    const truncated =
      data.suggestion.length > 80
        ? data.suggestion.slice(0, 77) + '\u2026'
        : data.suggestion;

    this.card.innerHTML = `
      <div class="af-value" data-af="value">${escapeHtml(truncated)}</div>
      <div class="af-footer">
        <div class="af-meta">
          <span class="af-brand">AutoFeel</span>
          <span class="af-source">${escapeHtml(sourceLabel)}</span>
        </div>
        <div class="af-actions">
          <button class="af-action af-action-accept" data-af="accept" aria-label="Accept AutoFeel suggestion">Tab<span class="af-kbd">accept</span></button>
          <span class="af-sep">\u00b7</span>
          <button class="af-action" data-af="edit" aria-label="Edit AutoFeel suggestion">Edit</button>
          <span class="af-sep">\u00b7</span>
          <button class="af-action" data-af="dismiss" aria-label="Dismiss AutoFeel suggestion">Esc</button>
        </div>
      </div>
    `;

    shadow.appendChild(this.card);

    // Event listeners on buttons
    this.card.querySelector('[data-af="accept"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.accept();
    });
    this.card.querySelector('[data-af="edit"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.startEdit();
    });
    this.card.querySelector('[data-af="dismiss"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.dismiss();
    });

    // Position with Floating UI — anchored to the actual field element
    this.positionCard(anchor);

    // Global keyboard listener
    document.addEventListener('keydown', this.handleKeyDown, true);

    // Dismiss on outside click
    document.addEventListener('mousedown', this.handleOutsideClick, true);
  }

  hide(): void {
    if (this.cleanupAutoUpdate) {
      this.cleanupAutoUpdate();
      this.cleanupAutoUpdate = null;
    }
    if (this.card && this.shadow) {
      this.shadow.removeChild(this.card);
      this.card = null;
    }
    this.callbacks = null;
    this.editing = false;
    document.removeEventListener('keydown', this.handleKeyDown, true);
    document.removeEventListener('mousedown', this.handleOutsideClick, true);
  }

  isVisible(): boolean {
    return this.card !== null;
  }

  private accept(): void {
    const cbs = this.callbacks;
    const value = this.currentValue;
    this.hide();
    cbs?.onAccept(value);
  }

  private dismiss(): void {
    const cbs = this.callbacks;
    this.hide();
    cbs?.onDismiss();
  }

  private startEdit(): void {
    if (!this.card || this.editing) return;
    this.editing = true;

    const valueEl = this.card.querySelector('[data-af="value"]');
    const footerEl = this.card.querySelector('.af-footer');
    if (!valueEl) return;

    // Replace value with input
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'af-edit-input';
    input.value = this.currentValue;
    input.setAttribute('aria-label', 'Edit suggestion value');
    input.addEventListener('input', () => {
      this.currentValue = input.value;
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        this.accept();
      }
    });

    valueEl.replaceWith(input);

    // Replace footer with edit-specific footer
    if (footerEl) {
      const editFooter = document.createElement('div');
      editFooter.className = 'af-edit-footer';
      editFooter.innerHTML = `
        <span class="af-edit-hint">Enter to save \u00b7 Esc to cancel</span>
        <button class="af-action" data-af="cancel" aria-label="Cancel editing">Cancel</button>
      `;
      editFooter.querySelector('[data-af="cancel"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.dismiss();
      });
      footerEl.replaceWith(editFooter);
    }

    input.focus();
    input.select();
  }

  private positionCard(anchor: Element): void {
    if (!this.card) return;
    const card = this.card;

    const update = () => {
      computePosition(anchor, card, {
        placement: 'bottom-start',
        middleware: [
          offset(6),
          flip({
            fallbackPlacements: ['top-start', 'bottom-end', 'top-end'],
          }),
          shift({ padding: 8 }),
        ],
      }).then(({ x, y }) => {
        card.style.left = `${x}px`;
        card.style.top = `${y}px`;
      });
    };

    this.cleanupAutoUpdate = autoUpdate(anchor, card, update);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.isVisible()) return;

    if (e.key === 'Tab' && !e.shiftKey && !this.editing) {
      e.preventDefault();
      e.stopPropagation();
      this.accept();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.dismiss();
    }
  };

  private handleOutsideClick = (e: MouseEvent): void => {
    if (!this.isVisible() || !this.card) return;

    // Check if click is inside the shadow DOM card
    const path = e.composedPath();
    if (path.includes(this.card)) return;
    if (this.host && path.includes(this.host)) return;

    this.dismiss();
  };

  destroy(): void {
    this.hide();
    if (this.host && this.host.parentNode) {
      this.host.parentNode.removeChild(this.host);
    }
    this.host = null;
    this.shadow = null;
  }
}


// Utility


function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
