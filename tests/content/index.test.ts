import { expect, it, vi } from 'vitest';
import { installChromeFake } from '../support/chrome-fake';

it('starts translating selections as soon as the content script loads', async () => {
  const chromeFake = installChromeFake({ isPluginActive: true });
  chromeFake.sendMessage.mockResolvedValue({ ok: true, translatedText: 'Olá' });
  await import('../../src/content/index');
  await new Promise((resolve) => setTimeout(resolve));

  document.body.textContent = 'Hello';
  globalThis.getSelection()?.selectAllChildren(document.body);
  document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));

  await vi.waitFor(() => {
    expect(document.querySelector('.bpt-popup__text')?.textContent).toBe('Olá');
  });
});
