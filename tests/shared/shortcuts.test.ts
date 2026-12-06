import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHORTCUTS,
  matchShortcut,
  parseShortcutKey,
  parseShortcuts,
} from '../../src/shared/shortcuts';

describe('parseShortcutKey', () => {
  it('upper-cases a single letter or digit', () => {
    expect(parseShortcutKey('q', 'A')).toBe('Q');
    expect(parseShortcutKey(' 7 ', 'A')).toBe('7');
  });

  it.each(['', 'ab', '#', 5, null])('uses the fallback for %j', (value) => {
    expect(parseShortcutKey(value, 'A')).toBe('A');
  });
});

describe('parseShortcuts', () => {
  it('keeps valid keys and restores defaults for the rest', () => {
    expect(parseShortcuts({ activate: 'x', toggle: '??' })).toEqual({
      activate: 'X',
      deactivate: 'K',
      testConnection: 'T',
      toggle: 'G',
    });
  });

  it('returns the defaults when nothing usable is stored', () => {
    expect(parseShortcuts(undefined)).toEqual(DEFAULT_SHORTCUTS);
    expect(parseShortcuts('A')).toEqual(DEFAULT_SHORTCUTS);
  });
});

describe('matchShortcut', () => {
  it('resolves the action bound to Alt + key', () => {
    expect(matchShortcut({ altKey: true, code: 'KeyK' }, DEFAULT_SHORTCUTS)).toBe('deactivate');
    expect(
      matchShortcut({ altKey: true, code: 'Digit1' }, { ...DEFAULT_SHORTCUTS, toggle: '1' }),
    ).toBe('toggle');
  });

  it('ignores presses without Alt and unbound keys', () => {
    expect(matchShortcut({ altKey: false, code: 'KeyA' }, DEFAULT_SHORTCUTS)).toBeUndefined();
    expect(matchShortcut({ altKey: true, code: 'KeyZ' }, DEFAULT_SHORTCUTS)).toBeUndefined();
  });
});
