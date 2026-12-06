import { vi } from 'vitest';

type StorageData = Record<string, unknown>;
type ChangeListener = (changes: Record<string, unknown>, areaName: string) => void;

export interface ChromeFake {
  /** Data held by `chrome.storage.local`. */
  readonly local: StorageData;
  /** Data held by `chrome.storage.session`. */
  readonly session: StorageData;
  readonly sendMessage: ReturnType<typeof vi.fn<(message: unknown) => Promise<unknown>>>;
  readonly onMessage: ReturnType<typeof vi.fn>;
}

function createArea(areaName: string, data: StorageData, listeners: Set<ChangeListener>) {
  return {
    get: (keys: string | string[]) => {
      const requested = Array.isArray(keys) ? keys : [keys];
      const entries = requested.filter((key) => key in data).map((key) => [key, data[key]]);
      return Promise.resolve(Object.fromEntries(entries) as StorageData);
    },
    set: (items: StorageData) => {
      const changes = Object.fromEntries(
        Object.entries(items).map(([key, newValue]) => [key, { oldValue: data[key], newValue }]),
      );
      Object.assign(data, structuredClone(items));
      for (const listener of listeners) listener(changes, areaName);
      return Promise.resolve();
    },
  };
}

/** Replaces the global `chrome` with an in-memory implementation of the APIs in use. */
export function installChromeFake(initialLocal: StorageData = {}): ChromeFake {
  const listeners = new Set<ChangeListener>();
  const local: StorageData = { ...initialLocal };
  const session: StorageData = {};
  const sendMessage = vi.fn<(message: unknown) => Promise<unknown>>();
  const onMessage = vi.fn();

  vi.stubGlobal('chrome', {
    storage: {
      local: createArea('local', local, listeners),
      session: createArea('session', session, listeners),
      onChanged: { addListener: (listener: ChangeListener) => listeners.add(listener) },
    },
    runtime: { sendMessage, onMessage: { addListener: onMessage } },
  });

  return { local, session, sendMessage, onMessage };
}
