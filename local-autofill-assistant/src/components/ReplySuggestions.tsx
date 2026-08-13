import { computePosition, flip, shift, offset, autoUpdate } from '@floating-ui/dom';

// Styles for reply suggestions (inside Shadow DOM) — Skeuomorphic design

const REPLY_STYLES = `
  :host {
    all: initial;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  .af-reply-panel {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    font-size: 13px;
    line-height: 1.5;
    background: linear-gradient(180deg, #fefdfb 0%, #f5f0e6 100%);
    border: 1px solid #c4b89a;
    border-top-color: #e0d8c4;
    border-radius: 8px;
    box-shadow:
      0 6px 18px rgba(0, 0, 0, 0.15),
      0 2px 5px rgba(0, 0, 0, 0.08),
      inset 0 1px 0 rgba(255, 255, 255, 0.7);
    max-width: 380px;
    min-width: 240px;
    padding: 12px;
    z-index: 2147483647;
    animation: af-fadein 150ms ease-out;
    color: #3d3425;
  }
  @media (prefers-reduced-motion: reduce) {
    .af-reply-panel { animation: none; }
  }
  @media (prefers-color-scheme: dark) {
    .af-reply-panel {
      background: linear-gradient(180deg, #3a3228 0%, #2a2318 100%);
      border-color: #5a4d3a;
      border-top-color: #6b5d48;
      color: #ede6d6;
      box-shadow:
        0 6px 18px rgba(0, 0, 0, 0.4),
        0 2px 5px rgba(0, 0, 0, 0.2),
        inset 0 1px 0 rgba(255, 255, 255, 0.05);
    }
    .af-reply-card { background: #2a2318; border-color: #5a4d3a; }
    .af-reply-card:hover { background: #3a3228; border-color: #8b6914; }
    .af-reply-text { color: #f5eed8; }
    .af-reply-btn { color: #c9b896; border-color: #5a4d3a; background: linear-gradient(180deg, #4a3e2e, #3a3228); }
    .af-reply-btn:hover { background: linear-gradient(180deg, #5a4d3a, #4a3e2e); color: #f5eed8; }
    .af-reply-header { color: #c9b896; }
    .af-reply-dismiss { color: #8a7d66; }
    .af-reply-dismiss:hover { color: #c9b896; }
    .af-reply-loading .af-skel { background: #4a3e2e; }
    .af-reply-btn-insert { background: linear-gradient(180deg, #d4a844, #b8901c); border-color: #8b6914; color: #fff; }
    .af-reply-btn-insert:hover { background: linear-gradient(180deg, #e0b854, #c49c28); }
  }
  @keyframes af-fadein {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .af-reply-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #7a6b52;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.4);
  }
  .af-reply-dismiss {
    font-size: 16px;
    background: none;
    border: none;
    cursor: pointer;
    color: #8a7d66;
    line-height: 1;
    padding: 2px 4px;
  }
  .af-reply-dismiss:hover { color: #5a4d3a; }
  .af-reply-card {
    background: #fffef8;
    border: 1px solid #d4c9a8;
    border-radius: 6px;
    padding: 8px 10px;
    margin-bottom: 6px;
    cursor: pointer;
    transition: border-color 100ms, box-shadow 100ms;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.03);
  }
  .af-reply-card:last-child { margin-bottom: 0; }
  .af-reply-card:hover {
    border-color: #8b6914;
    box-shadow: 0 2px 6px rgba(139, 105, 20, 0.12), inset 0 1px 2px rgba(0, 0, 0, 0.03);
  }
  .af-reply-text {
    font-size: 13px;
    color: #2c1f0e;
    margin-bottom: 6px;
    word-break: break-word;
  }
  .af-reply-actions {
    display: flex;
    gap: 6px;
  }
  .af-reply-btn {
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 4px;
    border: 1px solid #c4b89a;
    border-bottom-color: #a89a80;
    background: linear-gradient(180deg, #f7f0e4, #e8dfc8);
    cursor: pointer;
    font-family: inherit;
    color: #5a4d3a;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.5);
    transition: background 100ms;
    text-shadow: 0 1px 0 rgba(255, 255, 255, 0.4);
  }
  .af-reply-btn:hover {
    background: linear-gradient(180deg, #fff8ec, #f0e8d8);
    color: #2c1f0e;
  }
  .af-reply-btn:active {
    background: linear-gradient(180deg, #e0d8c4, #ede6d6);
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.1);
  }
  .af-reply-btn-insert {
    background: linear-gradient(180deg, #8b6914, #6b4e00);
    border: 1px solid #5a4200;
    border-top-color: #a88514;
    color: #fff;
    box-shadow: 0 2px 3px rgba(0, 0, 0, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.15);
    text-shadow: 0 1px 0 rgba(0, 0, 0, 0.2);
  }
  .af-reply-btn-insert:hover {
    background: linear-gradient(180deg, #a07a18, #7a5a08);
  }
  .af-reply-btn-insert:active {
    background: linear-gradient(180deg, #6b4e00, #8b6914);
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.2);
  }
  .af-copied {
    font-size: 11px;
    color: #6b8e23;
    font-weight: 600;
  }
  .af-reply-loading {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 4px 0;
  }
  .af-skel {
    height: 36px;
    border-radius: 5px;
    background: linear-gradient(180deg, #ede6d6, #e0d8c4);
    border: 1px solid #d4c9a8;
    animation: af-pulse 1.2s ease-in-out infinite;
  }
  @keyframes af-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }
`;


