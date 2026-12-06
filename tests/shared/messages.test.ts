import { beforeEach, describe, expect, it } from 'vitest';
import {
  isBackgroundRequest,
  requestConnectionTest,
  requestTranslation,
} from '../../src/shared/messages';
import { installChromeFake, type ChromeFake } from '../support/chrome-fake';

describe('isBackgroundRequest', () => {
  it('accepts well-formed requests', () => {
    expect(isBackgroundRequest({ action: 'translate', text: 'Hi', targetLanguage: 'PT' })).toBe(
      true,
    );
    expect(
      isBackgroundRequest({ action: 'testConnection', apiUrl: 'https://a.b', apiKey: 'k' }),
    ).toBe(true);
  });

  it.each([
    null,
    'translate',
    { action: 'unknown' },
    { action: 'translate', text: 'Hi', targetLanguage: 'xx' },
    { action: 'translate', text: 1, targetLanguage: 'PT' },
    { action: 'testConnection', apiUrl: 'https://a.b' },
  ])('rejects %j', (message) => {
    expect(isBackgroundRequest(message)).toBe(false);
  });
});

describe('background client', () => {
  let chromeFake: ChromeFake;

  beforeEach(() => {
    chromeFake = installChromeFake();
  });

  it('resolves with the translated text', async () => {
    chromeFake.sendMessage.mockResolvedValue({ ok: true, translatedText: 'Olá' });

    await expect(requestTranslation('Hello', 'PT')).resolves.toBe('Olá');
    expect(chromeFake.sendMessage).toHaveBeenCalledWith({
      action: 'translate',
      text: 'Hello',
      targetLanguage: 'PT',
    });
  });

  it('rejects with the message reported by the background', async () => {
    chromeFake.sendMessage.mockResolvedValue({ ok: false, message: 'Rate limit exceeded.' });

    await expect(requestTranslation('Hello', 'PT')).rejects.toThrow('Rate limit exceeded.');
  });

  it.each([undefined, {}, { ok: true }, { ok: false }])(
    'rejects the malformed response %j',
    async (response) => {
      chromeFake.sendMessage.mockResolvedValue(response);

      await expect(requestConnectionTest('https://a.b', 'k')).rejects.toThrow(
        'Unexpected response from the extension background.',
      );
    },
  );

  it('sends the credentials under test', async () => {
    chromeFake.sendMessage.mockResolvedValue({ ok: true, translatedText: 'Hola' });

    await expect(requestConnectionTest('https://a.b', 'k')).resolves.toBeUndefined();
    expect(chromeFake.sendMessage).toHaveBeenCalledWith({
      action: 'testConnection',
      apiUrl: 'https://a.b',
      apiKey: 'k',
    });
  });
});
