import { describe, it, expect } from 'vitest';
import {
  ContentToBackgroundMessageSchema,
  BackgroundToContentMessageSchema,
  BackgroundToWorkerMessageSchema,
  WorkerToBackgroundMessageSchema,
  FieldMetaSchema,
} from './types';

describe('Zod message schemas', () => {
  describe('FieldMetaSchema', () => {
    it('validates a complete field meta', () => {
      const valid = {
        fieldId: 'test-1',
        tagName: 'INPUT',
        inputType: 'email',
        name: 'email',
        id: 'email-input',
        placeholder: 'Enter email',
        autocomplete: 'email',
        label: 'Email',
        ariaLabel: '',
        nearestHeading: 'Contact',
        formAction: '/submit',
        isContentEditable: false,
      };
      const result = FieldMetaSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('rejects incomplete field meta', () => {
      const result = FieldMetaSchema.safeParse({ fieldId: 'x' });
      expect(result.success).toBe(false);
    });
  });

  describe('ContentToBackgroundMessageSchema', () => {
    it('validates GET_SUGGESTION message', () => {
      const msg = {
        type: 'GET_SUGGESTION',
        fieldMeta: {
          fieldId: 'f1', tagName: 'INPUT', inputType: 'text',
          name: 'name', id: 'name', placeholder: '', autocomplete: '',
          label: 'Name', ariaLabel: '', nearestHeading: '',
          formAction: '', isContentEditable: false,
        },
      };
      const result = ContentToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates ACCEPT_SUGGESTION message', () => {
      const msg = { type: 'ACCEPT_SUGGESTION', fieldId: 'f1', value: 'John' };
      const result = ContentToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates GET_REPLY_SUGGESTIONS message', () => {
      const msg = { type: 'GET_REPLY_SUGGESTIONS', selectedText: 'Hello', context: 'page' };
      const result = ContentToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates GET_CURSOR_COMPLETION message', () => {
      const msg = { type: 'GET_CURSOR_COMPLETION', precedingText: 'Hi', context: 'email' };
      const result = ContentToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('rejects unknown message type', () => {
      const msg = { type: 'UNKNOWN_TYPE', data: 123 };
      const result = ContentToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(false);
    });

    it('rejects malformed message', () => {
      const result = ContentToBackgroundMessageSchema.safeParse('not an object');
      expect(result.success).toBe(false);
    });
  });

  describe('BackgroundToContentMessageSchema', () => {
    it('validates SUGGESTION_RESULT', () => {
      const msg = { type: 'SUGGESTION_RESULT', suggestion: 'John', source: 'rule', confidence: 0.95 };
      const result = BackgroundToContentMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates null suggestion', () => {
      const msg = { type: 'SUGGESTION_RESULT', suggestion: null, source: 'rule', confidence: 0 };
      const result = BackgroundToContentMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates REPLY_RESULT', () => {
      const msg = { type: 'REPLY_RESULT', replies: ['Hello', 'Thanks'] };
      const result = BackgroundToContentMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates COMPLETION_RESULT', () => {
      const msg = { type: 'COMPLETION_RESULT', completion: 'world' };
      const result = BackgroundToContentMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates ERROR', () => {
      const msg = { type: 'ERROR', message: 'Something went wrong' };
      const result = BackgroundToContentMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('rejects invalid source', () => {
      const msg = { type: 'SUGGESTION_RESULT', suggestion: 'x', source: 'magic', confidence: 1 };
      const result = BackgroundToContentMessageSchema.safeParse(msg);
      expect(result.success).toBe(false);
    });
  });

  describe('BackgroundToWorkerMessageSchema', () => {
    it('validates LOAD_MODEL message', () => {
      const msg = { type: 'LOAD_MODEL', requestId: 'r1', modelType: 'classifier' };
      const result = BackgroundToWorkerMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates CLASSIFY_FIELD message', () => {
      const msg = {
        type: 'CLASSIFY_FIELD',
        requestId: 'r2',
        fieldMeta: {
          fieldId: 'f1', tagName: 'INPUT', inputType: 'text',
          name: 'x', id: 'x', placeholder: '', autocomplete: '',
          label: '', ariaLabel: '', nearestHeading: '',
          formAction: '', isContentEditable: false,
        },
      };
      const result = BackgroundToWorkerMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates GENERATE_REPLIES message', () => {
      const msg = { type: 'GENERATE_REPLIES', requestId: 'r3', selectedText: 'hi', context: 'ctx' };
      const result = BackgroundToWorkerMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates UNLOAD_MODEL message', () => {
      const msg = { type: 'UNLOAD_MODEL', requestId: 'r4' };
      const result = BackgroundToWorkerMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });
  });

  describe('WorkerToBackgroundMessageSchema', () => {
    it('validates CLASSIFICATION_RESULT', () => {
      const msg = { type: 'CLASSIFICATION_RESULT', requestId: 'r1', slot: 'email', confidence: 0.9 };
      const result = WorkerToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates GENERATION_RESULT with string', () => {
      const msg = { type: 'GENERATION_RESULT', requestId: 'r2', text: 'hello' };
      const result = WorkerToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates GENERATION_RESULT with array', () => {
      const msg = { type: 'GENERATION_RESULT', requestId: 'r2', text: ['a', 'b'] };
      const result = WorkerToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates MODEL_PROGRESS', () => {
      const msg = { type: 'MODEL_PROGRESS', requestId: 'r3', modelType: 'classifier', stage: 'downloading', progress: 50 };
      const result = WorkerToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('validates WORKER_ERROR', () => {
      const msg = { type: 'WORKER_ERROR', requestId: 'r4', message: 'fail' };
      const result = WorkerToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(true);
    });

    it('rejects invalid slot in CLASSIFICATION_RESULT', () => {
      const msg = { type: 'CLASSIFICATION_RESULT', requestId: 'r1', slot: 'invalid_slot', confidence: 0.5 };
      const result = WorkerToBackgroundMessageSchema.safeParse(msg);
      expect(result.success).toBe(false);
    });
  });
});