// Reply Suggestion Panel Manager — Shadow DOM based


export interface ReplySuggestionCallbacks {
  onInsert: (reply: string) => void;
  onDismiss: () => void;
}

export class ReplySuggestionsManager {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private panel: HTMLDivElement | null = null;
  private cleanupAutoUpdate: (() => void) | null = null;
  private callbacks: ReplySuggestionCallbacks | null = null;

  private ensureHost(): ShadowRoot {
    if (this.shadow) return this.shadow;

    this.host = document.createElement('div');
    this.host.id = 'autofeel-reply-host';
    this.host.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;top:0;left:0;width:0;height:0;';
    document.body.appendChild(this.host);

    this.shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = REPLY_STYLES;
    this.shadow.appendChild(style);

    return this.shadow;
  }

  showLoading(anchor: Element, callbacks: ReplySuggestionCallbacks): void {
    this.hide();
    this.callbacks = callbacks;
    const shadow = this.ensureHost();

    this.panel = document.createElement('div');
    this.panel.className = 'af-reply-panel';
    this.panel.style.cssText = 'position:fixed;pointer-events:auto;';
    this.panel.innerHTML = `
      <div class="af-reply-header">
        <span>✦ Generating replies…</span>
        <button class="af-reply-dismiss" data-af="dismiss">×</button>
      </div>
      <div class="af-reply-loading">
        <div class="af-skel"></div>
        <div class="af-skel"></div>
        <div class="af-skel"></div>
      </div>
    `;

    shadow.appendChild(this.panel);
    this.bindDismiss();
    this.positionPanel(anchor);
    this.addGlobalListeners();
  }

  showReplies(
    anchor: Element,
    replies: string[],
    callbacks: ReplySuggestionCallbacks,
  ): void {
    this.hide();
    this.callbacks = callbacks;
    const shadow = this.ensureHost();

    this.panel = document.createElement('div');
    this.panel.className = 'af-reply-panel';
    this.panel.style.cssText = 'position:fixed;pointer-events:auto;';

    const cardsHtml = replies.map((reply, i) => `
      <div class="af-reply-card" data-af-idx="${i}">
        <div class="af-reply-text">${escapeHtml(reply)}</div>
        <div class="af-reply-actions">
          <button class="af-reply-btn" data-af="copy" data-idx="${i}">Copy</button>
          <button class="af-reply-btn af-reply-btn-insert" data-af="insert" data-idx="${i}">Insert</button>
        </div>
      </div>
    `).join('');

    this.panel.innerHTML = `
      <div class="af-reply-header">
        <span>✦ Reply suggestions</span>
        <button class="af-reply-dismiss" data-af="dismiss">×</button>
      </div>
      ${cardsHtml}
    `;

    shadow.appendChild(this.panel);
    this.bindDismiss();
    this.bindCardActions(replies);
    this.positionPanel(anchor);
    this.addGlobalListeners();
  }

