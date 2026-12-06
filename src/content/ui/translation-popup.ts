import { TRANSLATION_POPUP_TIMEOUT_MS } from '../../shared/config';
import { createElement } from '../../shared/dom';
import { toErrorMessage } from '../../shared/errors';
import {
  createLanguageOptions,
  parseLanguageCode,
  type LanguageCode,
} from '../../shared/languages';
import { makeDraggable } from './draggable';
import { UI_ROOT_CLASS } from './root';

export interface TranslationPopupOptions {
  readonly translatedText: string;
  readonly targetLanguage: LanguageCode;
  /** Resolves with the text translated into the newly selected language. */
  readonly onLanguageChange: (language: LanguageCode) => Promise<string>;
}

export interface TranslationPopup {
  close(): void;
}

/**
 * Shows the translation in a draggable dialog that closes itself after a
 * period without interaction.
 */
export function showTranslationPopup(options: TranslationPopupOptions): TranslationPopup {
  const lifecycle = new AbortController();
  const { signal } = lifecycle;

  const languageSelect = createElement(
    'select',
    { className: 'bpt-popup__language' },
    createLanguageOptions(options.targetLanguage),
  );
  languageSelect.setAttribute('aria-label', 'Target language');

  const closeButton = createElement('button', { className: 'bpt-popup__close', text: '×' });
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close translation');

  const translation = createElement('p', {
    className: 'bpt-popup__text',
    text: options.translatedText,
  });
  translation.setAttribute('aria-live', 'polite');

  const popup = createElement('div', { className: `${UI_ROOT_CLASS} bpt-popup` }, [
    createElement('div', { className: 'bpt-popup__header' }, [languageSelect, closeButton]),
    translation,
  ]);
  popup.setAttribute('role', 'dialog');
  popup.setAttribute('aria-label', 'Translation');

  const close = (): void => {
    lifecycle.abort();
    clearTimeout(closeTimer);
    popup.remove();
  };
  let closeTimer = setTimeout(close, TRANSLATION_POPUP_TIMEOUT_MS);

  languageSelect.addEventListener(
    'change',
    () => {
      options
        .onLanguageChange(parseLanguageCode(languageSelect.value))
        .then((translatedText) => {
          translation.textContent = translatedText;
          clearTimeout(closeTimer);
          closeTimer = setTimeout(close, TRANSLATION_POPUP_TIMEOUT_MS);
        })
        .catch((error: unknown) => {
          translation.textContent = `Translation error: ${toErrorMessage(error)}`;
        });
    },
    { signal },
  );
  closeButton.addEventListener('click', close, { signal });
  makeDraggable(popup, signal);

  document.body.append(popup);
  return { close };
}
