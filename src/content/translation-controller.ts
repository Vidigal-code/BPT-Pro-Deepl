import { toErrorMessage } from '../shared/errors';
import type { LanguageCode } from '../shared/languages';
import { requestTranslation } from '../shared/messages';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  watchSettings,
  type Settings,
} from '../shared/settings';
import { matchShortcut, type ShortcutAction } from '../shared/shortcuts';
import { openApiTestPopup } from './api-test/api-test-popup';
import { showBanner } from './ui/banner';
import { isInsideExtensionUi } from './ui/root';
import { showTranslationPopup, type TranslationPopup } from './ui/translation-popup';

/** Chrome reports these when the extension was reloaded while the page stayed open. */
const STALE_EXTENSION_ERRORS = ['Extension context invalidated', 'Could not establish connection'];

/**
 * Connects page events to the extension: translates the selected text while
 * the plugin is active and reacts to the keyboard shortcuts.
 */
export class TranslationController {
  private settings: Settings = DEFAULT_SETTINGS;
  private isSelectionHandled = false;
  private popup: TranslationPopup | undefined;
  private readonly lifecycle = new AbortController();

  start(): void {
    const { signal } = this.lifecycle;
    const applySettings = (settings: Settings): void => {
      this.settings = settings;
    };
    loadSettings().then(applySettings).catch(this.handleError);
    watchSettings(applySettings);

    document.addEventListener(
      'selectionchange',
      () => {
        this.isSelectionHandled = false;
      },
      { signal },
    );
    document.addEventListener(
      'mouseup',
      (event) => {
        this.translateSelection(event.target).catch(this.handleError);
      },
      { signal },
    );
    document.addEventListener(
      'keydown',
      (event) => {
        const action = matchShortcut(event, this.settings.shortcuts);
        if (action === undefined) return;
        event.preventDefault();
        this.runShortcut(action).catch(this.handleError);
      },
      { signal },
    );
  }

  /** Detaches the controller from the page. */
  stop(): void {
    this.lifecycle.abort();
    this.popup?.close();
  }

  private async translateSelection(target: EventTarget | null): Promise<void> {
    if (!this.settings.isPluginActive || this.isSelectionHandled) return;
    if (isInsideExtensionUi(target)) return;
    const text = globalThis.getSelection()?.toString().trim() ?? '';
    if (text === '') return;

    this.isSelectionHandled = true;
    const targetLanguage = this.settings.targetLanguage;
    const translatedText = await requestTranslation(text, targetLanguage);

    this.popup?.close();
    this.popup = showTranslationPopup({
      translatedText,
      targetLanguage,
      onLanguageChange: (language) => this.retranslate(text, language),
    });
  }

  private async retranslate(text: string, targetLanguage: LanguageCode): Promise<string> {
    await saveSettings({ targetLanguage });
    return requestTranslation(text, targetLanguage);
  }

  private async runShortcut(action: ShortcutAction): Promise<void> {
    if (action === 'testConnection') {
      await openApiTestPopup();
      return;
    }
    const isPluginActive =
      action === 'toggle' ? !this.settings.isPluginActive : action === 'activate';
    this.settings = { ...this.settings, isPluginActive };
    await saveSettings({ isPluginActive });
    showBanner(`Plugin ${isPluginActive ? 'Activated' : 'Deactivated'}`, { kind: 'success' });
  }

  private readonly handleError = (error: unknown): void => {
    const message = toErrorMessage(error);
    if (STALE_EXTENSION_ERRORS.some((staleError) => message.includes(staleError))) {
      showBanner(
        'The extension has been updated or reloaded. Please refresh the page to continue using it.',
        {
          kind: 'error',
          action: {
            label: 'Refresh',
            onClick: () => {
              globalThis.location.reload();
            },
          },
        },
      );
      return;
    }
    showBanner(`Error: ${message}`, { kind: 'error' });
  };
}
