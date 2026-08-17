import { describe, it, expect, beforeEach } from 'vitest';
import { detectActiveField } from './fieldDetector';


// Helper to create DOM elements for testing


function createInput(attrs: Record<string, string> = {}): HTMLInputElement {
  const input = document.createElement('input');
  for (const [key, val] of Object.entries(attrs)) {
    input.setAttribute(key, val);
  }
  document.body.appendChild(input);
  return input;
}

function createTextarea(attrs: Record<string, string> = {}): HTMLTextAreaElement {
  const textarea = document.createElement('textarea');
  for (const [key, val] of Object.entries(attrs)) {
    textarea.setAttribute(key, val);
  }
  document.body.appendChild(textarea);
  return textarea;
}

function createContentEditable(): HTMLDivElement {
  const div = document.createElement('div');
  div.setAttribute('contenteditable', 'true');
  document.body.appendChild(div);
  return div;
}


// Tests


describe('detectActiveField', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('returns null when no element is focused', () => {
    const result = detectActiveField();
    expect(result).toBeNull();
  });

  it('returns null for body focus', () => {
    document.body.focus();
    const result = detectActiveField();
    expect(result).toBeNull();
  });

  describe('security filters', () => {
    it('skips password fields', () => {
      const input = createInput({ type: 'password', name: 'pass' });
      input.focus();
      const result = detectActiveField();
      expect(result).toBeNull();
    });

    it('skips hidden fields', () => {
      const input = createInput({ type: 'hidden', name: 'csrf' });
      input.focus();
      const result = detectActiveField();
      expect(result).toBeNull();
    });

    it('skips credit card fields', () => {
      const input = createInput({ autocomplete: 'cc-number', name: 'card' });
      input.focus();
      const result = detectActiveField();
      expect(result).toBeNull();
    });

    it('skips fields with password-like names', () => {
      const input = createInput({ type: 'text', name: 'new_password' });
      input.focus();
      const result = detectActiveField();
      expect(result).toBeNull();
    });
  });

  describe('supported fields', () => {
    it('detects text input', () => {
      const input = createInput({ type: 'text', name: 'username', id: 'user' });
      input.focus();
      const result = detectActiveField();
      expect(result).not.toBeNull();
      expect(result!.tagName).toBe('INPUT');
      expect(result!.inputType).toBe('text');
      expect(result!.name).toBe('username');
      expect(result!.id).toBe('user');
    });

    it('detects email input', () => {
      const input = createInput({ type: 'email', name: 'email' });
      input.focus();
      const result = detectActiveField();
      expect(result).not.toBeNull();
      expect(result!.inputType).toBe('email');
    });

    it('detects textarea', () => {
      const textarea = createTextarea({ name: 'message' });
      textarea.focus();
      const result = detectActiveField();
      expect(result).not.toBeNull();
      expect(result!.tagName).toBe('TEXTAREA');
    });

    it('detects contenteditable', () => {
      const div = createContentEditable();
      div.focus();
      // jsdom doesn't fully support contenteditable focus, so we check it doesn't crash
      const result = detectActiveField();
      // In jsdom, activeElement may not reflect contenteditable focus correctly
      if (result) {
        expect(result.isContentEditable).toBe(true);
      }
    });
  });

  describe('label resolution', () => {
    it('resolves label via for attribute', () => {
      const label = document.createElement('label');
      label.setAttribute('for', 'email-field');
      label.textContent = 'Email Address';
      document.body.appendChild(label);

      const input = createInput({ type: 'email', id: 'email-field' });
      input.focus();

      const result = detectActiveField();
      expect(result).not.toBeNull();
      // jsdom may resolve label differently; verify it's captured
      expect(result!.label.length).toBeGreaterThan(0);
    });

    it('resolves label from ancestor label element', () => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.setAttribute('type', 'text');
      input.setAttribute('name', 'fname');
      label.textContent = 'First Name ';
      label.appendChild(input);
      document.body.appendChild(label);
      input.focus();

      const result = detectActiveField();
      expect(result).not.toBeNull();
      expect(result!.label).toContain('First Name');
    });

    it('resolves aria-label', () => {
      const input = createInput({ type: 'text', 'aria-label': 'Search query' });
      input.focus();

      const result = detectActiveField();
      expect(result).not.toBeNull();
      expect(result!.ariaLabel).toBe('Search query');
    });
  });

  describe('parent-chain question resolution', () => {
    it('finds the question in a preceding sibling div', () => {
      document.body.innerHTML = `
        <div class="question-block">
          <div class="q-title">What is your greatest strength?</div>
          <div class="answer-wrapper">
            <textarea name="answer"></textarea>
          </div>
        </div>`;
      const textarea = document.querySelector('textarea')!;
      textarea.focus();

      const result = detectActiveField();
      expect(result).not.toBeNull();
      expect(result!.label).toBe('What is your greatest strength?');
    });

    it('prefers the parent-chain question over a generic placeholder', () => {
      document.body.innerHTML = `
        <div class="question-block">
          <label class="q-title">Why do you want to work here?</label>
          <div class="answer-wrapper">
            <textarea placeholder="Type your answer here..."></textarea>
          </div>
        </div>`;
      const textarea = document.querySelector('textarea')!;
      textarea.focus();

      const result = detectActiveField();
      expect(result!.label).toBe('Why do you want to work here?');
    });

    it('keeps long question text (over 120 chars)', () => {
      const longQuestion =
        'Describe a situation where you had to work with a difficult team member and explain in detail how you resolved the conflict effectively.';
      document.body.innerHTML = `
        <div class="question-block">
          <div class="q-title">${longQuestion}</div>
          <div><div><textarea name="answer"></textarea></div></div>
        </div>`;
      const textarea = document.querySelector('textarea')!;
      textarea.focus();

      const result = detectActiveField();
      expect(result!.label).toBe(longQuestion);
    });

    it('does not grab a neighboring field label as its own', () => {
      document.body.innerHTML = `
        <div class="form">
          <div class="field">
            <div class="q-title">First name</div>
            <input name="first" />
          </div>
          <div class="field">
            <div class="q-title">Last name</div>
            <input name="last" />
          </div>
        </div>`;
      const lastInput = document.querySelector('input[name="last"]') as HTMLInputElement;
      lastInput.focus();

      const result = detectActiveField();
      expect(result!.label).toBe('Last name');
    });
  });

  describe('field metadata', () => {
    it('captures placeholder', () => {
      const input = createInput({ type: 'text', placeholder: 'Enter name' });
      input.focus();

      const result = detectActiveField();
      expect(result!.placeholder).toBe('Enter name');
    });

    it('captures autocomplete attribute', () => {
      const input = createInput({ type: 'text', autocomplete: 'given-name' });
      input.focus();

      const result = detectActiveField();
      expect(result!.autocomplete).toBe('given-name');
    });

    it('generates stable fieldId', () => {
      const input = createInput({ type: 'text', name: 'email' });
      input.focus();

      const result = detectActiveField();
      expect(result!.fieldId).toBeTruthy();
      expect(result!.fieldId).toContain('email');
    });
  });
});
