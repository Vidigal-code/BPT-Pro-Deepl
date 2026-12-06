import { CONNECTION_TEST_SAMPLE } from '../shared/config';
import { toErrorMessage } from '../shared/errors';
import type { BackgroundRequest, BackgroundResponse } from '../shared/messages';
import { isValidApiUrl, type Settings } from '../shared/settings';
import type { TranslateFn, TranslationParams } from './deepl-client';
import type { RateLimiter } from './rate-limiter';

export interface RequestHandlerDependencies {
  readonly rateLimiter: Pick<RateLimiter, 'tryAcquire'>;
  readonly loadSettings: () => Promise<Settings>;
  readonly translate: TranslateFn;
}

export type RequestHandler = (request: BackgroundRequest) => Promise<BackgroundResponse>;

async function toTranslationParams(
  request: BackgroundRequest,
  loadSettings: () => Promise<Settings>,
): Promise<TranslationParams> {
  if (request.action === 'testConnection') {
    return { apiUrl: request.apiUrl, apiKey: request.apiKey, ...CONNECTION_TEST_SAMPLE };
  }
  const { apiUrl, apiKey } = await loadSettings();
  return { apiUrl, apiKey, text: request.text, targetLanguage: request.targetLanguage };
}

function assertUsable(params: TranslationParams): void {
  if (params.apiUrl === '' || params.apiKey === '') {
    throw new Error('Please configure the API URL and API Key in the settings.');
  }
  if (!isValidApiUrl(params.apiUrl)) {
    throw new Error('The API URL must be a valid HTTPS address.');
  }
}

/**
 * Builds the single entry point for requests coming from the content script and
 * the popup. It never rejects: every failure becomes an `ok: false` response
 * carrying a message that is safe to show to the user.
 */
export function createRequestHandler({
  rateLimiter,
  loadSettings,
  translate,
}: RequestHandlerDependencies): RequestHandler {
  return async (request) => {
    try {
      const params = await toTranslationParams(request, loadSettings);
      assertUsable(params);

      const decision = await rateLimiter.tryAcquire();
      if (!decision.allowed) {
        const seconds = String(decision.retryAfterSeconds);
        return {
          ok: false,
          message: `Rate limit exceeded. Please wait ${seconds} seconds and try again.`,
        };
      }

      return { ok: true, translatedText: await translate(params) };
    } catch (error) {
      const message = toErrorMessage(error);
      console.error(`Request "${request.action}" failed: ${message}`);
      return { ok: false, message };
    }
  };
}
