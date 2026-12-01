import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearDebugRules,
  isStatusUpdateFailureEnabled,
  readDebugRules,
  resolveSearchDebugHeaders,
  resolveStatusUpdateDebugHeaders,
  setStatusUpdateFailure,
  writeDebugRules,
} from './debugDelay';

beforeEach(() => {
  window.sessionStorage.clear();
});

describe('демо-правила для поисковых запросов', () => {
  it('применяются только к точному совпадению запроса', () => {
    writeDebugRules([{ q: 'ан', delayMs: 2500, fail: true }]);

    expect(readDebugRules()).toEqual([{ q: 'ан', delayMs: 2500, fail: true }]);
    expect(resolveSearchDebugHeaders(' ан ')).toEqual({ 'X-Debug-Delay': '2500', 'X-Debug-Fail': '1' });
    expect(resolveSearchDebugHeaders('анна')).toEqual({});
  });

  it('пустое правило описывает первую загрузку списка без поиска', () => {
    writeDebugRules([{ q: '', delayMs: 800 }]);

    expect(resolveSearchDebugHeaders('')).toEqual({ 'X-Debug-Delay': '800' });
  });

  it('игнорирует повреждённые данные в хранилище', () => {
    window.sessionStorage.setItem('yurclick:orders:debug-rules', 'не json');

    expect(readDebugRules()).toEqual([]);
    expect(resolveSearchDebugHeaders('ан')).toEqual({});
  });

  it('удаляются по требованию', () => {
    writeDebugRules([{ q: 'ан', delayMs: 500 }]);
    clearDebugRules();

    expect(resolveSearchDebugHeaders('ан')).toEqual({});
  });
});

describe('искусственный отказ при сохранении статуса', () => {
  it('включается и выключается', () => {
    expect(isStatusUpdateFailureEnabled()).toBe(false);
    expect(resolveStatusUpdateDebugHeaders()).toEqual({});

    setStatusUpdateFailure(true);
    expect(isStatusUpdateFailureEnabled()).toBe(true);
    expect(resolveStatusUpdateDebugHeaders()).toEqual({ 'X-Debug-Fail': '1' });

    setStatusUpdateFailure(false);
    expect(resolveStatusUpdateDebugHeaders()).toEqual({});
  });
});
