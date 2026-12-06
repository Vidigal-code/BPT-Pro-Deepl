import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showTranslationPopup } from '../../src/content/ui/translation-popup';
import type { LanguageCode } from '../../src/shared/languages';

function selectLanguage(code: LanguageCode): void {
  const select = document.querySelector<HTMLSelectElement>('.bpt-popup__language');
  if (select === null) throw new Error('language selector not found');
  select.value = code;
  select.dispatchEvent(new Event('change'));
}

function translationText(): string | undefined {
  return document.querySelector('.bpt-popup__text')?.textContent;
}

describe('showTranslationPopup', () => {
  let onLanguageChange: ReturnType<typeof vi.fn<(language: LanguageCode) => Promise<string>>>;

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.replaceChildren();
    onLanguageChange = vi.fn<(language: LanguageCode) => Promise<string>>();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function open() {
    return showTranslationPopup({ translatedText: 'Olá', targetLanguage: 'PT', onLanguageChange });
  }

  it('shows the translation with the current language selected', () => {
    open();

    expect(translationText()).toBe('Olá');
    expect(document.querySelector<HTMLSelectElement>('.bpt-popup__language')?.value).toBe('PT');
  });

  it('renders the translation as plain text', () => {
    showTranslationPopup({
      translatedText: '<img src=x onerror=alert(1)>',
      targetLanguage: 'PT',
      onLanguageChange,
    });

    expect(document.querySelector('.bpt-popup img')).toBeNull();
    expect(translationText()).toBe('<img src=x onerror=alert(1)>');
  });

  it('closes itself after 15 seconds', () => {
    open();

    vi.advanceTimersByTime(15_000);

    expect(document.querySelector('.bpt-popup')).toBeNull();
  });

  it('closes on demand', () => {
    open();

    document.querySelector<HTMLButtonElement>('.bpt-popup__close')?.click();

    expect(document.querySelector('.bpt-popup')).toBeNull();
  });

  it('exposes a handle to close it', () => {
    open().close();

    expect(document.querySelector('.bpt-popup')).toBeNull();
  });

  it('retranslates when another language is chosen and restarts the countdown', async () => {
    onLanguageChange.mockResolvedValue('Hallo');
    open();
    vi.advanceTimersByTime(10_000);

    selectLanguage('DE');
    await vi.advanceTimersByTimeAsync(0);

    expect(onLanguageChange).toHaveBeenCalledWith('DE');
    expect(translationText()).toBe('Hallo');
    vi.advanceTimersByTime(10_000);
    expect(document.querySelector('.bpt-popup')).not.toBeNull();
    vi.advanceTimersByTime(5_000);
    expect(document.querySelector('.bpt-popup')).toBeNull();
  });

  it('shows why a retranslation failed', async () => {
    onLanguageChange.mockRejectedValue(new Error('Rate limit exceeded.'));
    open();

    selectLanguage('DE');
    await vi.advanceTimersByTimeAsync(0);

    expect(translationText()).toBe('Translation error: Rate limit exceeded.');
  });
});
