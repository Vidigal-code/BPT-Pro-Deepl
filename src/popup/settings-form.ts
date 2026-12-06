import { toErrorMessage } from '../shared/errors';
import { createLanguageOptions, parseLanguageCode } from '../shared/languages';
import { requestConnectionTest } from '../shared/messages';
import {
  isValidApiUrl,
  loadSettings,
  saveSettings,
  watchSettings,
  type Settings,
} from '../shared/settings';
import {
  DEFAULT_SHORTCUTS,
  matchShortcut,
  parseShortcutKey,
  SHORTCUT_ACTIONS,
  type ShortcutAction,
  type Shortcuts,
} from '../shared/shortcuts';

const SHORTCUT_INPUT_IDS: Readonly<Record<ShortcutAction, string>> = {
  activate: 'shortcutActivate',
  deactivate: 'shortcutDeactivate',
  testConnection: 'shortcutTestConnection',
  toggle: 'shortcutToggle',
};

function getElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new TypeError(`Missing #${id} element in the settings page.`);
  }
  return element;
}

/** Wires the settings page: loads, validates and saves the user preferences. */
class SettingsForm {
  private readonly form = getElement('settingsForm', HTMLFormElement);
  private readonly language = getElement('languageSelect', HTMLSelectElement);
  private readonly apiUrl = getElement('apiUrl', HTMLInputElement);
  private readonly apiKey = getElement('apiKey', HTMLInputElement);
  private readonly testButton = getElement('testConnectionButton', HTMLButtonElement);
  private readonly toggleButton = getElement('togglePluginButton', HTMLButtonElement);
  private readonly status = getElement('status', HTMLElement);
  private isPluginActive = false;
  private shortcuts: Shortcuts = DEFAULT_SHORTCUTS;

  start(): void {
    loadSettings()
      .then((settings) => {
        this.render(settings);
      })
      .catch(this.showError);
    watchSettings(({ isPluginActive }) => {
      this.renderPluginStatus(isPluginActive);
    });

    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.save().catch(this.showError);
    });
    this.testButton.addEventListener('click', () => {
      this.testConnection().catch(this.showError);
    });
    this.toggleButton.addEventListener('click', () => {
      this.setPluginActive(!this.isPluginActive).catch(this.showError);
    });
    document.addEventListener('keydown', (event) => {
      const action = matchShortcut(event, this.shortcuts);
      if (action === undefined) return;
      event.preventDefault();
      this.runShortcut(action).catch(this.showError);
    });
  }

  private render(settings: Settings): void {
    this.language.replaceChildren(...createLanguageOptions(settings.targetLanguage));
    this.apiUrl.value = settings.apiUrl;
    this.apiKey.value = settings.apiKey;
    this.shortcuts = settings.shortcuts;
    for (const action of SHORTCUT_ACTIONS) {
      this.shortcutInput(action).value = settings.shortcuts[action];
    }
    this.renderPluginStatus(settings.isPluginActive);
  }

  private renderPluginStatus(isPluginActive: boolean): void {
    this.isPluginActive = isPluginActive;
    this.toggleButton.textContent = `Plugin Status: ${isPluginActive ? 'Active' : 'Inactive'}`;
    this.toggleButton.setAttribute('aria-pressed', String(isPluginActive));
  }

  private shortcutInput(action: ShortcutAction): HTMLInputElement {
    return getElement(SHORTCUT_INPUT_IDS[action], HTMLInputElement);
  }

  private readShortcut(action: ShortcutAction): string {
    return parseShortcutKey(this.shortcutInput(action).value, DEFAULT_SHORTCUTS[action]);
  }

  /** Returns the trimmed credentials, or `undefined` after reporting what is wrong. */
  private readCredentials(): Pick<Settings, 'apiUrl' | 'apiKey'> | undefined {
    const apiUrl = this.apiUrl.value.trim();
    const apiKey = this.apiKey.value.trim();
    if (apiUrl === '' || apiKey === '') {
      this.showStatus('Please fill in both API URL and API Key fields.', 'error');
      return undefined;
    }
    if (!isValidApiUrl(apiUrl)) {
      this.showStatus('The API URL must be a valid HTTPS address.', 'error');
      return undefined;
    }
    return { apiUrl, apiKey };
  }

  private async save(): Promise<void> {
    const credentials = this.readCredentials();
    if (credentials === undefined) return;

    const shortcuts: Shortcuts = {
      activate: this.readShortcut('activate'),
      deactivate: this.readShortcut('deactivate'),
      testConnection: this.readShortcut('testConnection'),
      toggle: this.readShortcut('toggle'),
    };
    await saveSettings({
      ...credentials,
      targetLanguage: parseLanguageCode(this.language.value),
      shortcuts,
    });
    this.shortcuts = shortcuts;
    this.showStatus('Settings saved successfully.', 'success');
  }

  private async testConnection(): Promise<void> {
    const credentials = this.readCredentials();
    if (credentials === undefined) return;

    this.testButton.disabled = true;
    this.showStatus('Testing connection...', 'success');
    try {
      await requestConnectionTest(credentials.apiUrl, credentials.apiKey);
      this.showStatus('Connection successful!', 'success');
    } catch (error) {
      this.showStatus(`Connection failed: ${toErrorMessage(error)}`, 'error');
    } finally {
      this.testButton.disabled = false;
    }
  }

  private async setPluginActive(isPluginActive: boolean): Promise<void> {
    await saveSettings({ isPluginActive });
    this.renderPluginStatus(isPluginActive);
  }

  private runShortcut(action: ShortcutAction): Promise<void> {
    if (action === 'testConnection') return this.testConnection();
    return this.setPluginActive(action === 'toggle' ? !this.isPluginActive : action === 'activate');
  }

  private showStatus(message: string, kind: 'success' | 'error'): void {
    this.status.textContent = message;
    this.status.classList.toggle('status--error', kind === 'error');
  }

  private readonly showError = (error: unknown): void => {
    this.showStatus(`Error: ${toErrorMessage(error)}`, 'error');
  };
}

export function startSettingsForm(): void {
  new SettingsForm().start();
}
