import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showBanner } from '../../src/content/ui/banner';
import { isInsideExtensionUi } from '../../src/content/ui/root';

describe('showBanner', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.replaceChildren();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('announces a success message and dismisses itself', () => {
    const banner = showBanner('Plugin Activated', { kind: 'success' });

    expect(banner.textContent).toContain('Plugin Activated');
    expect(banner.getAttribute('role')).toBe('status');
    expect(isInsideExtensionUi(banner.querySelector('span'))).toBe(true);

    vi.advanceTimersByTime(5_000);
    expect(banner.isConnected).toBe(false);
  });

  it('keeps errors on screen for longer and marks them as alerts', () => {
    const banner = showBanner('Error: boom', { kind: 'error' });

    expect(banner.getAttribute('role')).toBe('alert');
    vi.advanceTimersByTime(5_000);
    expect(banner.isConnected).toBe(true);
    vi.advanceTimersByTime(3_000);
    expect(banner.isConnected).toBe(false);
  });

  it('can be closed by the user', () => {
    const banner = showBanner('Plugin Activated', { kind: 'success' });

    banner.querySelector<HTMLButtonElement>('[aria-label="Close notification"]')?.click();

    expect(banner.isConnected).toBe(false);
  });

  it('runs the optional action', () => {
    const onClick = vi.fn();
    const banner = showBanner('Reload needed', {
      kind: 'error',
      action: { label: 'Refresh', onClick },
    });

    banner.querySelector<HTMLButtonElement>('.bpt-banner__action')?.click();

    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('isInsideExtensionUi', () => {
  it('is false for page content', () => {
    expect(isInsideExtensionUi(document.body)).toBe(false);
    expect(isInsideExtensionUi(null)).toBe(false);
  });
});
