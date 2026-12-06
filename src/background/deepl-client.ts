import { REQUEST_TIMEOUT_MS } from '../shared/config';

export interface TranslationParams {
  readonly apiUrl: string;
  readonly apiKey: string;
  readonly text: string;
  readonly targetLanguage: string;
}

export type TranslateFn = (params: TranslationParams) => Promise<string>;

const MAX_ERROR_BODY_LENGTH = 300;

function extractTranslatedText(payload: unknown): string {
  const translations: unknown = (payload as { translations?: unknown } | null)?.translations;
  const first: unknown = Array.isArray(translations) ? translations[0] : undefined;
  const text: unknown = (first as { text?: unknown } | null | undefined)?.text;
  if (typeof text !== 'string') {
    throw new TypeError('Invalid response format from the translation API.');
  }
  return text;
}

async function postTranslation(
  params: TranslationParams,
  fetchFn: typeof fetch,
): Promise<Response> {
  try {
    return await fetchFn(params.apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `DeepL-Auth-Key ${params.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: [params.text], target_lang: params.targetLanguage }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('The translation API took too long to respond.', { cause: error });
    }
    throw error;
  }
}

/** Translates a single text through the DeepL `/v2/translate` contract. */
export async function translate(
  params: TranslationParams,
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const response = await postTranslation(params, fetchFn);
  if (!response.ok) {
    const body = (await response.text()).slice(0, MAX_ERROR_BODY_LENGTH);
    throw new Error(`API error (${String(response.status)}): ${body}`);
  }
  return extractTranslatedText(await response.json());
}
