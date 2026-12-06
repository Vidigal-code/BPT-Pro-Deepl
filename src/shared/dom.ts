interface ElementOptions {
  readonly className?: string;
  readonly text?: string;
}

export function createElement<K extends keyof HTMLElementTagNameMap>(
  tagName: K,
  { className, text }: ElementOptions = {},
  children: readonly Node[] = [],
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tagName);
  if (className !== undefined) element.className = className;
  if (text !== undefined) element.textContent = text;
  element.append(...children);
  return element;
}
