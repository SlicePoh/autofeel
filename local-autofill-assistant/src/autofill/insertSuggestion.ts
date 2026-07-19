// ---------------------------------------------------------------------------
// Insert a suggestion value into a form field
// ---------------------------------------------------------------------------

export function insertValue(element: Element, value: string): void {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    // Standard input / textarea
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }

  if (element instanceof HTMLElement && element.isContentEditable) {
    // ContentEditable — use execCommand to preserve undo history
    element.focus();
    // Select all existing content first if replacing
    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(element);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    const success = document.execCommand('insertText', false, value);
    if (!success) {
      // Fallback
      element.textContent = value;
    }
    return;
  }
}
