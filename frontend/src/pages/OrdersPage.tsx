import { clampOrdersPage, ORDERS_PAGE_SIZE, type Order, type OrderStatus } from '@yurclick/api-types';
import { Alert, AlertTitle, Box, Button, LinearProgress, Stack, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useEffect, useMemo, useState } from 'react';

import { OrdersCards } from '../components/OrdersCards';
import { OrdersEmptyState } from '../components/OrdersEmptyState';
import { OrdersErrorState } from '../components/OrdersErrorState';
import { OrdersListSkeleton } from '../components/OrdersListSkeleton';
import { OrdersPagination } from '../components/OrdersPagination';
import { OrdersTable } from '../components/OrdersTable';
import { OrdersToolbar } from '../components/OrdersToolbar';
import { useOrderStatusUpdates } from '../hooks/useOrderStatusUpdates';
import { useOrdersListParams } from '../hooks/useOrdersListParams';
import { useOrdersQuery } from '../hooks/useOrdersQuery';
import { skipLinkSx } from '../theme';

/** Задержка применения поискового ввода: запрос не уходит на каждый символ. */
const SEARCH_DEBOUNCE_MS = 400;

/** Стабильная ссылка на пустой список: не пересоздаём массив на каждом рендере. */
const NO_ORDERS: readonly Order[] = [];

export function OrdersPage() {
  const theme = useTheme();
  const isNarrowScreen = useMediaQuery(theme.breakpoints.down('md'));
  const { params, setSearch, setStatus, setSort, setPage, resetFilters, hasActiveFilters } = useOrdersListParams();
  const { state, reload } = useOrdersQuery(params);
  const { getPendingStatus, getStatusOverride, getError, updateStatus, retryUpdate, syncWithOrders } =
    useOrderStatusUpdates(reload);

  const [searchInput, setSearchInput] = useState(params.q);

  // Кнопки «назад/вперёд» меняют URL — поле поиска следует за ним.
  useEffect(() => {
    setSearchInput(params.q);
  }, [params.q]);

  // Ввод применяется с задержкой; каждое применение обновляет URL и сбрасывает страницу на первую.
  useEffect(() => {
    if (searchInput === params.q) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setSearch(searchInput), SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [searchInput, params.q, setSearch]);

  const loadedOrders = state.data?.items ?? NO_ORDERS;
  const total = state.data?.total ?? 0;

  // Оптимистичные статусы накладываются на данные сервера: оператор видит результат сразу.
  const orders = useMemo(
    () =>
      loadedOrders.map((order) => {
        const override = getStatusOverride(order.id);

        return override === null || override === order.status ? order : { ...order, status: override };
      }),
    [loadedOrders, getStatusOverride],
  );

  // Как только пришли свежие данные, оптимистичный слой сверяется с сервером.
  useEffect(() => {
    syncWithOrders(loadedOrders);
  }, [loadedOrders, syncWithOrders]);

  // Если текущая страница опустела (например, заказ сменил статус и выпал из фильтра)
  // или указывает за пределы списка, открываем ближайшую доступную страницу.
  const safePage = clampOrdersPage(params.page, total);

  useEffect(() => {
    if (state.status !== 'success' || state.data === null || state.data.total === 0) {
      return;
    }

    if (state.data.items.length === 0 && safePage !== params.page) {
      setPage(safePage);
    }
  }, [state, params.page, safePage, setPage]);

  const isInitialLoading = state.status === 'loading' && state.data === null;
  const isInitialError = state.status === 'error' && state.data === null;
  const isEmptyResult = state.status === 'success' && state.data !== null && state.data.total === 0;
  const isRefreshingWithError = state.status === 'error' && state.data !== null;

  const firstOrderNumber = total === 0 ? 0 : (params.page - 1) * ORDERS_PAGE_SIZE + 1;
  const lastOrderNumber = total === 0 ? 0 : firstOrderNumber + orders.length - 1;

  const summary = (() => {
    if (isInitialLoading) {
      return 'Загружаем заказы…';
    }

    if (isInitialError) {
      return 'Список заказов не загружен';
    }

    if (state.data === null) {
      return '';
    }

    if (state.data.total === 0) {
      return 'Ничего не найдено';
    }

    const range = `Показано ${firstOrderNumber}–${lastOrderNumber} из ${state.data.total}`;

    return state.status === 'loading' ? `${range} · обновляем…` : range;
  })();

  const handleStatusSelect = (orderId: string, status: OrderStatus, version: number) => {
    void updateStatus(orderId, status, version);
  };

  const handleRetry = (orderId: string) => {
    void retryUpdate(orderId);
  };

  return (
    <Box component="main" sx={{ maxWidth: 1120, mx: 'auto', px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 4 } }}>
      <Box component="a" href="#orders-list" sx={skipLinkSx}>
        Перейти к списку заказов
      </Box>

      <Stack spacing={{ xs: 2, sm: 3 }}>
        <Box component="header">
          <Typography variant="h5" component="h1">
            Заказы
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Поиск, фильтрация и смена статуса заказов
          </Typography>
        </Box>

        <OrdersToolbar
          searchValue={searchInput}
          status={params.status}
          sort={params.sort}
          hasActiveFilters={hasActiveFilters}
          onSearchChange={setSearchInput}
          onStatusChange={setStatus}
          onSortChange={setSort}
          onReset={resetFilters}
        />

        <Stack
          direction="row"
          spacing={2}
          sx={{ alignItems: 'center', justifyContent: 'space-between', minHeight: 24 }}
        >
          <Typography variant="body2" color="text.secondary" role="status" aria-live="polite">
            {summary}
          </Typography>
          {state.status === 'loading' && state.data !== null ? (
            <LinearProgress sx={{ width: { xs: 72, sm: 120 }, borderRadius: 1 }} />
          ) : null}
        </Stack>

        <Box
          id="orders-list"
          tabIndex={-1}
          sx={{
            '&:focus-visible': {
              outline: '2px solid',
              outlineColor: 'primary.main',
              outlineOffset: 4,
              borderRadius: 2,
            },
          }}
        >
          <Stack spacing={2}>
            {isInitialError ? <OrdersErrorState message={state.error} onRetry={reload} /> : null}

            {isRefreshingWithError ? (
              <Alert
                severity="error"
                action={
                  <Button color="inherit" size="small" onClick={reload}>
                    Повторить
                  </Button>
                }
              >
                <AlertTitle>Не удалось обновить список</AlertTitle>
                {state.error} Показаны данные предыдущей загрузки.
              </Alert>
            ) : null}

            {isInitialLoading ? <OrdersListSkeleton /> : null}

            {isEmptyResult ? <OrdersEmptyState hasActiveFilters={hasActiveFilters} onReset={resetFilters} /> : null}

            {orders.length > 0 ? (
              isNarrowScreen ? (
                <OrdersCards
                  orders={orders}
                  getPendingStatus={getPendingStatus}
                  getError={getError}
                  onStatusSelect={handleStatusSelect}
                  onRetry={handleRetry}
                />
              ) : (
                <OrdersTable
                  orders={orders}
                  getPendingStatus={getPendingStatus}
                  getError={getError}
                  onStatusSelect={handleStatusSelect}
                  onRetry={handleRetry}
                />
              )
            ) : null}

            {orders.length > 0 ? <OrdersPagination page={params.page} total={total} onPageChange={setPage} /> : null}
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
}
