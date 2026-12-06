import { DRAG_VIEWPORT_MARGIN_PX } from '../../shared/config';

const INTERACTIVE_SELECTOR = 'button, input, select, textarea, a';

function clampToViewport(position: number, size: number, viewportSize: number): number {
  const max = viewportSize - size - DRAG_VIEWPORT_MARGIN_PX;
  return Math.max(DRAG_VIEWPORT_MARGIN_PX, Math.min(position, max));
}

/**
 * Lets the user drag `element` around the viewport, except when the gesture
 * starts on an interactive control. Abort `signal` to remove every listener.
 */
export function makeDraggable(element: HTMLElement, signal: AbortSignal): void {
  let grabOffset: { readonly x: number; readonly y: number } | undefined;

  element.addEventListener(
    'pointerdown',
    (event) => {
      if (event.target instanceof Element && event.target.closest(INTERACTIVE_SELECTOR)) return;
      const rect = element.getBoundingClientRect();
      grabOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      event.preventDefault();
    },
    { signal },
  );

  globalThis.addEventListener(
    'pointermove',
    (event) => {
      if (grabOffset === undefined) return;
      const { width, height } = element.getBoundingClientRect();
      const left = clampToViewport(event.clientX - grabOffset.x, width, globalThis.innerWidth);
      const top = clampToViewport(event.clientY - grabOffset.y, height, globalThis.innerHeight);
      element.style.left = `${String(left)}px`;
      element.style.top = `${String(top)}px`;
      element.style.transform = 'none';
    },
    { signal },
  );

  globalThis.addEventListener(
    'pointerup',
    () => {
      grabOffset = undefined;
    },
    { signal },
  );
}
