import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDraggable } from '../../src/content/ui/draggable';

function pointer(type: string, clientX: number, clientY: number): MouseEvent {
  return new MouseEvent(type, { clientX, clientY, bubbles: true, cancelable: true });
}

describe('makeDraggable', () => {
  let element: HTMLElement;
  let button: HTMLButtonElement;
  let lifecycle: AbortController;

  beforeEach(() => {
    document.body.replaceChildren();
    element = document.createElement('div');
    button = document.createElement('button');
    element.append(button);
    document.body.append(element);
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 200, 100));
    vi.stubGlobal('innerWidth', 1000);
    vi.stubGlobal('innerHeight', 800);
    lifecycle = new AbortController();
    makeDraggable(element, lifecycle.signal);
  });

  it('follows the pointer keeping the grabbed point under it', () => {
    element.dispatchEvent(pointer('pointerdown', 150, 120));
    globalThis.dispatchEvent(pointer('pointermove', 400, 300));

    expect(element.style.left).toBe('350px');
    expect(element.style.top).toBe('280px');
    expect(element.style.transform).toBe('none');
  });

  it('keeps the element inside the viewport margins', () => {
    element.dispatchEvent(pointer('pointerdown', 150, 120));

    globalThis.dispatchEvent(pointer('pointermove', -500, -500));
    expect([element.style.left, element.style.top]).toEqual(['10px', '10px']);

    globalThis.dispatchEvent(pointer('pointermove', 5000, 5000));
    expect([element.style.left, element.style.top]).toEqual(['790px', '690px']);
  });

  it('stops following once the pointer is released', () => {
    element.dispatchEvent(pointer('pointerdown', 150, 120));
    globalThis.dispatchEvent(pointer('pointerup', 150, 120));
    globalThis.dispatchEvent(pointer('pointermove', 400, 300));

    expect(element.style.left).toBe('');
  });

  it('does not start dragging from interactive controls', () => {
    button.dispatchEvent(pointer('pointerdown', 150, 120));
    globalThis.dispatchEvent(pointer('pointermove', 400, 300));

    expect(element.style.left).toBe('');
  });

  it('stops listening when the signal is aborted', () => {
    lifecycle.abort();
    element.dispatchEvent(pointer('pointerdown', 150, 120));
    globalThis.dispatchEvent(pointer('pointermove', 400, 300));

    expect(element.style.left).toBe('');
  });
});
