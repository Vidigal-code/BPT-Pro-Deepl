import { DEFAULT_API_URL } from './config';
import { DEFAULT_LANGUAGE, parseLanguageCode, type LanguageCode } from './languages';
import { DEFAULT_SHORTCUTS, parseShortcuts, type Shortcuts } from './shortcuts';

export interface Settings {
  readonly targetLanguage: LanguageCode;
  readonly apiUrl: string;
  readonly apiKey: string;
  readonly isPluginActive: boolean;
  readonly shortcuts: Shortcuts;
}

export const DEFAULT_SETTINGS: Settings = {
  targetLanguage: DEFAULT_LANGUAGE,
  apiUrl: DEFAULT_API_URL,
  apiKey: '',
  isPluginActive: false,
  shortcuts: DEFAULT_SHORTCUTS,
};

const SETTINGS_KEYS: readonly (keyof Settings)[] = [
  'targetLanguage',
  'apiUrl',
  'apiKey',
  'isPluginActive',
  'shortcuts',
];

function parseString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback;
}

export function parseSettings(stored: Record<string, unknown>): Settings {
  return {
    targetLanguage: parseLanguageCode(stored.targetLanguage),
    apiUrl: parseString(stored.apiUrl, DEFAULT_SETTINGS.apiUrl),
    apiKey: parseString(stored.apiKey, DEFAULT_SETTINGS.apiKey),
    isPluginActive: stored.isPluginActive === true,
    shortcuts: parseShortcuts(stored.shortcuts),
  };
}

/** The API key is sent to this URL, so only HTTPS endpoints are accepted. */
export function isValidApiUrl(value: string): boolean {
  return URL.canParse(value) && new URL(value).protocol === 'https:';
}

export async function loadSettings(): Promise<Settings> {
  return parseSettings(await chrome.storage.local.get([...SETTINGS_KEYS]));
}

export async function saveSettings(changes: Partial<Settings>): Promise<void> {
  await chrome.storage.local.set(changes);
}

/** Calls `listener` with the full, re-validated settings whenever any of them changes. */
export function watchSettings(listener: (settings: Settings) => void): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !SETTINGS_KEYS.some((key) => key in changes)) return;
    loadSettings()
      .then(listener)
      .catch((error: unknown) => {
        console.error('Failed to reload settings:', error);
      });
  });
}
