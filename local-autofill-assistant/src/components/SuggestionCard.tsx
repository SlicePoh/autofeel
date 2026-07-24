import { computePosition, flip, shift, offset, autoUpdate } from '@floating-ui/dom';
import type { ProfileSlot } from '../messaging/types';

// ---------------------------------------------------------------------------
// Slot display names
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Styles (injected into Shadow DOM)
// ---------------------------------------------------------------------------

const CARD_STYLES = `
  :host {
    all: initial;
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
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    max-width: 350px;
    min-width: 200px;
    padding: 10px 12px;
    z-index: 2147483647;
    animation: af-fadein 150ms ease-out;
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
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    }
    .af-slot { color: #94a3b8; }
    .af-value { color: #f1f5f9; }
    .af-btn { color: #cbd5e1; border-color: #475569; }
    .af-btn:hover { background: #334155; }
    .af-btn-accept { background: #2563eb; color: #fff; border-color: #2563eb; }
    .af-btn-accept:hover { background: #1d4ed8; }
    .af-source { color: #64748b; }
    .af-edit-input {
      background: #0f172a;
      border-color: #475569;
      color: #f1f5f9;
    }
  }
  @keyframes af-fadein {
    from { opacity: 0; transform: translateY(-2px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .af-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
  }
  .af-slot {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #64748b;
  }
  .af-source {
    font-size: 10px;
    color: #94a3b8;
    padding: 1px 5px;
    border-radius: 4px;
    background: #f1f5f9;
  }
  .af-value {
    font-size: 14px;
    color: #1e293b;
    word-break: break-word;
    margin-bottom: 8px;
  }
  .af-edit-input {
    width: 100%;
    font-size: 14px;
    padding: 4px 8px;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    outline: none;
    margin-bottom: 8px;
    font-family: inherit;
  }
  .af-edit-input:focus {
    border-color: #3b82f6;
    box-shadow: 0 0 0 2px rgba(59,130,246,0.2);
  }
  .af-actions {
    display: flex;
    gap: 6px;
  }
  .af-btn {
    font-size: 12px;
    padding: 4px 10px;
    border-radius: 4px;
    border: 1px solid #e2e8f0;
    background: transparent;
    cursor: pointer;
    font-family: inherit;
    color: #475569;
    transition: background 100ms;
  }
  .af-btn:hover { background: #f1f5f9; }
  .af-btn-accept {
    background: #3b82f6;
    color: #fff;
    border-color: #3b82f6;
  }
  .af-btn-accept:hover { background: #2563eb; }
  .af-kbd {
    font-size: 10px;
    color: #94a3b8;
    margin-left: 4px;
  }
`;

// ---------------------------------------------------------------------------
// Suggestion Card Manager — owns the Shadow DOM + Floating UI lifecycle
// ---------------------------------------------------------------------------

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
    this.hide(); // dismiss any existing card first
    this.callbacks = callbacks;
    this.currentValue = data.suggestion;
    this.editing = false;

    const shadow = this.ensureHost();

    // Build card DOM
    this.card = document.createElement('div');
    this.card.className = 'af-card';
    this.card.style.cssText = 'position:fixed;pointer-events:auto;';

    const slotLabel = data.slot ? (SLOT_LABELS[data.slot] ?? data.slot) : '';
    const truncated =
      data.suggestion.length > 60
        ? data.suggestion.slice(0, 57) + '…'
        : data.suggestion;

    this.card.innerHTML = `
      <div class="af-header">
        <span class="af-slot">${escapeHtml(slotLabel)}</span>
        <span class="af-source">${data.source === 'ai' ? '✦ AI' : data.source === 'knowledge' ? '📚 Learned' : '⚡ Rule'}</span>
      </div>
      <div class="af-value" data-af="value">${escapeHtml(truncated)}</div>
      <div class="af-actions">
        <button class="af-btn af-btn-accept" data-af="accept">Accept<span class="af-kbd">Tab</span></button>
        <button class="af-btn" data-af="edit">Edit</button>
        <button class="af-btn" data-af="dismiss">Dismiss<span class="af-kbd">Esc</span></button>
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

    // Position with Floating UI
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
    const value = this.currentValue;
    this.hide();
    this.callbacks?.onAccept(value);
  }

  private dismiss(): void {
    this.hide();
    this.callbacks?.onDismiss();
  }

  private startEdit(): void {
    if (!this.card || this.editing) return;
    this.editing = true;

    const valueEl = this.card.querySelector('[data-af="value"]');
    if (!valueEl) return;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'af-edit-input';
    input.value = this.currentValue;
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
    input.focus();
    input.select();
  }

  private positionCard(anchor: Element): void {
    if (!this.card) return;
    const card = this.card;

    const update = () => {
      computePosition(anchor, card, {
        placement: 'bottom-start',
        middleware: [offset(4), flip(), shift({ padding: 8 })],
      }).then(({ x, y }) => {
        card.style.left = `${x}px`;
        card.style.top = `${y}px`;
      });
    };

    this.cleanupAutoUpdate = autoUpdate(anchor, card, update);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.isVisible()) return;

    if (e.key === 'Tab' && !e.shiftKey) {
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

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
