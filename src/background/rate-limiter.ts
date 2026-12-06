export interface RateLimitOptions {
  readonly maxRequests: number;
  readonly windowMs: number;
}

export type RateLimitDecision =
  { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSeconds: number };

export interface TimestampStore {
  read(): Promise<number[]>;
  write(timestamps: readonly number[]): Promise<void>;
}

const MS_PER_SECOND = 1_000;
const STORAGE_KEY = 'requestTimestamps';

/**
 * Keeps the timestamps in session storage because the service worker is
 * terminated when idle, which would otherwise reset the window.
 */
export const sessionTimestampStore: TimestampStore = {
  async read() {
    const stored = await chrome.storage.session.get(STORAGE_KEY);
    const timestamps: unknown = stored[STORAGE_KEY];
    return Array.isArray(timestamps)
      ? timestamps.filter((timestamp) => typeof timestamp === 'number')
      : [];
  },
  async write(timestamps) {
    await chrome.storage.session.set({ [STORAGE_KEY]: timestamps });
  },
};

/** Sliding-window limiter: at most `maxRequests` acquisitions per `windowMs`. */
export class RateLimiter {
  constructor(
    private readonly store: TimestampStore,
    private readonly options: RateLimitOptions,
    private readonly now: () => number = Date.now,
  ) {}

  async tryAcquire(): Promise<RateLimitDecision> {
    const { maxRequests, windowMs } = this.options;
    const now = this.now();
    const recent = (await this.store.read()).filter((timestamp) => now - timestamp < windowMs);
    const oldest = recent[0];

    if (recent.length >= maxRequests && oldest !== undefined) {
      const retryAfterSeconds = Math.ceil((windowMs - (now - oldest)) / MS_PER_SECOND);
      return { allowed: false, retryAfterSeconds };
    }

    await this.store.write([...recent, now]);
    return { allowed: true };
  }
}
