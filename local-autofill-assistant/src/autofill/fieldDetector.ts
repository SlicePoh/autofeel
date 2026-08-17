import type { FieldMeta } from '../messaging/types';


// Security filters


const PASSWORD_PATTERNS = /password|passwd|pwd/i;

function isSkippedField(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;

  // Password fields
  if (el instanceof HTMLInputElement && el.type === 'password') return true;
  // Hidden fields
  if (el instanceof HTMLInputElement && el.type === 'hidden') return true;
  // Credit card fields
  const ac = el.getAttribute('autocomplete') ?? '';
  if (ac.includes('cc-')) return true;
  // Name/id suggesting password
  const name = el.getAttribute('name') ?? '';
  const id = el.getAttribute('id') ?? '';
  if (PASSWORD_PATTERNS.test(name) || PASSWORD_PATTERNS.test(id)) return true;

  return false;
}


// Supported element check


function isSupportedField(el: Element): boolean {
  if (isSkippedField(el)) return false;

  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el instanceof HTMLElement && el.isContentEditable) return true;
  if (el.getAttribute('role') === 'textbox') return true;

  return false;
}


// Label resolution


function resolveLabel(el: Element): string {
  try {
    // 1. Explicit <label for="id">
    const elId = el.getAttribute('id');
    if (elId) {
      const explicit = document.querySelector(`label[for="${CSS.escape(elId)}"]`);
      if (explicit?.textContent) return normalize(explicit.textContent);
    }

    // 2. Ancestor <label>
    const ancestor = el.closest('label');
    if (ancestor?.textContent) return normalize(ancestor.textContent);

    // 3. aria-label
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel) return normalize(ariaLabel);

    // 4. aria-labelledby
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const parts = labelledBy
        .split(/\s+/)
        .map((refId) => document.getElementById(refId)?.textContent ?? '')
        .filter(Boolean);
      if (parts.length > 0) return normalize(parts.join(' '));
    }

    // 5. Walk up the parent/div chain to find the question this field belongs to.
    // This is the primary signal for custom form widgets (job applications,
    // surveys) where the question text lives in an ancestor div rather than a
    // <label>. Prefer it over the placeholder, which is often a generic hint
    // like "Type your answer here".
    const ancestorText = nearestPrecedingText(el);
    if (ancestorText) return ancestorText;

    // 6. placeholder (last-resort fallback)
    const placeholder = (el as HTMLInputElement).placeholder;
    if (placeholder) return normalize(placeholder);

    return '';
  } catch {
    return '';
  }
}

// Returns true if an element contains its own form control, meaning any text
// inside it belongs to a *different* field and must not be used as this
// field's label.
function containsFormControl(el: Element): boolean {
  return !!el.querySelector('input, textarea, select, [contenteditable="true"], [role="textbox"]');
}

function nearestPrecedingText(el: Element): string {
  try {
    let current: Element | null = el;

    // Walk up to 6 ancestor levels looking for label-like text
    for (let depth = 0; depth < 6 && current; depth++) {
      const parent: Element | null = current.parentElement;
      if (!parent) break;

      // Check parent's data-label / title attributes (common in custom widgets)
      const dataLabel = parent.getAttribute('data-label') ?? parent.getAttribute('data-automation-label') ?? '';
      if (dataLabel.trim()) return normalize(dataLabel);
      const title = parent.getAttribute('title');
      if (title && title.trim().length > 1 && title.trim().length < 200) return normalize(title);

      const children: ChildNode[] = Array.from(parent.childNodes);
      const childIndex = children.indexOf(current as ChildNode);

      // Walk backwards through siblings at this level
      for (let i = childIndex - 1; i >= 0; i--) {
        const node = children[i];
        if (!node) continue;
        if (node.nodeType === Node.TEXT_NODE) {
          const text = normalize(node.textContent ?? '');
          if (text && text.length > 1) return text;
        }
        if (node instanceof HTMLElement) {
          // Skip siblings that hold another field — their text is not our label
          if (containsFormControl(node)) continue;

          // Check the element's own label-like attributes first
          const nodeDataLabel = node.getAttribute('data-label') ?? '';
          if (nodeDataLabel.trim()) return normalize(nodeDataLabel);

          const tag = node.tagName;
          if (tag === 'SPAN' || tag === 'DIV' || tag === 'P' || tag === 'STRONG' || tag === 'EM' || tag === 'LABEL' || tag === 'B' || tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4' || tag === 'H5' || tag === 'H6') {
            const text = normalize(node.textContent ?? '');
            // Questions can be long — allow up to 300 chars, reject huge blocks
            if (text && text.length > 1 && text.length <= 300) return text;
          }
        }
      }

      // Move up to try the next ancestor level
      current = parent;

      // Stop if we hit a form boundary
      if (parent.tagName === 'FORM') break;
    }
  } catch {
    // DOM may change mid-read
  }
  return '';
}


// Heading resolution


function findNearestHeading(el: Element): string {
  try {
    let current: Element | null = el;
    let levels = 0;

    while (current && levels < 10) {
      // Check for legend (fieldset context)
      if (current.tagName === 'FIELDSET') {
        const legend = current.querySelector('legend');
        if (legend?.textContent) return normalize(legend.textContent);
      }

      // Check siblings above
      let sibling = current.previousElementSibling;
      while (sibling) {
        if (isHeading(sibling)) {
          return normalize(sibling.textContent ?? '');
        }
        sibling = sibling.previousElementSibling;
      }

      // Stop at form boundary
      if (current.tagName === 'FORM') break;

      current = current.parentElement;
      levels++;
    }
  } catch {
    // DOM may change mid-read
  }
  return '';
}

function isHeading(el: Element): boolean {
  const tag = el.tagName;
  if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4' || tag === 'H5' || tag === 'H6') return true;
  if (tag === 'LEGEND') return true;
  if (el.getAttribute('role') === 'heading') return true;
  return false;
}


// Stable field ID generation


function generateFieldId(el: Element): string {
  const path = location.pathname;
  const name = el.getAttribute('name') ?? '';
  const id = el.getAttribute('id') ?? '';

  // Find form index
  let formIndex = -1;
  let fieldIndex = -1;
  const form = el.closest('form');
  if (form) {
    const allForms = document.querySelectorAll('form');
    allForms.forEach((f, i) => {
      if (f === form) formIndex = i;
    });
    const fields = form.querySelectorAll('input, textarea, select, [contenteditable]');
    fields.forEach((f, i) => {
      if (f === el) fieldIndex = i;
    });
  }

  return `${path}::f${formIndex}::i${fieldIndex}::${name || id || el.tagName}`;
}


// Main detection


export function detectActiveField(): FieldMeta | null {
  try {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    if (!isSupportedField(el)) return null;

    const isEditable = el instanceof HTMLElement && el.isContentEditable;

    return {
      fieldId: generateFieldId(el),
      tagName: el.tagName,
      inputType: (el as HTMLInputElement).type ?? (isEditable ? 'contenteditable' : 'text'),
      name: el.getAttribute('name') ?? '',
      id: el.getAttribute('id') ?? '',
      placeholder: (el as HTMLInputElement).placeholder ?? '',
      autocomplete: el.getAttribute('autocomplete') ?? '',
      label: resolveLabel(el),
      ariaLabel: el.getAttribute('aria-label') ?? '',
      nearestHeading: findNearestHeading(el),
      formAction: el.closest('form')?.getAttribute('action') ?? '',
      isContentEditable: isEditable,
    };
  } catch {
    return null;
  }
}


// Utility


function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
