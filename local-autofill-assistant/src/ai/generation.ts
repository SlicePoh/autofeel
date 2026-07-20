// ---------------------------------------------------------------------------
// Ghost Text Manager — renders inline completions in textareas/contenteditable
// ---------------------------------------------------------------------------

export interface GhostTextCallbacks {
  onAccept: (completion: string) => void;
  onDismiss: () => void;
}

export class GhostTextManager {
  private overlay: HTMLDivElement | null = null;
  private ghostSpan: HTMLSpanElement | null = null;
  private currentElement: Element | null = null;
  private currentCompletion = '';
  private callbacks: GhostTextCallbacks | null = null;

  show(
    element: Element,
    completion: string,
    callbacks: GhostTextCallbacks,
  ): void {
    this.dismiss();
    this.currentElement = element;
    this.currentCompletion = completion;
    this.callbacks = callbacks;

    if (element instanceof HTMLTextAreaElement) {
      this.showTextareaGhost(element, completion);
    } else if (element instanceof HTMLElement && element.isContentEditable) {
      this.showContentEditableGhost(element, completion);
    }

    this.addListeners();
  }

  dismiss(): void {
    this.removeListeners();

    this.overlay?.remove();
    this.overlay = null;

    this.ghostSpan?.remove();
    this.ghostSpan = null;

    this.currentElement = null;
    this.currentCompletion = '';
    this.callbacks = null;
  }

  isVisible(): boolean {
    return this.overlay !== null || this.ghostSpan !== null;
  }

  // -------------------------------------------------------------------------
  // Textarea ghost text (overlay technique)
  // -------------------------------------------------------------------------

  private showTextareaGhost(textarea: HTMLTextAreaElement, completion: string): void {
    const computed = window.getComputedStyle(textarea);
    const rect = textarea.getBoundingClientRect();

    this.overlay = document.createElement('div');
    this.overlay.id = 'autofeel-ghost-overlay';
    this.overlay.style.cssText = `
      position: fixed;
      top: ${rect.top}px;
      left: ${rect.left}px;
      width: ${rect.width}px;
      height: ${rect.height}px;
      pointer-events: none;
      overflow: hidden;
      z-index: 2147483646;
      font-family: ${computed.fontFamily};
      font-size: ${computed.fontSize};
      line-height: ${computed.lineHeight};
      letter-spacing: ${computed.letterSpacing};
      word-spacing: ${computed.wordSpacing};
      padding: ${computed.padding};
      border: ${computed.borderWidth} solid transparent;
      white-space: pre-wrap;
      word-wrap: break-word;
      color: transparent;
    `;

    // Mirror the text content with invisible existing text + visible ghost
    const existingText = textarea.value.slice(0, textarea.selectionStart ?? textarea.value.length);
    const invisibleSpan = document.createElement('span');
    invisibleSpan.style.cssText = 'visibility: hidden; white-space: pre-wrap;';
    invisibleSpan.textContent = existingText;

    const ghostSpan = document.createElement('span');
    ghostSpan.style.cssText = 'color: #9ca3af; opacity: 0.7;';
    ghostSpan.textContent = completion;

    this.overlay.appendChild(invisibleSpan);
    this.overlay.appendChild(ghostSpan);

    // Sync scroll
    this.overlay.scrollTop = textarea.scrollTop;
    this.overlay.scrollLeft = textarea.scrollLeft;

    document.body.appendChild(this.overlay);
  }

  // -------------------------------------------------------------------------
  // ContentEditable ghost text (inline span)
  // -------------------------------------------------------------------------

  private showContentEditableGhost(element: HTMLElement, completion: string): void {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;

    const range = sel.getRangeAt(0).cloneRange();
    range.collapse(false); // collapse to cursor position

    this.ghostSpan = document.createElement('span');
    this.ghostSpan.dataset['autofeel_ghost'] = 'true';
    this.ghostSpan.style.cssText = 'color: #9ca3af; opacity: 0.6; pointer-events: none;';
    this.ghostSpan.textContent = completion;

    range.insertNode(this.ghostSpan);

    // Move cursor back before the ghost span
    const newRange = document.createRange();
    newRange.setStartBefore(this.ghostSpan);
    newRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(newRange);
  }

  // -------------------------------------------------------------------------
  // Keyboard handlers
  // -------------------------------------------------------------------------

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.isVisible()) return;

    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      this.accept();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.dismissWithCallback();
    } else if (!e.ctrlKey && !e.altKey && !e.metaKey) {
      // Any other printable key or arrow key — dismiss
      this.dismissWithCallback();
    }
  };

  private readonly handleInput = (): void => {
    // Any input event means the user is typing — dismiss ghost
    if (this.isVisible()) {
      this.dismissWithCallback();
    }
  };

  private readonly handleScroll = (): void => {
    if (this.isVisible()) {
      this.dismissWithCallback();
    }
  };

  private readonly handleBlur = (): void => {
    if (this.isVisible()) {
      this.dismissWithCallback();
    }
  };

  private accept(): void {
    const completion = this.currentCompletion;
    const cb = this.callbacks;
    this.dismiss();
    cb?.onAccept(completion);
  }

  private dismissWithCallback(): void {
    const cb = this.callbacks;
    this.dismiss();
    cb?.onDismiss();
  }

  private addListeners(): void {
    document.addEventListener('keydown', this.handleKeyDown, true);
    if (this.currentElement) {
      this.currentElement.addEventListener('input', this.handleInput);
      this.currentElement.addEventListener('scroll', this.handleScroll);
      this.currentElement.addEventListener('blur', this.handleBlur);
    }
  }

  private removeListeners(): void {
    document.removeEventListener('keydown', this.handleKeyDown, true);
    if (this.currentElement) {
      this.currentElement.removeEventListener('input', this.handleInput);
      this.currentElement.removeEventListener('scroll', this.handleScroll);
      this.currentElement.removeEventListener('blur', this.handleBlur);
    }
  }
}
