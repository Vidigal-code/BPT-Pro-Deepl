export const DEFAULT_API_URL = 'https://api-free.deepl.com/v2/translate';

export const RATE_LIMIT = { maxRequests: 8, windowMs: 60_000 } as const;

export const REQUEST_TIMEOUT_MS = 15_000;

export const CONNECTION_TEST_SAMPLE = { text: 'Hello, world!', targetLanguage: 'ES' } as const;

export const TRANSLATION_POPUP_TIMEOUT_MS = 15_000;

export const BANNER_TIMEOUT_MS = { success: 5_000, error: 8_000 } as const;

export const DRAG_VIEWPORT_MARGIN_PX = 10;

export const MAX_TEST_HISTORY_ENTRIES = 50;
