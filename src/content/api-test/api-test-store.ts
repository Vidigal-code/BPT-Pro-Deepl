export interface ApiEntry {
  readonly url: string;
  readonly key: string;
}

export interface TestHistoryEntry {
  readonly url: string;
  readonly message: string;
  readonly success: boolean;
  readonly timestamp: number;
}

export interface ApiTestState {
  readonly apis: readonly ApiEntry[];
  readonly history: readonly TestHistoryEntry[];
}

const API_LIST_KEY = 'apiTestList';
const HISTORY_KEY = 'apiTestHistory';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isApiEntry(value: unknown): value is ApiEntry {
  return isRecord(value) && typeof value.url === 'string' && typeof value.key === 'string';
}

function isHistoryEntry(value: unknown): value is TestHistoryEntry {
  return (
    isRecord(value) &&
    typeof value.url === 'string' &&
    typeof value.message === 'string' &&
    typeof value.success === 'boolean' &&
    typeof value.timestamp === 'number'
  );
}

function parseList<T>(value: unknown, isItem: (item: unknown) => item is T): T[] {
  return Array.isArray(value) ? value.filter(isItem) : [];
}

export async function loadApiTestState(): Promise<ApiTestState> {
  const stored = await chrome.storage.local.get([API_LIST_KEY, HISTORY_KEY]);
  return {
    apis: parseList(stored[API_LIST_KEY], isApiEntry),
    history: parseList(stored[HISTORY_KEY], isHistoryEntry),
  };
}

export async function saveApis(apis: readonly ApiEntry[]): Promise<void> {
  await chrome.storage.local.set({ [API_LIST_KEY]: apis });
}

export async function saveHistory(history: readonly TestHistoryEntry[]): Promise<void> {
  await chrome.storage.local.set({ [HISTORY_KEY]: history });
}