  showError(anchor: Element, callbacks: ReplySuggestionCallbacks): void {
    this.hide();
    this.callbacks = callbacks;
    const shadow = this.ensureHost();

    this.panel = document.createElement('div');
    this.panel.className = 'af-reply-panel';
    this.panel.style.cssText = 'position:fixed;pointer-events:auto;';
    this.panel.innerHTML = `
      <div class="af-reply-header">
        <span>✦ Reply suggestions</span>
        <button class="af-reply-dismiss" data-af="dismiss">×</button>
      </div>
      <div class="af-reply-text" style="color:#ef4444;padding:8px 0;">
        Could not generate suggestions. Try selecting different text.
      </div>
    `;

    shadow.appendChild(this.panel);
    this.bindDismiss();
    this.positionPanel(anchor);
    this.addGlobalListeners();
  }

  hide(): void {
    if (this.cleanupAutoUpdate) {
      this.cleanupAutoUpdate();
      this.cleanupAutoUpdate = null;
    }
    if (this.panel) {
      this.panel.remove();
      this.panel = null;
    }
    this.callbacks = null;
    this.removeGlobalListeners();
  }

  isVisible(): boolean {
    return this.panel !== null;
  }

  private bindDismiss(): void {
    this.panel?.querySelector('[data-af="dismiss"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.dismiss();
    });
  }

  private bindCardActions(replies: string[]): void {
    if (!this.panel) return;

    // Copy buttons
    this.panel.querySelectorAll('[data-af="copy"]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number((btn as HTMLElement).dataset['idx']);
        const reply = replies[idx];
        if (!reply) return;
        navigator.clipboard.writeText(reply).then(() => {
          this.showCopiedFeedback(btn as HTMLElement);
        });
      });
    });

    // Insert buttons
    this.panel.querySelectorAll('[data-af="insert"]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number((btn as HTMLElement).dataset['idx']);
        const reply = replies[idx];
        if (!reply) return;
        this.hide();
        this.callbacks?.onInsert(reply);
      });
    });
  }

  private showCopiedFeedback(btn: HTMLElement): void {
    const original = btn.textContent;
    btn.textContent = 'Copied!';
    btn.classList.add('af-copied');
    setTimeout(() => {
      btn.textContent = original;
      btn.classList.remove('af-copied');
    }, 1500);
  }

  private dismiss(): void {
    this.hide();
    this.callbacks?.onDismiss();
  }

  private positionPanel(anchor: Element): void {
    if (!this.panel) return;
    const panel = this.panel;

    const update = () => {
      computePosition(anchor, panel, {
        placement: 'bottom-start',
        middleware: [offset(8), flip(), shift({ padding: 8 })],
      }).then(({ x, y }) => {
        panel.style.left = `${x}px`;
        panel.style.top = `${y}px`;
      });
    };

    this.cleanupAutoUpdate = autoUpdate(anchor, panel, update);
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.isVisible()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.dismiss();
    }
  };

  private readonly handleOutsideClick = (e: MouseEvent): void => {
    if (!this.isVisible() || !this.panel) return;
    const path = e.composedPath();
    if (path.includes(this.panel)) return;
    if (this.host && path.includes(this.host)) return;
    this.dismiss();
  };

  private addGlobalListeners(): void {
    document.addEventListener('keydown', this.handleKeyDown, true);
    document.addEventListener('mousedown', this.handleOutsideClick, true);
  }

  private removeGlobalListeners(): void {
    document.removeEventListener('keydown', this.handleKeyDown, true);
    document.removeEventListener('mousedown', this.handleOutsideClick, true);
  }

  destroy(): void {
    this.hide();
    this.host?.remove();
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
