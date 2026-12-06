import { describe, expect, it, vi } from 'vitest';
import { translate } from '../../src/background/deepl-client';

const params = {
  apiUrl: 'https://api-free.deepl.com/v2/translate',
  apiKey: 'secret-key',
  text: 'Hello',
  targetLanguage: 'PT',
};

function respondWith(body: unknown, init?: ResponseInit) {
  return vi.fn<typeof fetch>().mockResolvedValue(Response.json(body, init));
}

describe('translate', () => {
  it('posts the text using the DeepL contract and returns the translation', async () => {
    const fetchFn = respondWith({ translations: [{ text: 'Olá' }] });

    await expect(translate(params, fetchFn)).resolves.toBe('Olá');

    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe(params.apiUrl);
    expect(init).toMatchObject({
      method: 'POST',
      headers: {
        Authorization: 'DeepL-Auth-Key secret-key',
        'Content-Type': 'application/json',
      },
      body: '{"text":["Hello"],"target_lang":"PT"}',
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('reports the status and body of a failed request', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('Forbidden', { status: 403 }));

    await expect(translate(params, fetchFn)).rejects.toThrow('API error (403): Forbidden');
  });

  it.each([null, {}, { translations: [] }, { translations: [{ text: 1 }] }])(
    'rejects the unexpected payload %j',
    async (payload) => {
      await expect(translate(params, respondWith(payload))).rejects.toThrow(
        'Invalid response format from the translation API.',
      );
    },
  );

  it('explains a timeout', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new DOMException('signal timed out', 'TimeoutError'));

    await expect(translate(params, fetchFn)).rejects.toThrow(
      'The translation API took too long to respond.',
    );
  });

  it('propagates network failures untouched', async () => {
    const failure = new TypeError('Failed to fetch');
    const fetchFn = vi.fn<typeof fetch>().mockRejectedValue(failure);

    await expect(translate(params, fetchFn)).rejects.toBe(failure);
  });
});
