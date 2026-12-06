import { DEFAULT_API_URL, MAX_TEST_HISTORY_ENTRIES } from '../../shared/config';
import { createElement } from '../../shared/dom';
import { toErrorMessage } from '../../shared/errors';
import { requestConnectionTest } from '../../shared/messages';
import { isValidApiUrl } from '../../shared/settings';
import { makeDraggable } from '../ui/draggable';
import { UI_ROOT_CLASS } from '../ui/root';
import {
  loadApiTestState,
  saveApis,
  saveHistory,
  type ApiEntry,
  type ApiTestState,
  type TestHistoryEntry,
} from './api-test-store';

const POPUP_CLASS = 'bpt-api-test';
const RESULT_CLASS = 'bpt-api-test__result';
const VISIBLE_KEY_CHARS = 4;
const MAX_MASK_LENGTH = 10;

let fieldIdSequence = 0;

/** Hides the middle of an API key, keeping only its first and last characters. */
export function maskApiKey(key: string): string {
  const hiddenLength = key.length - VISIBLE_KEY_CHARS * 2;
  if (hiddenLength < 0) return key;
  const mask = '•'.repeat(Math.min(hiddenLength, MAX_MASK_LENGTH));
  return `${key.slice(0, VISIBLE_KEY_CHARS)}${mask}${key.slice(-VISIBLE_KEY_CHARS)}`;
}

function reportError(error: unknown): void {
  console.error('API test manager failed:', error);
}

function createButton(text: string, className: string): HTMLButtonElement {
  const button = createElement('button', { className, text });
  button.type = 'button';
  return button;
}

function createField(labelText: string, type: 'url' | 'password', placeholder: string) {
  fieldIdSequence += 1;
  const input = createElement('input', { className: 'bpt-api-test__input' });
  input.id = `bpt-api-test-field-${String(fieldIdSequence)}`;
  input.type = type;
  input.placeholder = placeholder;
  input.autocomplete = 'off';
  const label = createElement('label', { className: 'bpt-api-test__label', text: labelText });
  label.htmlFor = input.id;
  return { input, label };
}

function createEmptyMessage(text: string): HTMLElement {
  return createElement('p', { className: 'bpt-api-test__empty', text });
}

function createLabelledValue(label: string, value: string): HTMLElement {
  return createElement('div', { className: 'bpt-api-test__value' }, [
    createElement('strong', { text: `${label}: ` }),
    createElement('span', { text: value }),
  ]);
}

function createHistoryEntry(entry: TestHistoryEntry): HTMLElement {
  const modifier = entry.success ? 'success' : 'error';
  const icon = entry.success ? '✅' : '❌';
  return createElement(
    'div',
    { className: `bpt-api-test__entry bpt-api-test__entry--${modifier}` },
    [
      createElement('strong', { text: `${icon} ${entry.url}` }),
      createElement('div', { text: entry.message }),
      createElement('small', { text: new Date(entry.timestamp).toLocaleString() }),
    ],
  );
}

async function testApi(api: ApiEntry): Promise<Pick<TestHistoryEntry, 'success' | 'message'>> {
  try {
    await requestConnectionTest(api.url, api.key);
    return { success: true, message: `Success: ${api.url}` };
  } catch (error) {
    return { success: false, message: `Error: ${toErrorMessage(error)}` };
  }
}

/** Dialog to keep a list of API endpoints, test each one and review past results. */
class ApiTestPopup {
  private readonly lifecycle = new AbortController();
  private readonly apiList = createElement('div', { className: 'bpt-api-test__list' });
  private readonly historyPanel = createElement('div', { className: 'bpt-api-test__panel' });
  private readonly formStatus = createElement('p', { className: 'bpt-api-test__status' });
  private apis: readonly ApiEntry[];
  private history: readonly TestHistoryEntry[];

  constructor(state: ApiTestState) {
    this.apis = state.apis;
    this.history = state.history;
  }

  open(): void {
    const closeButton = createButton('✕', 'bpt-api-test__close');
    closeButton.setAttribute('aria-label', 'Close API test manager');

    const apiPanel = createElement('div', { className: 'bpt-api-test__panel' }, [
      this.createForm(),
      this.apiList,
    ]);
    const root = createElement('div', { className: `${UI_ROOT_CLASS} ${POPUP_CLASS}` }, [
      closeButton,
      createElement('h2', { className: 'bpt-api-test__title', text: 'API Test Manager DeepL' }),
      this.createTabs(apiPanel),
      apiPanel,
      this.historyPanel,
    ]);
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'API test manager');

    closeButton.addEventListener('click', () => {
      this.lifecycle.abort();
      root.remove();
    });
    makeDraggable(root, this.lifecycle.signal);

