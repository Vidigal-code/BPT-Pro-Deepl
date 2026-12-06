/** Marks every element the extension injects into a page. */
export const UI_ROOT_CLASS = 'bpt-root';

export function isInsideExtensionUi(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(`.${UI_ROOT_CLASS}`) !== null;
}
