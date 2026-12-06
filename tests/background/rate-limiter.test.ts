import { beforeEach, describe, expect, it } from 'vitest';
import {
  RateLimiter,
  sessionTimestampStore,
  type TimestampStore,
} from '../../src/background/rate-limiter';
import { installChromeFake, type ChromeFake } from '../support/chrome-fake';

function createMemoryStore(): TimestampStore {
  let timestamps: readonly number[] = [];
  return {
    read: () => Promise.resolve([...timestamps]),
    write: (next) => {
      timestamps = next;
      return Promise.resolve();
    },
  };
}

describe('RateLimiter', () => {
  const options = { maxRequests: 2, windowMs: 60_000 };
  let now: number;
  let limiter: RateLimiter;

  beforeEach(() => {
    now = 1_000_000;
    limiter = new RateLimiter(createMemoryStore(), options, () => now);
  });

  it('allows requests up to the limit', async () => {
    expect(await limiter.tryAcquire()).toEqual({ allowed: true });
    expect(await limiter.tryAcquire()).toEqual({ allowed: true });
  });

  it('rejects the request over the limit and tells how long to wait', async () => {
    await limiter.tryAcquire();
    now += 20_500;
    await limiter.tryAcquire();
    now += 500;

    expect(await limiter.tryAcquire()).toEqual({ allowed: false, retryAfterSeconds: 39 });
  });

  it('allows requests again once the oldest one leaves the window', async () => {
    await limiter.tryAcquire();
    await limiter.tryAcquire();
    now += 60_000;

    expect(await limiter.tryAcquire()).toEqual({ allowed: true });
  });

  it('does not count rejected attempts', async () => {
    await limiter.tryAcquire();
    await limiter.tryAcquire();
    await limiter.tryAcquire();
    now += 60_000;

    expect(await limiter.tryAcquire()).toEqual({ allowed: true });
    expect(await limiter.tryAcquire()).toEqual({ allowed: true });
  });
});

describe('sessionTimestampStore', () => {
  let chromeFake: ChromeFake;

  beforeEach(() => {
    chromeFake = installChromeFake();
  });

  it('starts empty', async () => {
    expect(await sessionTimestampStore.read()).toEqual([]);
  });

  it('reads back what was written', async () => {
    await sessionTimestampStore.write([1, 2]);

    expect(await sessionTimestampStore.read()).toEqual([1, 2]);
  });

  it('discards corrupted entries', async () => {
    chromeFake.session.requestTimestamps = [1, 'two', null, 4];

    expect(await sessionTimestampStore.read()).toEqual([1, 4]);
  });
});
