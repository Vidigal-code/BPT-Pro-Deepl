import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  isValidApiUrl,
  loadSettings,
  parseSettings,
  saveSettings,
  watchSettings,
} from '../../src/shared/settings';
import { installChromeFake, type ChromeFake } from '../support/chrome-fake';

describe('parseSettings', () => {
  it('returns the defaults for an empty storage', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid stored values', () => {
    const settings = parseSettings({
      targetLanguage: 'fr',
      apiUrl: ' https://api.deepl.com/v2/translate ',
      apiKey: 'secret',
      isPluginActive: true,
      shortcuts: { activate: 'z' },
    });

    expect(settings).toEqual({
      targetLanguage: 'FR',
      apiUrl: 'https://api.deepl.com/v2/translate',
      apiKey: 'secret',
      isPluginActive: true,
      shortcuts: { ...DEFAULT_SETTINGS.shortcuts, activate: 'Z' },
    });
  });

  it('replaces values of the wrong type', () => {
    expect(parseSettings({ apiUrl: 1, apiKey: null, isPluginActive: 'yes' })).toEqual(
      DEFAULT_SETTINGS,
    );
  });
});

describe('isValidApiUrl', () => {
  it('accepts HTTPS addresses only', () => {
    expect(isValidApiUrl('https://api-free.deepl.com/v2/translate')).toBe(true);
    expect(isValidApiUrl('http://api-free.deepl.com/v2/translate')).toBe(false);
    expect(isValidApiUrl('not a url')).toBe(false);
  });
});

describe('settings storage', () => {
  let chromeFake: ChromeFake;

  beforeEach(() => {
    chromeFake = installChromeFake({ apiKey: 'stored-key' });
  });

  it('loads what was saved', async () => {
    await saveSettings({ targetLanguage: 'JA', isPluginActive: true });

    expect(await loadSettings()).toMatchObject({
      apiKey: 'stored-key',
      targetLanguage: 'JA',
      isPluginActive: true,
    });
  });

  it('notifies watchers with the updated settings', async () => {
    const listener = vi.fn();
    watchSettings(listener);

    await saveSettings({ isPluginActive: true });

    await vi.waitFor(() => {
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({ isPluginActive: true, apiKey: 'stored-key' }),
      );
    });
  });

  it('ignores changes to unrelated keys and other storage areas', async () => {
    const listener = vi.fn();
    watchSettings(listener);

    await chrome.storage.local.set({ apiTestList: [] });
    await chrome.storage.session.set({ isPluginActive: true });
    await Promise.resolve();

    expect(listener).not.toHaveBeenCalled();
    expect(chromeFake.session).toEqual({ isPluginActive: true });
  });

  it('logs when the settings cannot be reloaded', async () => {
    const failure = new Error('Extension context invalidated');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    watchSettings(vi.fn());
    vi.spyOn(chrome.storage.local, 'get').mockRejectedValue(failure);

    await chrome.storage.local.set({ apiKey: 'other' });

    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith('Failed to reload settings:', failure);
    });
  });
});
