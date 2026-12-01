import type { OrdersListParams } from '@yurclick/api-types';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { clearDebugRules, writeDebugRules } from './debugDelay';
import { buildOrdersListPath, fetchOrders, patchOrderStatus } from './orders';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

const params: OrdersListParams = { q: '', status: null, sort: 'desc', page: 1 };

afterEach(() => {
  clearDebugRules();
  vi.unstubAllGlobals();
});

describe('buildOrdersListPath', () => {
  it('всегда передаёт sort и page, чтобы запрос однозначно соответствовал URL приложения', () => {
    expect(buildOrdersListPath({ q: '', status: null, sort: 'desc', page: 1 })).toBe('/orders?sort=desc&page=1');
  });

  it('кодирует поисковый запрос и фильтр статуса', () => {
    const path = buildOrdersListPath({ q: 'анна', status: 'in_progress', sort: 'asc', page: 3 });

    expect(decodeURIComponent(path)).toBe('/orders?q=анна&status=in_progress&sort=asc&page=3');
  });

  it('не отправляет пустой поиск и «все статусы»', () => {
    const path = buildOrdersListPath({ q: '   ', status: null, sort: 'desc', page: 2 });

    expect(path).toBe('/orders?sort=desc&page=2');
  });

  it('приводит страницу и поиск к границам контракта', () => {
    const path = buildOrdersListPath({ q: 'а'.repeat(150), status: null, sort: 'desc', page: 50_000 });
    const query = new URLSearchParams(path.slice(path.indexOf('?') + 1));

    expect(query.get('page')).toBe('10000');
    expect(query.get('q')).toHaveLength(120);
  });

  it('заменяет некорректную страницу первой', () => {
    expect(buildOrdersListPath({ ...params, page: 0 })).toBe('/orders?sort=desc&page=1');
    expect(buildOrdersListPath({ ...params, page: 2.5 })).toBe('/orders?sort=desc&page=1');
  });
});

describe('fetchOrders', () => {
  it('передаёт задержку из демо-правила в заголовке X-Debug-Delay', async () => {
    writeDebugRules([{ q: 'ан', delayMs: 2500 }]);

    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ items: [], total: 0 }));
    vi.stubGlobal('fetch', fetchMock);

    const response = await fetchOrders({ ...params, q: 'ан' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(decodeURIComponent(url)).toBe('/api/orders?q=ан&sort=desc&page=1');
    expect(new Headers(init.headers).get('X-Debug-Delay')).toBe('2500');
    expect(new Headers(init.headers).get('X-Debug-Fail')).toBeNull();
    expect(response).toEqual({ items: [], total: 0 });
  });
});

describe('patchOrderStatus', () => {
  it('отправляет PATCH с новым статусом и версией заказа', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ id: 'order-1', number: 'ORD-1001', customerName: 'Анна', status: 'done', version: 2 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await patchOrderStatus('order-1', 'done', 1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe('/api/orders/order-1');
    expect(init.method).toBe('PATCH');
    expect(init.body).toBe(JSON.stringify({ status: 'done', version: 1 }));
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });
});
