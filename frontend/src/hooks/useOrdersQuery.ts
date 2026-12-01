import type { OrdersListParams, OrdersListResponse } from '@yurclick/api-types';
import { useCallback, useEffect, useRef, useState } from 'react';

import { describeApiError } from '../api/http';
import { fetchOrders } from '../api/orders';

export type OrdersQueryStatus = 'loading' | 'success' | 'error';

export interface OrdersQueryState {
  status: OrdersQueryStatus;
  /** Последние успешно полученные данные — остаются на экране во время загрузки и ошибки. */
  data: OrdersListResponse | null;
  error: string | null;
}

export interface UseOrdersQueryResult {
  state: OrdersQueryState;
  reload: () => void;
}

const INITIAL_STATE: OrdersQueryState = { status: 'loading', data: null, error: null };

function toRequestKey(params: OrdersListParams): string {
  return JSON.stringify([params.q, params.status, params.sort, params.page]);
}

/**
 * Загружает список заказов под текущие параметры.
 *
 * Каждый запрос получает порядковый номер. Ответ (и успешный, и с ошибкой) применяется,
 * только если он принадлежит актуальному запросу: запоздавший ответ на устаревший запрос
 * полностью игнорируется, поэтому он не может ни перезаписать данные, ни показать ошибку.
 */
export function useOrdersQuery(params: OrdersListParams): UseOrdersQueryResult {
  const requestKey = toRequestKey(params);
  const [state, setState] = useState<OrdersQueryState>(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);
  const latestRequestIdRef = useRef(0);

  useEffect(() => {
    const requestId = latestRequestIdRef.current + 1;
    latestRequestIdRef.current = requestId;

    setState((previous) => ({ status: 'loading', data: previous.data, error: null }));

    fetchOrders(params).then(
      (data) => {
        if (latestRequestIdRef.current !== requestId) {
          return;
        }

        setState({ status: 'success', data, error: null });
      },
      (error: unknown) => {
        if (latestRequestIdRef.current !== requestId) {
          return;
        }

        setState((previous) => ({ status: 'error', data: previous.data, error: describeApiError(error) }));
      },
    );

    return () => {
      // Смена параметров или размонтирование делают запрос устаревшим.
      if (latestRequestIdRef.current === requestId) {
        latestRequestIdRef.current = requestId + 1;
      }
    };
    // Запрос повторяется только при изменении параметров списка или по явному reload().
    // Сериализованный ключ (requestKey) заменяет объект params: он новый на каждом рендере.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  return { state, reload };
}
