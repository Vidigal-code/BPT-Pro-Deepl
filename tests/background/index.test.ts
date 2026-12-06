import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installChromeFake, type ChromeFake } from '../support/chrome-fake';

type MessageListener = (
  message: unknown,
  sender: unknown,
  sendResponse: (response: unknown) => void,
) => boolean;

describe('background service worker', () => {
  let chromeFake: ChromeFake;
  let listener: MessageListener;

  beforeEach(async () => {
    vi.resetModules();
    chromeFake = installChromeFake({ apiKey: 'stored-key' });
    await import('../../src/background/index');
    listener = chromeFake.onMessage.mock.calls[0]?.[0] as MessageListener;
  });

  it('ignores messages it does not understand', () => {
    const sendResponse = vi.fn();

    expect(listener({ action: 'somethingElse' }, {}, sendResponse)).toBe(false);
    expect(sendResponse).not.toHaveBeenCalled();
  });

  it('answers translation requests asynchronously', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ translations: [{ text: 'Olá' }] }));
    vi.stubGlobal('fetch', fetchFn);
    const sendResponse = vi.fn();

    const keepsChannelOpen = listener(
      { action: 'translate', text: 'Hello', targetLanguage: 'PT' },
      {},
      sendResponse,
    );

    expect(keepsChannelOpen).toBe(true);
    await vi.waitFor(() => {
      expect(sendResponse).toHaveBeenCalledWith({ ok: true, translatedText: 'Olá' });
    });
    expect(chromeFake.session.requestTimestamps).toHaveLength(1);
  });

  it('logs when the response cannot be delivered', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const failure = new Error('The message port closed before a response was received.');
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline')));

    listener({ action: 'translate', text: 'Hello', targetLanguage: 'PT' }, {}, () => {
      throw failure;
    });

    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith('Failed to deliver the response:', failure);
    });
  });
});
