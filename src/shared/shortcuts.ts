export const SHORTCUT_ACTIONS = ['activate', 'deactivate', 'testConnection', 'toggle'] as const;

export type ShortcutAction = (typeof SHORTCUT_ACTIONS)[number];

export type Shortcuts = Readonly<Record<ShortcutAction, string>>;

export const DEFAULT_SHORTCUTS: Shortcuts = {
  activate: 'A',
  deactivate: 'K',
  testConnection: 'T',
  toggle: 'G',
};

const SHORTCUT_KEY_PATTERN = /^[A-Z0-9]$/;
const KEY_CODE_PREFIX = /^(?:Key|Digit)/;

export function parseShortcutKey(value: unknown, fallback: string): string {
  const key = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return SHORTCUT_KEY_PATTERN.test(key) ? key : fallback;
}

export function parseShortcuts(value: unknown): Shortcuts {
  const stored: Partial<Record<ShortcutAction, unknown>> =
    typeof value === 'object' && value !== null ? value : {};
  return {
    activate: parseShortcutKey(stored.activate, DEFAULT_SHORTCUTS.activate),
    deactivate: parseShortcutKey(stored.deactivate, DEFAULT_SHORTCUTS.deactivate),
    testConnection: parseShortcutKey(stored.testConnection, DEFAULT_SHORTCUTS.testConnection),
    toggle: parseShortcutKey(stored.toggle, DEFAULT_SHORTCUTS.toggle),
  };
}

/**
 * Resolves the action bound to an `Alt + key` press. The physical key code is used
 * because `event.key` changes when Alt is held on some keyboard layouts.
 */
export function matchShortcut(
  event: Pick<KeyboardEvent, 'altKey' | 'code'>,
  shortcuts: Shortcuts,
): ShortcutAction | undefined {
  if (!event.altKey) return undefined;
  const key = event.code.replace(KEY_CODE_PREFIX, '');
  return SHORTCUT_ACTIONS.find((action) => shortcuts[action] === key);
}
