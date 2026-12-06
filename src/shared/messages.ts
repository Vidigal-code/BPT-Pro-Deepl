import { isLanguageCode, type LanguageCode } from './languages';

export interface TranslateRequest {
  readonly action: 'translate';
  readonly text: string;
  readonly targetLanguage: LanguageCode;
}

export interface TestConnectionRequest {
  readonly action: 'testConnection';
  readonly apiUrl: string;
  readonly apiKey: string;
}

export type BackgroundRequest = TranslateRequest | TestConnectionRequest;

export type BackgroundResponse =
  | { readonly ok: true; readonly translatedText: string }
  | { readonly ok: false; readonly message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isBackgroundRequest(value: unknown): value is BackgroundRequest {
  if (!isRecord(value)) return false;
  if (value.action === 'translate') {
    return typeof value.text === 'string' && isLanguageCode(value.targetLanguage);
  }
  if (value.action === 'testConnection') {
    return typeof value.apiUrl === 'string' && typeof value.apiKey === 'string';
  }
  return false;
}

function isBackgroundResponse(value: unknown): value is BackgroundResponse {
  if (!isRecord(value)) return false;
  return value.ok === true
    ? typeof value.translatedText === 'string'
    : value.ok === false && typeof value.message === 'string';
}

async function sendRequest(request: BackgroundRequest): Promise<string> {
  const response: unknown = await chrome.runtime.sendMessage(request);
  if (!isBackgroundResponse(response)) {
    throw new Error('Unexpected response from the extension background.');
  }
  if (!response.ok) {
    throw new Error(response.message);
  }
  return response.translatedText;
}

/** Translates `text` with the stored API settings. Rejects with a user-facing message. */
export function requestTranslation(text: string, targetLanguage: LanguageCode): Promise<string> {
  return sendRequest({ action: 'translate', text, targetLanguage });
}

/** Resolves when the given API endpoint and key can translate a sample text. */
export async function requestConnectionTest(apiUrl: string, apiKey: string): Promise<void> {
  await sendRequest({ action: 'testConnection', apiUrl, apiKey });
}
