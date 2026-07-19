import type { Browser } from 'wxt/browser';
import {
  ContentToBackgroundMessageSchema,
  BackgroundToContentMessageSchema,
  type ContentToBackgroundMessage,
  type BackgroundToContentMessage,
} from './types';

// ---------------------------------------------------------------------------
// Content Script → Background
// ---------------------------------------------------------------------------

export function sendToBackground(
  message: ContentToBackgroundMessage,
): Promise<BackgroundToContentMessage> {
  return browser.runtime.sendMessage(message);
}

// ---------------------------------------------------------------------------
// Background → Content Script
// ---------------------------------------------------------------------------

export function sendToContentScript(
  tabId: number,
  message: BackgroundToContentMessage,
): Promise<void> {
  return browser.tabs.sendMessage(tabId, message);
}

// ---------------------------------------------------------------------------
// Background message listener (used in background.ts)
// ---------------------------------------------------------------------------

export type BackgroundMessageHandler = (
  message: ContentToBackgroundMessage,
  sender: Browser.runtime.MessageSender,
) => Promise<BackgroundToContentMessage>;

export function onBackgroundMessage(handler: BackgroundMessageHandler): void {
  browser.runtime.onMessage.addListener(
    (raw: unknown, sender: Browser.runtime.MessageSender) => {
      const parsed = ContentToBackgroundMessageSchema.safeParse(raw);

      if (!parsed.success) {
        console.warn('AutoFeel: invalid message received in background', parsed.error.issues);
        const errorResponse: BackgroundToContentMessage = {
          type: 'ERROR',
          message: `Invalid message: ${parsed.error.issues.map((i) => i.message).join(', ')}`,
        };
        return Promise.resolve(errorResponse);
      }

      return handler(parsed.data, sender);
    },
  );
}

// ---------------------------------------------------------------------------
// Content Script message listener (used in content script)
// ---------------------------------------------------------------------------

export type ContentMessageHandler = (
  message: BackgroundToContentMessage,
) => void;

export function onContentMessage(handler: ContentMessageHandler): void {
  browser.runtime.onMessage.addListener((raw: unknown) => {
    const parsed = BackgroundToContentMessageSchema.safeParse(raw);

    if (!parsed.success) {
      // Not a message for us — could be from another part of the extension
      return;
    }

    handler(parsed.data);
  });
}
