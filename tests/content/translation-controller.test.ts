import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TranslationController } from '../../src/content/translation-controller';
import { installChromeFake, type ChromeFake } from '../support/chrome-fake';

/** Lets the pending storage and messaging promises settle. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
}

function selectText(text: string): HTMLElement {
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  document.body.append(paragraph);
  globalThis.getSelection()?.selectAllChildren(paragraph);
  document.dispatchEvent(new Event('selectionchange'));
  return paragraph;
}

function releaseMouseOn(target: Element): void {
  target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
}

function pressAlt(code: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { altKey: true, code, cancelable: true });
  document.dispatchEvent(event);
  return event;
}

function bannerText(): string | undefined {
  return document.querySelector('.bpt-banner span')?.textContent;
}

function popupText(): string | undefined {
  return document.querySelector('.bpt-popup__text')?.textContent;
}

describe('TranslationController', () => {
  let chromeFake: ChromeFake;
  let controller: TranslationController;

  async function startController(stored: Record<string, unknown>): Promise<void> {
    chromeFake = installChromeFake(stored);
    chromeFake.sendMessage.mockResolvedValue({ ok: true, translatedText: 'Olá, mundo' });
    controller = new TranslationController();
    controller.start();
    await settle();
  }

  beforeEach(async () => {
    document.body.replaceChildren();
    globalThis.getSelection()?.removeAllRanges();
    await startController({ isPluginActive: true, targetLanguage: 'PT' });
  });

  afterEach(() => {
    controller.stop();
  });

  describe('text selection', () => {
    it('translates the selected text and shows the result', async () => {
      releaseMouseOn(selectText('  Hello, world  '));
      await settle();

      expect(chromeFake.sendMessage).toHaveBeenCalledWith({
        action: 'translate',
        text: 'Hello, world',
        targetLanguage: 'PT',
      });
      expect(popupText()).toBe('Olá, mundo');
    });

    it('does nothing while the plugin is inactive', async () => {
      controller.stop();
      await startController({ isPluginActive: false });

      releaseMouseOn(selectText('Hello'));
      await settle();

      expect(chromeFake.sendMessage).not.toHaveBeenCalled();
    });

    it('does nothing when no text is selected', async () => {
      releaseMouseOn(document.body);
      await settle();

      expect(chromeFake.sendMessage).not.toHaveBeenCalled();
    });

    it('translates a selection only once', async () => {
      const paragraph = selectText('Hello');

      releaseMouseOn(paragraph);
      releaseMouseOn(paragraph);
      await settle();

      expect(chromeFake.sendMessage).toHaveBeenCalledTimes(1);
    });

    it('replaces the previous popup when a new selection is translated', async () => {
      releaseMouseOn(selectText('Hello'));
      await settle();
      releaseMouseOn(selectText('World'));
      await settle();

      expect(document.querySelectorAll('.bpt-popup')).toHaveLength(1);
    });

    it('ignores selections made inside the extension UI', async () => {
      releaseMouseOn(selectText('Hello'));
      await settle();
      const translation = document.querySelector('.bpt-popup__text');
      if (translation === null) throw new Error('popup not shown');

      globalThis.getSelection()?.selectAllChildren(translation);
      document.dispatchEvent(new Event('selectionchange'));
      releaseMouseOn(translation);
      await settle();

      expect(chromeFake.sendMessage).toHaveBeenCalledTimes(1);
    });

    it('follows changes made to the settings', async () => {
      await chrome.storage.local.set({ targetLanguage: 'DE' });
      await settle();

      releaseMouseOn(selectText('Hello'));
      await settle();

      expect(chromeFake.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({ targetLanguage: 'DE' }),
      );
    });

    it('retranslates and remembers the language chosen in the popup', async () => {
      releaseMouseOn(selectText('Hello'));
      await settle();
      chromeFake.sendMessage.mockResolvedValue({ ok: true, translatedText: 'Hallo' });
      const select = document.querySelector<HTMLSelectElement>('.bpt-popup__language');
      if (select === null) throw new Error('popup not shown');

      select.value = 'DE';
      select.dispatchEvent(new Event('change'));
      await settle();

      expect(chromeFake.sendMessage).toHaveBeenLastCalledWith({
        action: 'translate',
        text: 'Hello',
        targetLanguage: 'DE',
      });
      expect(popupText()).toBe('Hallo');
      expect(chromeFake.local.targetLanguage).toBe('DE');
    });

    it('reports translation failures', async () => {
      chromeFake.sendMessage.mockResolvedValue({ ok: false, message: 'Rate limit exceeded.' });

      releaseMouseOn(selectText('Hello'));
      await settle();

      expect(bannerText()).toBe('Error: Rate limit exceeded.');
      expect(document.querySelector('.bpt-banner__action')).toBeNull();
    });

    it('asks for a page refresh when the extension was reloaded', async () => {
      chromeFake.sendMessage.mockRejectedValue(new Error('Extension context invalidated.'));

      releaseMouseOn(selectText('Hello'));
      await settle();

      expect(bannerText()).toContain('Please refresh the page');
      expect(document.querySelector('.bpt-banner__action')?.textContent).toBe('Refresh');
    });
  });

  describe('keyboard shortcuts', () => {
    it('deactivates the plugin with Alt+K', async () => {
      const event = pressAlt('KeyK');
      await settle();

      expect(event.defaultPrevented).toBe(true);
      expect(chromeFake.local.isPluginActive).toBe(false);
      expect(bannerText()).toBe('Plugin Deactivated');
    });

    it('activates the plugin with Alt+A', async () => {
      await chrome.storage.local.set({ isPluginActive: false });
      await settle();

      pressAlt('KeyA');
      await settle();

      expect(chromeFake.local.isPluginActive).toBe(true);
      expect(bannerText()).toBe('Plugin Activated');
    });

    it('toggles the plugin with Alt+G', async () => {
      pressAlt('KeyG');
      await settle();
      expect(chromeFake.local.isPluginActive).toBe(false);

      pressAlt('KeyG');
      await settle();
      expect(chromeFake.local.isPluginActive).toBe(true);
    });

    it('opens the API test manager with Alt+T', async () => {
      pressAlt('KeyT');
      await settle();

      expect(document.querySelector('.bpt-api-test')).not.toBeNull();
    });

    it('uses the shortcuts configured by the user', async () => {
      await chrome.storage.local.set({ shortcuts: { deactivate: 'X' } });
      await settle();

      pressAlt('KeyX');
      await settle();

      expect(chromeFake.local.isPluginActive).toBe(false);
    });

    it('leaves unrelated key presses alone', async () => {
      const event = pressAlt('KeyZ');
      await settle();

      expect(event.defaultPrevented).toBe(false);
      expect(document.querySelector('.bpt-banner')).toBeNull();
    });
  });

  it('stops reacting to the page once stopped', async () => {
    controller.stop();

    releaseMouseOn(selectText('Hello'));
    pressAlt('KeyK');
    await settle();

    expect(chromeFake.sendMessage).not.toHaveBeenCalled();
    expect(chromeFake.local.isPluginActive).toBe(true);
  });
});
