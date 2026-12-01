import {
  DEFAULT_ORDERS_PAGE,
  DEFAULT_ORDER_SORT,
  toOrdersListQuery,
  type Order,
  type OrdersListParams,
  type OrdersListResponse,
  type OrderStatus,
  type UpdateOrderStatusPayload,
} from '@yurclick/api-types';

import { resolveSearchDebugHeaders, resolveStatusUpdateDebugHeaders } from './debugDelay';
import { requestJson } from './http';

/**
 * URL запроса списка заказов. Все параметры передаются явно (включая sort и page),
 * поэтому запрос однозначно соответствует состоянию списка в URL приложения.
 */
export function buildOrdersListPath(params: OrdersListParams): string {
  const query = toOrdersListQuery(params);
  const search = new URLSearchParams();

  if (query.q) {
    search.set('q', query.q);
  }

  if (query.status) {
    search.set('status', query.status);
  }

  search.set('sort', query.sort ?? DEFAULT_ORDER_SORT);
  search.set('page', String(query.page ?? DEFAULT_ORDERS_PAGE));

  return `/orders?${search.toString()}`;
}

export function fetchOrders(params: OrdersListParams): Promise<OrdersListResponse> {
  return requestJson<OrdersListResponse>(buildOrdersListPath(params), {
    headers: resolveSearchDebugHeaders(params.q),
  });
}

/**
 * `version` — версия заказа из последнего ответа `GET /orders`. Сервер обновит запись
 * только при совпадении версии, иначе ответит `409` (заказ изменил кто-то другой).
 */
export function patchOrderStatus(id: string, status: OrderStatus, version: number): Promise<Order> {
  const payload: UpdateOrderStatusPayload = { status, version };

  return requestJson<Order>(`/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    json: payload,
    headers: resolveStatusUpdateDebugHeaders(),
  });
}