    this.formStatus.setAttribute('role', 'alert');
    this.historyPanel.hidden = true;
    this.renderApis();
    this.renderHistory();
    document.body.append(root);
  }

  private createTabs(apiPanel: HTMLElement): HTMLElement {
    const tabs = [
      { button: createButton('API List', 'bpt-api-test__tab'), panel: apiPanel },
      { button: createButton('Test History', 'bpt-api-test__tab'), panel: this.historyPanel },
    ];
    const select = (selected: HTMLButtonElement): void => {
      for (const { button, panel } of tabs) {
        button.setAttribute('aria-selected', String(button === selected));
        panel.hidden = button !== selected;
      }
    };
    for (const { button } of tabs) {
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(button === tabs[0]?.button));
      button.addEventListener('click', () => {
        select(button);
      });
    }
    const tabList = createElement(
      'div',
      { className: 'bpt-api-test__tabs' },
      tabs.map(({ button }) => button),
    );
    tabList.setAttribute('role', 'tablist');
    return tabList;
  }

  private createForm(): HTMLElement {
    const url = createField('API URL', 'url', DEFAULT_API_URL);
    const key = createField('API Key', 'password', 'your-api-key-here');
    const form = createElement('form', { className: 'bpt-api-test__form' }, [
      createElement('h3', { className: 'bpt-api-test__subtitle', text: 'Add New API' }),
      url.label,
      url.input,
      key.label,
      key.input,
      this.formStatus,
    ]);
    const addButton = createElement('button', {
      className: 'bpt-api-test__button bpt-api-test__button--primary',
      text: 'Add API',
    });
    addButton.type = 'submit';
    form.append(addButton);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const entry = { url: url.input.value.trim(), key: key.input.value.trim() };
      if (!isValidApiUrl(entry.url) || entry.key === '') {
        this.formStatus.textContent = 'Enter a valid HTTPS URL and an API key.';
        return;
      }
      this.formStatus.textContent = '';
      form.reset();
      this.updateApis([...this.apis, entry]);
    });
    return form;
  }

  private updateApis(apis: readonly ApiEntry[]): void {
    this.apis = apis;
    this.renderApis();
    saveApis(apis).catch(reportError);
  }

  private updateHistory(history: readonly TestHistoryEntry[]): void {
    this.history = history;
    this.renderHistory();
    saveHistory(history).catch(reportError);
  }

  private renderApis(): void {
    if (this.apis.length === 0) {
      this.apiList.replaceChildren(
        createEmptyMessage('No APIs added yet. Add one above to get started.'),
      );
      return;
    }
    this.apiList.replaceChildren(...this.apis.map((api) => this.createApiCard(api)));
  }

  private createApiCard(api: ApiEntry): HTMLElement {
    const testButton = createButton('Test', 'bpt-api-test__button bpt-api-test__button--success');
    const removeButton = createButton(
      'Remove',
      'bpt-api-test__button bpt-api-test__button--danger',
    );
    const result = createElement('div', { className: RESULT_CLASS });
    result.setAttribute('role', 'status');
    result.hidden = true;

    testButton.addEventListener('click', () => {
      this.runTest(api, result).catch(reportError);
    });
    removeButton.addEventListener('click', () => {
      this.updateApis(this.apis.filter((candidate) => candidate !== api));
    });

    return createElement('div', { className: 'bpt-api-test__card' }, [
      createLabelledValue('URL', api.url),
      createLabelledValue('Key', maskApiKey(api.key)),
      createElement('div', { className: 'bpt-api-test__actions' }, [testButton, removeButton]),
      result,
    ]);
  }

  private async runTest(api: ApiEntry, result: HTMLElement): Promise<void> {
    result.hidden = false;
    result.className = RESULT_CLASS;
    result.textContent = '⏳ Testing connection...';

    const outcome = await testApi(api);
    result.classList.add(`${RESULT_CLASS}--${outcome.success ? 'success' : 'error'}`);
    result.textContent = `${outcome.success ? '✅' : '❌'} ${outcome.message}`;

    const entry = { url: api.url, ...outcome, timestamp: Date.now() };
    this.updateHistory([entry, ...this.history].slice(0, MAX_TEST_HISTORY_ENTRIES));
  }

  private renderHistory(): void {
    if (this.history.length === 0) {
      this.historyPanel.replaceChildren(createEmptyMessage('No test history yet.'));
      return;
    }
    const clearButton = createButton('Clear History', 'bpt-api-test__button');
    clearButton.addEventListener('click', () => {
      this.updateHistory([]);
    });
    this.historyPanel.replaceChildren(clearButton, ...this.history.map(createHistoryEntry));
  }
}

/** Opens the API test manager, unless it is already open. */
export async function openApiTestPopup(): Promise<void> {
  const state = await loadApiTestState();
  if (document.querySelector(`.${POPUP_CLASS}`) !== null) return;
  new ApiTestPopup(state).open();
}
