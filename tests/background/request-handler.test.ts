import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TranslateFn } from '../../src/background/deepl-client';
import type { RateLimitDecision } from '../../src/background/rate-limiter';
import { createRequestHandler, type RequestHandler } from '../../src/background/request-handler';
import { DEFAULT_SETTINGS, type Settings } from '../../src/shared/settings';

const translateRequest = { action: 'translate', text: 'Hello', targetLanguage: 'PT' } as const;

describe('request handler', () => {
  let settings: Settings;
  let decision: RateLimitDecision;
  let translate: ReturnType<typeof vi.fn<TranslateFn>>;
  let tryAcquire: ReturnType<typeof vi.fn<() => Promise<RateLimitDecision>>>;
  let handleRequest: RequestHandler;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    settings = { ...DEFAULT_SETTINGS, apiKey: 'stored-key' };
    decision = { allowed: true };
    translate = vi.fn<TranslateFn>().mockResolvedValue('Olá');
    tryAcquire = vi.fn(() => Promise.resolve(decision));
    handleRequest = createRequestHandler({
      rateLimiter: { tryAcquire },
      loadSettings: () => Promise.resolve(settings),
      translate,
    });
  });

  it('translates with the stored credentials', async () => {
    expect(await handleRequest(translateRequest)).toEqual({ ok: true, translatedText: 'Olá' });
    expect(translate).toHaveBeenCalledWith({
      apiUrl: DEFAULT_SETTINGS.apiUrl,
      apiKey: 'stored-key',
      text: 'Hello',
      targetLanguage: 'PT',
    });
  });

  it('tests a connection with the credentials in the request', async () => {
    const response = await handleRequest({
      action: 'testConnection',
      apiUrl: 'https://proxy.example/translate',
      apiKey: 'candidate-key',
    });

    expect(response).toEqual({ ok: true, translatedText: 'Olá' });
    expect(translate).toHaveBeenCalledWith({
      apiUrl: 'https://proxy.example/translate',
      apiKey: 'candidate-key',
      text: 'Hello, world!',
      targetLanguage: 'ES',
    });
  });

  it('asks for configuration when the API key is missing', async () => {
    settings = { ...settings, apiKey: '' };

    expect(await handleRequest(translateRequest)).toEqual({
      ok: false,
      message: 'Please configure the API URL and API Key in the settings.',
    });
    expect(translate).not.toHaveBeenCalled();
    expect(tryAcquire).not.toHaveBeenCalled();
  });

  it('refuses to send the key to a non-HTTPS address', async () => {
    const response = await handleRequest({
      action: 'testConnection',
      apiUrl: 'http://proxy.example/translate',
      apiKey: 'candidate-key',
    });

    expect(response).toEqual({
      ok: false,
      message: 'The API URL must be a valid HTTPS address.',
    });
    expect(translate).not.toHaveBeenCalled();
  });

  it('rejects requests over the rate limit', async () => {
    decision = { allowed: false, retryAfterSeconds: 12 };

    expect(await handleRequest(translateRequest)).toEqual({
      ok: false,
      message: 'Rate limit exceeded. Please wait 12 seconds and try again.',
    });
    expect(translate).not.toHaveBeenCalled();
  });

  it('turns translation failures into an error response', async () => {
    translate.mockRejectedValue(new Error('API error (403): Forbidden'));

    expect(await handleRequest(translateRequest)).toEqual({
      ok: false,
      message: 'API error (403): Forbidden',
    });
  });
});
