import { readFile } from 'node:fs/promises';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { installChromeFake, type ChromeFake } from '../support/chrome-fake';

const API_URL = 'https://api.deepl.com/v2/translate';

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
}

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`#${id} not found`);
  return found;
}

function field(id: string): HTMLInputElement | HTMLSelectElement {
  const found = element(id);
  if (found instanceof HTMLInputElement || found instanceof HTMLSelectElement) return found;
  throw new Error(`#${id} is not a form field`);
}

function statusText(): string | null {
  return element('status').textContent;
}

async function click(id: string): Promise<void> {
  element(id).click();
  await settle();
}

describe('settings page', () => {
  let pageMarkup: string;
  let chromeFake: ChromeFake;

  // Each test loads a fresh copy of the page module, as the browser does when
  // the popup opens. Listeners left on `document` by earlier copies are harmless
  // because they point at elements that are no longer in the page.
  async function openPage(stored: Record<string, unknown> = {}): Promise<void> {
    chromeFake = installChromeFake(stored);
    document.body.innerHTML = pageMarkup;
    vi.resetModules();
    const { startSettingsForm } = await import('../../src/popup/settings-form');
    startSettingsForm();
    await settle();
  }

  beforeAll(async () => {
    const html = await readFile('src/popup/popup.html', 'utf8');
    pageMarkup = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
  });

  beforeEach(async () => {
    await openPage({
      apiUrl: API_URL,
      apiKey: 'stored-key',
      targetLanguage: 'FR',
      shortcuts: { activate: 'Q' },
    });
  });

  it('shows the stored settings', () => {
    expect(field('apiUrl').value).toBe(API_URL);
    expect(field('apiKey').value).toBe('stored-key');
    expect(field('languageSelect').value).toBe('FR');
    expect(field('shortcutActivate').value).toBe('Q');
    expect(field('shortcutDeactivate').value).toBe('K');
    expect(element('togglePluginButton').textContent).toBe('Plugin Status: Inactive');
  });

  it('shows the defaults on first use', async () => {
    await openPage();

    expect(field('apiUrl').value).toBe('https://api-free.deepl.com/v2/translate');
    expect(field('languageSelect').value).toBe('EN');
  });

  it('saves the edited settings', async () => {
    field('apiKey').value = ' new-key ';
    field('languageSelect').value = 'JA';
    field('shortcutToggle').value = 'p';
    field('shortcutDeactivate').value = '';

    await click('saveButton');

    expect(chromeFake.local).toMatchObject({
      apiUrl: API_URL,
      apiKey: 'new-key',
      targetLanguage: 'JA',
      shortcuts: { activate: 'Q', deactivate: 'K', testConnection: 'T', toggle: 'P' },
    });
    expect(statusText()).toBe('Settings saved successfully.');
    expect(element('status').classList.contains('status--error')).toBe(false);
  });

  it('requires both the API URL and the API key', async () => {
    field('apiKey').value = '';

    await click('saveButton');

    expect(statusText()).toBe('Please fill in both API URL and API Key fields.');
    expect(element('status').classList.contains('status--error')).toBe(true);
    expect(chromeFake.local.apiKey).toBe('stored-key');
  });

  it('refuses a non-HTTPS API URL', async () => {
    field('apiUrl').value = 'http://insecure.example/translate';

    await click('saveButton');

    expect(statusText()).toBe('The API URL must be a valid HTTPS address.');
    expect(chromeFake.local.apiUrl).toBe(API_URL);
  });

  it('tests the connection with the values typed in the form', async () => {
    chromeFake.sendMessage.mockResolvedValue({ ok: true, translatedText: 'Hola' });
    field('apiKey').value = 'typed-key';

    await click('testConnectionButton');

    expect(chromeFake.sendMessage).toHaveBeenCalledWith({
      action: 'testConnection',
      apiUrl: API_URL,
      apiKey: 'typed-key',
    });
    expect(statusText()).toBe('Connection successful!');
    expect(element('testConnectionButton').hasAttribute('disabled')).toBe(false);
  });

  it('explains why a connection test failed', async () => {
    chromeFake.sendMessage.mockResolvedValue({ ok: false, message: 'API error (403): Forbidden' });

    await click('testConnectionButton');

    expect(statusText()).toBe('Connection failed: API error (403): Forbidden');
    expect(element('status').classList.contains('status--error')).toBe(true);
  });

  it('does not test the connection without credentials', async () => {
    field('apiUrl').value = '';

    await click('testConnectionButton');

    expect(chromeFake.sendMessage).not.toHaveBeenCalled();
  });

  it('toggles the plugin status', async () => {
    await click('togglePluginButton');

    expect(chromeFake.local.isPluginActive).toBe(true);
    expect(element('togglePluginButton').textContent).toBe('Plugin Status: Active');
    expect(element('togglePluginButton').getAttribute('aria-pressed')).toBe('true');
  });

  it('reflects a status change made elsewhere', async () => {
    await chrome.storage.local.set({ isPluginActive: true });
    await settle();

    expect(element('togglePluginButton').textContent).toBe('Plugin Status: Active');
  });

  it('reports storage failures', async () => {
    vi.spyOn(chrome.storage.local, 'set').mockRejectedValue(new Error('Storage unavailable'));

    await click('togglePluginButton');

    expect(statusText()).toBe('Error: Storage unavailable');
  });

  describe('keyboard shortcuts', () => {
    async function pressAlt(code: string): Promise<void> {
      document.dispatchEvent(new KeyboardEvent('keydown', { altKey: true, code }));
      await settle();
    }

    it('activates, toggles and deactivates the plugin', async () => {
      await pressAlt('KeyQ');
      expect(chromeFake.local.isPluginActive).toBe(true);

      await pressAlt('KeyG');
      expect(chromeFake.local.isPluginActive).toBe(false);

      await pressAlt('KeyG');
      await pressAlt('KeyK');
      expect(chromeFake.local.isPluginActive).toBe(false);
    });

    it('tests the connection', async () => {
      chromeFake.sendMessage.mockResolvedValue({ ok: true, translatedText: 'Hola' });

      await pressAlt('KeyT');

      expect(statusText()).toBe('Connection successful!');
    });

    it('ignores other keys', async () => {
      await pressAlt('KeyZ');

      expect(chromeFake.local.isPluginActive).toBeUndefined();
    });
  });

  it('fails fast when the page markup is incomplete', async () => {
    element('status').remove();
    vi.resetModules();
    const { startSettingsForm } = await import('../../src/popup/settings-form');

    expect(startSettingsForm).toThrow('Missing #status element in the settings page.');
  });
});

describe('settings page entry point', () => {
  it('reports when the stored settings cannot be read', async () => {
    installChromeFake();
    vi.spyOn(chrome.storage.local, 'get').mockRejectedValue(new Error('Storage unavailable'));
    document.body.innerHTML = await readFile('src/popup/popup.html', 'utf8');
    vi.resetModules();

    await import('../../src/popup/index');
    await settle();

    expect(document.getElementById('status')?.textContent).toBe('Error: Storage unavailable');
  });
});
