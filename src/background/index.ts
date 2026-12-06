import { RATE_LIMIT } from '../shared/config';
import { isBackgroundRequest } from '../shared/messages';
import { loadSettings } from '../shared/settings';
import { translate } from './deepl-client';
import { RateLimiter, sessionTimestampStore } from './rate-limiter';
import { createRequestHandler } from './request-handler';

const handleRequest = createRequestHandler({
  rateLimiter: new RateLimiter(sessionTimestampStore, RATE_LIMIT),
  loadSettings,
  translate,
});

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isBackgroundRequest(message)) return false;
  handleRequest(message)
    .then(sendResponse)
    .catch((error: unknown) => {
      console.error('Failed to deliver the response:', error);
    });
  // Keeps the message channel open until the asynchronous response is sent.
  return true;
});
