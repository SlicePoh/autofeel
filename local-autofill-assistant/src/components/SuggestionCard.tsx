import { computePosition, flip, shift, offset, autoUpdate } from '@floating-ui/dom';
import type { ProfileSlot } from '../messaging/types';


// Slot display names


const SLOT_LABELS: Record<string, string> = {
  firstName: 'First Name',
  lastName: 'Last Name',
  fullName: 'Name',
  email: 'Email',
  phone: 'Phone',
  dateOfBirth: 'Date of Birth',
  gender: 'Gender',
  nationality: 'Nationality',
  address1: 'Address',
  address2: 'Address 2',
  city: 'City',
  state: 'State',
  postalCode: 'ZIP Code',
  country: 'Country',
  university: 'University',
  degree: 'Degree',
  fieldOfStudy: 'Field of Study',
  graduationYear: 'Graduation Year',
  gpa: 'GPA',
  company: 'Company',
  jobTitle: 'Job Title',
  yearsOfExperience: 'Experience',
  skills: 'Skills',
  website: 'Website',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  portfolio: 'Portfolio',
  bio: 'Bio',
  objective: 'Objective',
  achievements: 'Achievements',
  certifications: 'Certifications',
  languages: 'Languages',
  references: 'References',
  knowledge: 'Learned Answer',
};


// Styles (injected into Shadow DOM)


// Styles (injected into Shadow DOM) — Skeuomorphic design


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
    background: linear-gradient(180deg, #fefefe 0%, #f5f0e8 100%);
    border: 1px solid #c4b89a;
    border-top-color: #e8e0d0;
    border-radius: 8px;
    box-shadow:
      0 4px 12px rgba(0, 0, 0, 0.15),
      0 1px 3px rgba(0, 0, 0, 0.1),
      inset 0 1px 0 rgba(255, 255, 255, 0.8);
    min-width: 220px;
    max-width: 420px;
    width: max-content;
    padding: 10px 14px;
    z-index: 2147483647;
    animation: af-fadein 120ms ease-out;
    color: #3d3425;
  }
  @media (prefers-reduced-motion: reduce) {
    .af-card { animation: none; }
  }
  @media (prefers-color-scheme: dark) {
    .af-card {
      background: linear-gradient(180deg, #3a3228 0%, #2a2318 100%);
      border-color: #5a4d3a;
      border-top-color: #6b5d48;
      color: #ede6d6;
      box-shadow:
        0 4px 12px rgba(0, 0, 0, 0.4),
        0 1px 3px rgba(0, 0, 0, 0.25),
        inset 0 1px 0 rgba(255, 255, 255, 0.05);
    }
    .af-value { color: #f5eed8; }
    .af-meta { color: #a89a80; }
    .af-source { color: #a89a80; background: #4a3e2e; border-color: #6b5d48; }
    .af-action { color: #a89a80; background: linear-gradient(180deg, #4a3e2e, #3a3228); border-color: #5a4d3a; }
    .af-action:hover { color: #f5eed8; background: linear-gradient(180deg, #5a4d3a, #4a3e2e); }
    .af-action-accept { color: #f5c542; border-color: #8b6914; }
    .af-action-accept:hover { color: #ffe066; background: linear-gradient(180deg, #5a4818, #4a3e2e); }
    .af-sep { color: #6b5d48; }
    .af-edit-input {
      background: #2a2318;
      border-color: #8b6914;
      color: #f5eed8;
    }
    .af-edit-hint { color: #a89a80; }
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
    color: #2c1f0e;
    overflow-wrap: anywhere;
    padding: 2px 0;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
  }

  /* Footer: metadata + actions on one line */
  .af-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 6px;
    gap: 8px;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
    padding-top: 6px;
  }
  .af-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: #7a6b52;
    white-space: nowrap;
  }
  .af-brand {
    font-weight: 700;
    color: #8b6914;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.4);
  }
  .af-source {
    font-size: 10px;
    color: #7a6b52;
    padding: 1px 6px;
    border-radius: 3px;
    background: linear-gradient(180deg, #f0e8d8, #e5dbc6);
    border: 1px solid #c4b89a;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5);
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.3);
  }
  .af-actions {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .af-action {
    font-size: 11px;
    font-family: inherit;
    color: #5a4d3a;
    background: linear-gradient(180deg, #f7f0e4, #e8dfc8);
    border: 1px solid #c4b89a;
    border-bottom-color: #a89a80;
    cursor: pointer;
    padding: 2px 7px;
    border-radius: 4px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.6);
    transition: background 100ms;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.4);
  }
  .af-action:hover {
    color: #2c1f0e;
    background: linear-gradient(180deg, #fff8ec, #f0e8d8);
  }
  .af-action:active {
    background: linear-gradient(180deg, #e0d8c4, #ede6d6);
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.12);
  }
  .af-action:focus-visible {
    outline: 2px solid #8b6914;
    outline-offset: 1px;
  }
  .af-action-accept {
    font-weight: 600;
    color: #6b4e00;
    background: linear-gradient(180deg, #ffe680, #f0c830);
    border-color: #c4a018;
    border-bottom-color: #a88514;
  }
  .af-action-accept:hover {
    color: #4a3500;
    background: linear-gradient(180deg, #fff0a0, #f5d040);
  }
  .af-kbd {
    font-size: 10px;
    opacity: 0.6;
    margin-left: 2px;
  }
  .af-sep {
    color: #c4b89a;
    font-size: 10px;
    user-select: none;
  }

  /* Edit mode */
  .af-edit-input {
    width: 100%;
    font-size: 14px;
    font-weight: 500;
    padding: 5px 8px;
    border: 1.5px solid #8b6914;
    border-radius: 5px;
    outline: none;
    font-family: inherit;
    color: #2c1f0e;
    background: #fffef8;
    box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.06);
  }
  .af-edit-input:focus {
    box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.06), 0 0 0 3px rgba(139, 105, 20, 0.15);
  }
  .af-edit-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 6px;
  }
  .af-edit-hint {
    font-size: 11px;
    color: #7a6b52;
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
