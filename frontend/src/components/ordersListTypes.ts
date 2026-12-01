import type { Order, OrderStatus } from '@yurclick/api-types';

import type { OrderStatusUpdateError } from '../hooks/useOrderStatusUpdates';

/** Общий контракт для таблицы (десктоп) и карточек (мобильные). */
export interface OrdersListProps {
  orders: Order[];
  getPendingStatus: (orderId: string) => OrderStatus | null;
  getError: (orderId: string) => OrderStatusUpdateError | null;
  /** `version` — версия показанного заказа: сервер проверит её перед записью. */
  onStatusSelect: (orderId: string, status: OrderStatus, version: number) => void;
  onRetry: (orderId: string) => void;
}
