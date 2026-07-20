// ---------------------------------------------------------------------------
// Selection context — captures text selection + surrounding context
// ---------------------------------------------------------------------------

export interface SelectionContext {
  selectedText: string;
  surroundingText: string;
  pageTitle: string;
  domain: string;
  anchorElement: Element | null;
}

const MAX_SELECTED_TEXT = 500;
const MAX_SURROUNDING = 200;

export function captureSelectionContext(): SelectionContext | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return null;

  const selectedText = selection.toString().trim();
  if (selectedText.length < 10) return null;

  const truncatedText = truncateAtWordBoundary(selectedText, MAX_SELECTED_TEXT);

  // Get surrounding context from the selection's anchor node parent
  let surroundingText = '';
  const anchorNode = selection.anchorNode;
  let anchorElement: Element | null = null;
  if (anchorNode) {
    anchorElement = anchorNode.nodeType === Node.ELEMENT_NODE
      ? anchorNode as Element
      : anchorNode.parentElement;
  }

  if (anchorElement) {
    const fullText = anchorElement.textContent ?? '';
    const selectionStart = fullText.indexOf(selectedText.slice(0, 50));
    if (selectionStart >= 0) {
      const before = fullText.slice(Math.max(0, selectionStart - MAX_SURROUNDING), selectionStart);
      const after = fullText.slice(
        selectionStart + selectedText.length,
        selectionStart + selectedText.length + MAX_SURROUNDING,
      );
      surroundingText = `${before.trim()} [...] ${after.trim()}`;
    } else {
      surroundingText = truncateAtWordBoundary(fullText, MAX_SURROUNDING * 2);
    }
  }

  return {
    selectedText: truncatedText,
    surroundingText,
    pageTitle: document.title,
    domain: location.hostname,
    anchorElement,
  };
}

function truncateAtWordBoundary(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const truncated = text.slice(0, maxLen);
  const lastSpace = truncated.lastIndexOf(' ');
  return lastSpace > maxLen * 0.7 ? truncated.slice(0, lastSpace) + '…' : truncated + '…';
}
