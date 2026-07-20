import { vi } from 'vitest';
import 'fake-indexeddb/auto';

// Polyfill CSS.escape for jsdom (not implemented natively)
if (typeof globalThis.CSS === 'undefined') {
  (globalThis as any).CSS = { escape: (s: string) => s.replace(/([^\w-])/g, '\\$1') };
} else if (!CSS.escape) {
  CSS.escape = (s: string) => s.replace(/([^\w-])/g, '\\$1');
}

// Mock browser extension APIs
const mockStorage: Record<string, unknown> = {};

const browserMock = {
  runtime: {
    id: 'test-extension-id',
    getURL: (path: string) => `chrome-extension://test/${path}`,
    sendMessage: vi.fn(),
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
  },
  storage: {
    local: {
      get: vi.fn(async (key: string) => {
        return { [key]: mockStorage[key] };
      }),
      set: vi.fn(async (items: Record<string, unknown>) => {
        Object.assign(mockStorage, items);
      }),
      clear: vi.fn(async () => {
        for (const key of Object.keys(mockStorage)) {
          delete mockStorage[key];
        }
      }),
    },
    onChanged: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
  },
  tabs: {
    query: vi.fn(async () => []),
    sendMessage: vi.fn(),
  },
};

// @ts-expect-error - global mock
globalThis.browser = browserMock;
// @ts-expect-error - global mock
globalThis.chrome = browserMock;
