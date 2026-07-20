import { computePosition, flip, shift, offset, autoUpdate } from '@floating-ui/dom';

// ---------------------------------------------------------------------------
// Styles for reply suggestions (inside Shadow DOM)
// ---------------------------------------------------------------------------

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
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.12);
    max-width: 380px;
    min-width: 240px;
    padding: 12px;
    z-index: 2147483647;
    animation: af-fadein 150ms ease-out;
    color: #1a202c;
  }
  @media (prefers-reduced-motion: reduce) {
    .af-reply-panel { animation: none; }
  }
  @media (prefers-color-scheme: dark) {
    .af-reply-panel {
      background: #1e293b;
      border-color: #334155;
      color: #e2e8f0;
      box-shadow: 0 8px 24px rgba(0,0,0,0.35);
    }
    .af-reply-card { background: #0f172a; border-color: #334155; }
    .af-reply-card:hover { background: #1e293b; border-color: #475569; }
    .af-reply-text { color: #f1f5f9; }
    .af-reply-btn { color: #cbd5e1; border-color: #475569; }
    .af-reply-btn:hover { background: #334155; }
    .af-reply-header { color: #94a3b8; }
    .af-reply-dismiss { color: #64748b; }
    .af-reply-dismiss:hover { color: #94a3b8; }
    .af-reply-loading .af-skel { background: #334155; }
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
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #64748b;
  }
  .af-reply-dismiss {
    font-size: 16px;
    background: none;
    border: none;
    cursor: pointer;
    color: #94a3b8;
    line-height: 1;
    padding: 2px 4px;
  }
  .af-reply-dismiss:hover { color: #475569; }
  .af-reply-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 8px 10px;
    margin-bottom: 6px;
    cursor: pointer;
    transition: border-color 100ms, background 100ms;
  }
  .af-reply-card:last-child { margin-bottom: 0; }
  .af-reply-card:hover {
    border-color: #3b82f6;
    background: #eff6ff;
  }
  .af-reply-text {
    font-size: 13px;
    color: #1e293b;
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
    border: 1px solid #e2e8f0;
    background: transparent;
    cursor: pointer;
    font-family: inherit;
    color: #475569;
    transition: background 100ms;
  }
  .af-reply-btn:hover { background: #f1f5f9; }
  .af-reply-btn-insert {
    background: #3b82f6;
    color: #fff;
    border-color: #3b82f6;
  }
  .af-reply-btn-insert:hover { background: #2563eb; }
  .af-copied {
    font-size: 11px;
    color: #10b981;
    font-weight: 500;
  }
  .af-reply-loading {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 4px 0;
  }
  .af-skel {
    height: 36px;
    border-radius: 6px;
    background: #e2e8f0;
    animation: af-pulse 1.2s ease-in-out infinite;
  }
  @keyframes af-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }
`;

// ---------------------------------------------------------------------------
// Reply Suggestion Panel Manager — Shadow DOM based
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
