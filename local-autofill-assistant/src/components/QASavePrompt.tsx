import { computePosition, flip, shift, offset, autoUpdate } from '@floating-ui/dom';
import type { SimilarQAEntry } from '../messaging/types';


// Styles (injected into Shadow DOM)


const PROMPT_STYLES = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  .qa-prompt {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    font-size: 13px;
    line-height: 1.4;
    background: linear-gradient(180deg, #fefdfb 0%, #f5f0e6 100%);
    border: 1px solid #c4b89a;
    border-top-color: #e0d8c4;
    border-radius: 8px;
    box-shadow:
      0 6px 18px rgba(0, 0, 0, 0.15),
      0 2px 5px rgba(0, 0, 0, 0.08),
      inset 0 1px 0 rgba(255, 255, 255, 0.7);
    min-width: 280px;
    max-width: 440px;
    width: max-content;
    padding: 12px 14px;
    z-index: 2147483647;
    animation: qa-fadein 150ms ease-out;
    color: #3d3425;
  }
  @media (prefers-reduced-motion: reduce) {
    .qa-prompt { animation: none; }
  }
  @media (prefers-color-scheme: dark) {
    .qa-prompt {
      background: linear-gradient(180deg, #3a3228 0%, #2a2318 100%);
      border-color: #5a4d3a;
      border-top-color: #6b5d48;
      color: #ede6d6;
      box-shadow:
        0 6px 18px rgba(0, 0, 0, 0.4),
        0 2px 5px rgba(0, 0, 0, 0.2),
        inset 0 1px 0 rgba(255, 255, 255, 0.05);
    }
    .qa-header { color: #d4a844; }
    .qa-question { color: #a89a80; }
    .qa-answer { color: #f5eed8; background: #2a2318; border-color: #5a4d3a; }
    .qa-similar-title { color: #a89a80; }
    .qa-similar-item { background: #2a2318; border-color: #5a4d3a; }
    .qa-similar-q { color: #a89a80; }
    .qa-similar-a { color: #d4c9b0; }
    .qa-btn-save { background: linear-gradient(180deg, #d4a844, #b8901c); border-color: #8b6914; }
    .qa-btn-save:hover { background: linear-gradient(180deg, #e0b854, #c49c28); }
    .qa-btn-skip { color: #a89a80; background: linear-gradient(180deg, #4a3e2e, #3a3228); border-color: #5a4d3a; }
    .qa-btn-skip:hover { color: #f5eed8; background: linear-gradient(180deg, #5a4d3a, #4a3e2e); }
    .qa-badge { background: #4a3e2e; color: #d4a844; border-color: #6b5d48; }
  }
  @keyframes qa-fadein {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .qa-header {
    font-size: 12px;
    font-weight: 700;
    color: #8b6914;
    margin-bottom: 8px;
    display: flex;
    align-items: center;
    gap: 6px;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.4);
  }
  .qa-badge {
    font-size: 10px;
    font-weight: 600;
    color: #7a6b52;
    background: linear-gradient(180deg, #f0e8d8, #e5dbc6);
    border: 1px solid #c4b89a;
    padding: 1px 7px;
    border-radius: 3px;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5);
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.3);
  }
  .qa-question {
    font-size: 12px;
    color: #7a6b52;
    margin-bottom: 4px;
  }
  .qa-answer {
    font-size: 13px;
    font-weight: 500;
    color: #2c1f0e;
    background: #fffef8;
    border: 1px solid #d4c9a8;
    border-radius: 5px;
    padding: 6px 10px;
    margin-bottom: 10px;
    max-height: 60px;
    overflow: hidden;
    text-overflow: ellipsis;
    overflow-wrap: anywhere;
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.04);
  }
  .qa-similar-section {
    margin-bottom: 10px;
  }
  .qa-similar-title {
    font-size: 11px;
    font-weight: 600;
    color: #7a6b52;
    margin-bottom: 6px;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.4);
  }
  .qa-similar-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 120px;
    overflow-y: auto;
  }
  .qa-similar-item {
    background: #fffef8;
    border: 1px solid #d4c9a8;
    border-radius: 5px;
    padding: 6px 10px;
    cursor: default;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.03);
  }
  .qa-similar-q {
    font-size: 11px;
    color: #7a6b52;
    margin-bottom: 2px;
  }
  .qa-similar-a {
    font-size: 12px;
    color: #4a3e2e;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .qa-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }
  .qa-btn {
    font-size: 12px;
    font-family: inherit;
    font-weight: 600;
    padding: 5px 14px;
    border-radius: 5px;
    cursor: pointer;
    transition: background 100ms;
    text-shadow: 0 1px 0 rgba(0, 0, 0, 0.1);
  }
  .qa-btn-save {
    background: linear-gradient(180deg, #8b6914, #6b4e00);
    border: 1px solid #5a4200;
    border-top-color: #a88514;
    color: #fff;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.15);
  }
  .qa-btn-save:hover {
    background: linear-gradient(180deg, #a07a18, #7a5a08);
  }
  .qa-btn-save:active {
    background: linear-gradient(180deg, #6b4e00, #8b6914);
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.2);
  }
  .qa-btn-save:focus-visible {
    outline: 2px solid #8b6914;
    outline-offset: 2px;
  }
  .qa-btn-skip {
    background: linear-gradient(180deg, #f7f0e4, #e8dfc8);
    border: 1px solid #c4b89a;
    border-bottom-color: #a89a80;
    color: #5a4d3a;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.5);
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.4);
  }
  .qa-btn-skip:hover {
    color: #2c1f0e;
    background: linear-gradient(180deg, #fff8ec, #f0e8d8);
  }
  .qa-btn-skip:active {
    background: linear-gradient(180deg, #e0d8c4, #ede6d6);
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.1);
  }
  .qa-btn-skip:focus-visible {
    outline: 2px solid #8b6914;
    outline-offset: 2px;
  }
  .qa-btn-update {
    background: linear-gradient(180deg, #d4a844, #b8901c);
    border: 1px solid #8b6914;
    border-top-color: #e0b854;
    color: #fff;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.2);
  }
  .qa-btn-update:hover {
    background: linear-gradient(180deg, #e0b854, #c49c28);
  }
`;


// QA Save Prompt Manager


export interface QAPromptData {
  question: string;
  answer: string;
  similar: SimilarQAEntry[];
  domain: string;
}

export interface QAPromptCallbacks {
  onSave: () => void;
  onUpdate: (existingId: string) => void;
  onSkip: () => void;
}

export class QASavePromptManager {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private prompt: HTMLDivElement | null = null;
  private cleanupAutoUpdate: (() => void) | null = null;
  private callbacks: QAPromptCallbacks | null = null;
  private autoDismissTimer: ReturnType<typeof setTimeout> | null = null;

  private ensureHost(): ShadowRoot {
    if (this.shadow) return this.shadow;

    this.host = document.createElement('div');
    this.host.id = 'autofeel-qa-host';
    this.host.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;top:0;left:0;width:0;height:0;';
    document.body.appendChild(this.host);

    this.shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = PROMPT_STYLES;
    this.shadow.appendChild(style);

    return this.shadow;
  }

  show(
    anchor: Element,
    data: QAPromptData,
    callbacks: QAPromptCallbacks,
  ): void {
    this.hide();
    this.callbacks = callbacks;

    const shadow = this.ensureHost();

    this.prompt = document.createElement('div');
    this.prompt.className = 'qa-prompt';
    this.prompt.style.cssText = 'position:fixed;pointer-events:auto;';
    this.prompt.setAttribute('role', 'dialog');
    this.prompt.setAttribute('aria-label', 'Save this answer to your knowledge base?');

    const hasSimilar = data.similar.length > 0;
    const bestMatch = hasSimilar ? data.similar[0] : null;
    const isExactQuestion = bestMatch && bestMatch.score > 0.8;

    const truncQuestion = data.question.length > 80
      ? data.question.slice(0, 77) + '\u2026'
      : data.question;
    const truncAnswer = data.answer.length > 120
      ? data.answer.slice(0, 117) + '\u2026'
      : data.answer;

    let similarHtml = '';
    if (hasSimilar) {
      const itemsHtml = data.similar.slice(0, 3).map((s) => {
        const q = s.question.length > 60 ? s.question.slice(0, 57) + '\u2026' : s.question;
        const a = s.answer.length > 80 ? s.answer.slice(0, 77) + '\u2026' : s.answer;
        return `
          <div class="qa-similar-item" data-qa-id="${escapeHtml(s.id)}">
            <div class="qa-similar-q">${escapeHtml(q)}</div>
            <div class="qa-similar-a">${escapeHtml(a)}</div>
          </div>
        `;
      }).join('');

      similarHtml = `
        <div class="qa-similar-section">
          <div class="qa-similar-title">Similar existing answers</div>
          <div class="qa-similar-list">${itemsHtml}</div>
        </div>
      `;
    }

    const saveLabel = isExactQuestion ? 'Update' : 'Save';
    const saveBtnClass = isExactQuestion ? 'qa-btn qa-btn-update' : 'qa-btn qa-btn-save';

    this.prompt.innerHTML = `
      <div class="qa-header">
        <span>AutoFeel</span>
        <span class="qa-badge">Remember this?</span>
      </div>
      <div class="qa-question">${escapeHtml(truncQuestion)}</div>
      <div class="qa-answer">${escapeHtml(truncAnswer)}</div>
      ${similarHtml}
      <div class="qa-actions">
        <button class="${saveBtnClass}" data-qa="save" aria-label="Save answer">${saveLabel}</button>
        <button class="qa-btn qa-btn-skip" data-qa="skip" aria-label="Skip saving">Skip</button>
      </div>
    `;

    shadow.appendChild(this.prompt);

    // Event listeners
    this.prompt.querySelector('[data-qa="save"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isExactQuestion && bestMatch) {
        this.callbacks?.onUpdate(bestMatch.id);
      } else {
        this.callbacks?.onSave();
      }
      this.hide();
    });

    this.prompt.querySelector('[data-qa="skip"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks?.onSkip();
      this.hide();
    });

    // Position card
    this.positionPrompt(anchor);

    // Global keyboard
    document.addEventListener('keydown', this.handleKeyDown, true);
    document.addEventListener('mousedown', this.handleOutsideClick, true);

    // Auto-dismiss after 8 seconds if user doesn't interact
    this.autoDismissTimer = setTimeout(() => {
      if (this.isVisible()) {
        this.callbacks?.onSkip();
        this.hide();
      }
    }, 8000);
  }

  hide(): void {
    if (this.autoDismissTimer) {
      clearTimeout(this.autoDismissTimer);
      this.autoDismissTimer = null;
    }
    if (this.cleanupAutoUpdate) {
      this.cleanupAutoUpdate();
      this.cleanupAutoUpdate = null;
    }
    if (this.prompt && this.shadow) {
      this.shadow.removeChild(this.prompt);
      this.prompt = null;
    }
    this.callbacks = null;
    document.removeEventListener('keydown', this.handleKeyDown, true);
    document.removeEventListener('mousedown', this.handleOutsideClick, true);
  }

  isVisible(): boolean {
    return this.prompt !== null;
  }

  private positionPrompt(anchor: Element): void {
    if (!this.prompt) return;
    const prompt = this.prompt;

    const update = () => {
      computePosition(anchor, prompt, {
        placement: 'bottom-start',
        middleware: [
          offset(8),
          flip({ fallbackPlacements: ['top-start', 'bottom-end', 'top-end'] }),
          shift({ padding: 8 }),
        ],
      }).then(({ x, y }) => {
        prompt.style.left = `${x}px`;
        prompt.style.top = `${y}px`;
      });
    };

    this.cleanupAutoUpdate = autoUpdate(anchor, prompt, update);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.isVisible()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks?.onSkip();
      this.hide();
    }
  };

  private handleOutsideClick = (e: MouseEvent): void => {
    if (!this.isVisible() || !this.prompt) return;
    const path = e.composedPath();
    if (path.includes(this.prompt)) return;
    if (this.host && path.includes(this.host)) return;
    // Auto-skip on outside click
    this.callbacks?.onSkip();
    this.hide();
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
