export const LANGUAGES = {
  BG: 'Bulgarian',
  CS: 'Czech',
  DA: 'Danish',
  DE: 'German',
  EL: 'Greek',
  EN: 'English',
  ES: 'Spanish',
  ET: 'Estonian',
  FI: 'Finnish',
  FR: 'French',
  HU: 'Hungarian',
  ID: 'Indonesian',
  IT: 'Italian',
  JA: 'Japanese',
  KO: 'Korean',
  LT: 'Lithuanian',
  LV: 'Latvian',
  NL: 'Dutch',
  PL: 'Polish',
  PT: 'Portuguese',
  RO: 'Romanian',
  RU: 'Russian',
  SK: 'Slovak',
  SL: 'Slovenian',
  SV: 'Swedish',
  TR: 'Turkish',
  UK: 'Ukrainian',
  ZH: 'Chinese',
} as const;

export type LanguageCode = keyof typeof LANGUAGES;

export const DEFAULT_LANGUAGE: LanguageCode = 'EN';

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && Object.hasOwn(LANGUAGES, value);
}

/** Accepts codes in any letter case and falls back to the default language. */
export function parseLanguageCode(value: unknown): LanguageCode {
  const code = typeof value === 'string' ? value.toUpperCase() : value;
  return isLanguageCode(code) ? code : DEFAULT_LANGUAGE;
}

export function createLanguageOptions(selected: LanguageCode): HTMLOptionElement[] {
  return Object.entries(LANGUAGES).map(
    ([code, name]) => new Option(name, code, code === selected, code === selected),
  );
}
