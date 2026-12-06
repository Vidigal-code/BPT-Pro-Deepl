import { beforeEach, describe, expect, it, vi } from 'vitest';
import { maskApiKey, openApiTestPopup } from '../../src/content/api-test/api-test-popup';
import { installChromeFake, type ChromeFake } from '../support/chrome-fake';

const API = { url: 'https://api-free.deepl.com/v2/translate', key: 'abcd1234efgh5678' };

function buttonByText(text: string): HTMLButtonElement {
  const button = [...document.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === text,
  );
  if (button === undefined) throw new Error(`button "${text}" not found`);
  return button;
}

function addApi(url: string, key: string): void {
  const [urlInput, keyInput] = document.querySelectorAll<HTMLInputElement>('.bpt-api-test__input');
  if (urlInput === undefined || keyInput === undefined) throw new Error('inputs not found');
  urlInput.value = url;
  keyInput.value = key;
  buttonByText('Add API').click();
}

describe('maskApiKey', () => {
  it('shows only the first and last four characters', () => {
    expect(maskApiKey('abcd1234efgh5678')).toBe('abcd••••••••5678');
  });

  it('caps the mask length for long keys', () => {
    expect(maskApiKey(`abcd${'x'.repeat(40)}5678`)).toBe('abcd••••••••••5678');
  });

  it('leaves short keys untouched', () => {
    expect(maskApiKey('short')).toBe('short');
  });
});

describe('API test manager', () => {
  let chromeFake: ChromeFake;

  beforeEach(() => {
    document.body.replaceChildren();
    chromeFake = installChromeFake();
  });

  it('starts with empty list and history', async () => {
    await openApiTestPopup();

    expect(document.body.textContent).toContain('No APIs added yet.');
    buttonByText('Test History').click();
    expect(document.body.textContent).toContain('No test history yet.');
  });

  it('opens a single instance', async () => {
    await openApiTestPopup();
    await openApiTestPopup();

    expect(document.querySelectorAll('.bpt-api-test')).toHaveLength(1);
  });

  it('closes on demand', async () => {
    await openApiTestPopup();

    document.querySelector<HTMLButtonElement>('.bpt-api-test__close')?.click();

    expect(document.querySelector('.bpt-api-test')).toBeNull();
  });

  it('adds an API, masks its key and persists it', async () => {
    await openApiTestPopup();

    addApi(` ${API.url} `, API.key);

    expect(document.querySelector('.bpt-api-test__card')?.textContent).toContain(
      'abcd••••••••5678',
    );
    expect(document.body.textContent).not.toContain(API.key);
    expect(chromeFake.local.apiTestList).toEqual([API]);
  });

  it.each([
    ['http://insecure.example', 'key'],
    ['https://valid.example', '  '],
  ])('rejects the invalid entry %s / "%s"', async (url, key) => {
    await openApiTestPopup();

    addApi(url, key);

    expect(document.querySelector('[role="alert"]')?.textContent).toBe(
      'Enter a valid HTTPS URL and an API key.',
    );
    expect(document.querySelector('.bpt-api-test__card')).toBeNull();
  });

  it('removes an API', async () => {
    chromeFake.local.apiTestList = [API, { url: 'https://other.example', key: 'other-key-123' }];
    await openApiTestPopup();

    buttonByText('Remove').click();

    expect(chromeFake.local.apiTestList).toEqual([
      { url: 'https://other.example', key: 'other-key-123' },
    ]);
    expect(document.querySelectorAll('.bpt-api-test__card')).toHaveLength(1);
  });

  it('records a successful test in the history', async () => {
    chromeFake.local.apiTestList = [API];
    chromeFake.sendMessage.mockResolvedValue({ ok: true, translatedText: 'Hola' });
    await openApiTestPopup();

    buttonByText('Test').click();

    await vi.waitFor(() => {
      expect(document.querySelector('.bpt-api-test__result--success')?.textContent).toBe(
        `✅ Success: ${API.url}`,
      );
    });
    expect(chromeFake.sendMessage).toHaveBeenCalledWith({
      action: 'testConnection',
      apiUrl: API.url,
      apiKey: API.key,
    });
    expect(chromeFake.local.apiTestHistory).toMatchObject([
      { url: API.url, success: true, message: `Success: ${API.url}` },
    ]);
  });

  it('records a failed test and lets the history be cleared', async () => {
    chromeFake.local.apiTestList = [API];
    chromeFake.sendMessage.mockResolvedValue({ ok: false, message: 'API error (403): Forbidden' });
    await openApiTestPopup();

    buttonByText('Test').click();
    await vi.waitFor(() => {
      expect(document.querySelector('.bpt-api-test__result--error')?.textContent).toBe(
        '❌ Error: API error (403): Forbidden',
      );
    });

    buttonByText('Test History').click();
    expect(document.querySelector('.bpt-api-test__entry--error')?.textContent).toContain(
      'Error: API error (403): Forbidden',
    );

    buttonByText('Clear History').click();
    expect(chromeFake.local.apiTestHistory).toEqual([]);
    expect(document.body.textContent).toContain('No test history yet.');
  });

  it('switches between the list and the history tabs', async () => {
    chromeFake.local.apiTestHistory = [
      { url: API.url, message: 'Success', success: true, timestamp: 1_700_000_000_000 },
      { corrupted: true },
    ];
    await openApiTestPopup();
    const [listPanel, historyPanel] = document.querySelectorAll<HTMLElement>(
      '.bpt-api-test > .bpt-api-test__panel',
    );

    expect([listPanel?.hidden, historyPanel?.hidden]).toEqual([false, true]);

    buttonByText('Test History').click();
    expect([listPanel?.hidden, historyPanel?.hidden]).toEqual([true, false]);
    expect(buttonByText('Test History').getAttribute('aria-selected')).toBe('true');
    expect(document.querySelectorAll('.bpt-api-test__entry')).toHaveLength(1);

    buttonByText('API List').click();
    expect([listPanel?.hidden, historyPanel?.hidden]).toEqual([false, true]);
  });

  it('logs when the list cannot be persisted', async () => {
    const failure = new Error('QUOTA_BYTES quota exceeded');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await openApiTestPopup();
    vi.spyOn(chrome.storage.local, 'set').mockRejectedValue(failure);

    addApi(API.url, API.key);

    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith('API test manager failed:', failure);
    });
  });
});
