import { BANNER_TIMEOUT_MS } from '../../shared/config';
import { createElement } from '../../shared/dom';
import { UI_ROOT_CLASS } from './root';

export interface BannerOptions {
  readonly kind: 'success' | 'error';
  readonly action?: { readonly label: string; readonly onClick: () => void };
}

/** Shows a self-dismissing notification bar at the top of the page. */
export function showBanner(message: string, { kind, action }: BannerOptions): HTMLElement {
  const banner = createElement(
    'div',
    { className: `${UI_ROOT_CLASS} bpt-banner bpt-banner--${kind}` },
    [createElement('span', { text: message })],
  );
  banner.setAttribute('role', kind === 'error' ? 'alert' : 'status');

  if (action !== undefined) {
    const actionButton = createElement('button', {
      className: 'bpt-banner__action',
      text: action.label,
    });
    actionButton.type = 'button';
    actionButton.addEventListener('click', action.onClick);
    banner.append(actionButton);
  }

  const closeButton = createElement('button', { className: 'bpt-banner__close', text: '×' });
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close notification');
  banner.append(closeButton);

  const timer = setTimeout(() => {
    banner.remove();
  }, BANNER_TIMEOUT_MS[kind]);
  closeButton.addEventListener('click', () => {
    clearTimeout(timer);
    banner.remove();
  });

  document.body.append(banner);
  return banner;
}
