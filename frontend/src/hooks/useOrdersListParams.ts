import { DEFAULT_ORDERS_LIST_PARAMS, parseOrdersListParams, serializeOrdersListParams } from '@yurclick/api-types';
import type { OrdersListParams, OrderSortDirection, OrderStatus } from '@yurclick/api-types';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

export interface OrdersListParamsControls {
  /** Текущее состояние списка, разобранное из URL. */
  params: OrdersListParams;
  /** Устанавливает поиск и возвращает на первую страницу. */
  setSearch: (q: string) => void;
  /** Устанавливает фильтр статуса (null — все статусы) и возвращает на первую страницу. */
  setStatus: (status: OrderStatus | null) => void;
  /** Устанавливает сортировку и возвращает на первую страницу. */
  setSort: (sort: OrderSortDirection) => void;
  setPage: (page: number) => void;
  /** Сбрасывает поиск и фильтр статуса, оставляя сортировку. */
  resetFilters: () => void;
  hasActiveFilters: boolean;
}

/**
 * Состояние списка живёт в URL: так работают «назад/вперёд» и ссылки, которыми делятся операторы.
 * Изменения поиска, фильтра и сортировки всегда сбрасывают страницу на первую.
 */
export function useOrdersListParams(): OrdersListParamsControls {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useMemo(() => parseOrdersListParams(searchParams), [searchParams]);

  const pushParams = useCallback(
    (patch: Partial<OrdersListParams>) => {
      const next = serializeOrdersListParams({ ...parseOrdersListParams(searchParams), ...patch });

      if (next.toString() === searchParams.toString()) {
        return;
      }

      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams],
  );

  const setSearch = useCallback((q: string) => pushParams({ q: q.trim(), page: 1 }), [pushParams]);
  const setStatus = useCallback((status: OrderStatus | null) => pushParams({ status, page: 1 }), [pushParams]);
  const setSort = useCallback((sort: OrderSortDirection) => pushParams({ sort, page: 1 }), [pushParams]);
  const setPage = useCallback((page: number) => pushParams({ page }), [pushParams]);
  // «Сбросить фильтры» возвращает значения из контракта, сохраняя выбранную сортировку.
  const resetFilters = useCallback(
    () => pushParams({ ...DEFAULT_ORDERS_LIST_PARAMS, sort: params.sort }),
    [pushParams, params.sort],
  );

  return {
    params,
    setSearch,
    setStatus,
    setSort,
    setPage,
    resetFilters,
    hasActiveFilters: params.q !== '' || params.status !== null,
  };
}
