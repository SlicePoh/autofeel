// ---------------------------------------------------------------------------
// DOM Context — ambient information about the form surrounding a field
// ---------------------------------------------------------------------------

export interface DOMContext {
  formHeading: string;
  siblingLabels: string[];
  formAction: string;
  pageTitle: string;
  domain: string;
}

export function extractDOMContext(element: Element): DOMContext {
  try {
    const form = element.closest('form');

    return {
      formHeading: findFormHeading(element, form),
      siblingLabels: getSiblingLabels(form),
      formAction: form?.getAttribute('action') ?? '',
      pageTitle: document.title,
      domain: location.hostname,
    };
  } catch {
    return {
      formHeading: '',
      siblingLabels: [],
      formAction: '',
      pageTitle: '',
      domain: '',
    };
  }
}

function findFormHeading(element: Element, form: HTMLFormElement | null): string {
  // Check inside form first
  if (form) {
    const legend = form.querySelector('legend');
    if (legend?.textContent) return normalize(legend.textContent);

    // Walk siblings before the form
    let sibling = form.previousElementSibling;
    let steps = 0;
    while (sibling && steps < 5) {
      const tag = sibling.tagName;
      if (/^H[1-6]$/.test(tag) || sibling.getAttribute('role') === 'heading') {
        return normalize(sibling.textContent ?? '');
      }
      sibling = sibling.previousElementSibling;
      steps++;
    }
  }

  // Walk up from element
  let current: Element | null = element;
  let levels = 0;
  while (current && levels < 10) {
    let sib = current.previousElementSibling;
    while (sib) {
      const tag = sib.tagName;
      if (/^H[1-6]$/.test(tag) || sib.getAttribute('role') === 'heading') {
        return normalize(sib.textContent ?? '');
      }
      sib = sib.previousElementSibling;
    }
    if (current.tagName === 'FORM') break;
    current = current.parentElement;
    levels++;
  }

  return '';
}

function getSiblingLabels(form: HTMLFormElement | null): string[] {
  if (!form) return [];
  try {
    const labels = form.querySelectorAll('label');
    return Array.from(labels)
      .map((l) => normalize(l.textContent ?? ''))
      .filter(Boolean)
      .slice(0, 20); // cap to avoid huge arrays
  } catch {
    return [];
  }
}

function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
