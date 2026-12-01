const RULES_STORAGE_KEY = 'yurclick:orders:debug-rules';
const STATUS_FAILURE_STORAGE_KEY = 'yurclick:orders:debug-status-failure';

/**
 * Правило демо-сценария для поискового запроса.
 * `q` сравнивается с текстом поиска по точному совпадению (после trim),
 * пустая строка — это запрос без поиска (первая загрузка списка).
 */
export interface DebugRequestRule {
  q: string;
  /** Задержка ответа в миллисекундах (backend ограничивает 15 с). */
  delayMs?: number;
  /** Ответить ошибкой 503 — запоздавший ответ не должен ломать экран. */
  fail?: boolean;
}

function readStorage(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // Приватный режим браузера может запрещать sessionStorage — демо-инструменты просто не работают.
  }
}

function isDebugRequestRule(value: unknown): value is DebugRequestRule {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const rule = value as DebugRequestRule;

  return (
    typeof rule.q === 'string' &&
    (rule.delayMs === undefined || typeof rule.delayMs === 'number') &&
    (rule.fail === undefined || typeof rule.fail === 'boolean')
  );
}

export function readDebugRules(): DebugRequestRule[] {
  const raw = readStorage(RULES_STORAGE_KEY);

  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    return Array.isArray(parsed) ? parsed.filter(isDebugRequestRule) : [];
  } catch {
    return [];
  }
}

export function writeDebugRules(rules: readonly DebugRequestRule[]): void {
  writeStorage(RULES_STORAGE_KEY, JSON.stringify(rules));
}

export function clearDebugRules(): void {
  writeStorage(RULES_STORAGE_KEY, null);
}

/** Заголовки для GET /orders: задержка и/или искусственный сбой по тексту поиска. */
export function resolveSearchDebugHeaders(q: string): Record<string, string> {
  const normalizedQ = q.trim();
  const rule = readDebugRules().find((candidate) => candidate.q.trim() === normalizedQ);

  if (!rule) {
    return {};
  }

  const headers: Record<string, string> = {};

  if (typeof rule.delayMs === 'number' && rule.delayMs > 0) {
    headers['X-Debug-Delay'] = String(Math.round(rule.delayMs));
  }

  if (rule.fail) {
    headers['X-Debug-Fail'] = '1';
  }

  return headers;
}

export function isStatusUpdateFailureEnabled(): boolean {
  return readStorage(STATUS_FAILURE_STORAGE_KEY) === '1';
}

export function setStatusUpdateFailure(enabled: boolean): void {
  writeStorage(STATUS_FAILURE_STORAGE_KEY, enabled ? '1' : null);
}

/** Заголовки для PATCH /orders/:id: искусственный отказ API при сохранении статуса. */
export function resolveStatusUpdateDebugHeaders(): Record<string, string> {
  return isStatusUpdateFailureEnabled() ? { 'X-Debug-Fail': '1' } : {};
}

export interface OrdersDebugTools {
  readRules: () => DebugRequestRule[];
  setRules: (rules: readonly DebugRequestRule[]) => void;
  clearRules: () => void;
  isStatusUpdateFailureEnabled: () => boolean;
  setStatusUpdateFailure: (enabled: boolean) => void;
}

declare global {
  interface Window {
    __ordersDebug?: OrdersDebugTools;
  }
}

/** Публикует демо-инструменты в window, чтобы сценарии воспроизводились из консоли браузера. */
export function installDebugTools(): void {
  window.__ordersDebug = {
    readRules: readDebugRules,
    setRules: writeDebugRules,
    clearRules: clearDebugRules,
    isStatusUpdateFailureEnabled,
    setStatusUpdateFailure,
  };

  console.info(
    '[orders] Демо-сценарии доступны в window.__ordersDebug. Пример: ' +
      'window.__ordersDebug.setRules([{ q: "ан", delayMs: 2500, fail: true }, { q: "анна", delayMs: 200 }])',
  );
}
