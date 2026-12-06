import { describe, expect, it } from 'vitest';
import {
  createLanguageOptions,
  isLanguageCode,
  parseLanguageCode,
} from '../../src/shared/languages';

describe('language codes', () => {
  it('recognises supported codes only', () => {
    expect(isLanguageCode('PT')).toBe(true);
    expect(isLanguageCode('pt')).toBe(false);
    expect(isLanguageCode('toString')).toBe(false);
    expect(isLanguageCode(42)).toBe(false);
  });

  it('normalises the letter case of stored codes', () => {
    expect(parseLanguageCode('pt')).toBe('PT');
  });

  it('falls back to English for unknown values', () => {
    expect(parseLanguageCode('XX')).toBe('EN');
    expect(parseLanguageCode(undefined)).toBe('EN');
  });
});

describe('createLanguageOptions', () => {
  it('lists every language and selects the requested one', () => {
    const options = createLanguageOptions('DE');

    expect(options).toHaveLength(28);
    expect(options.filter((option) => option.selected).map((option) => option.value)).toEqual([
      'DE',
    ]);
    expect(options.find((option) => option.value === 'CS')?.textContent).toBe('Czech');
  });
});
