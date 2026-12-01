import type { Order, OrderStatus } from '@yurclick/api-types';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError, describeApiError } from '../api/http';
import { patchOrderStatus } from '../api/orders';

export interface OrderStatusUpdateError {
  message: string;
  /** Статус, который не удалось сохранить — нужен для повторной попытки. */
  attemptedStatus: OrderStatus;
  /** Версия, с которой отправляли запрос: повтор идёт с ней же. */
  attemptedVersion: number;
  /** `409`: заказ успел измениться, повтор со старой версией снова получит отказ. */
  canRetry: boolean;
}

export interface UseOrderStatusUpdatesResult {
  /** Статус, который сейчас сохраняется для заказа (или null). */
  getPendingStatus: (orderId: string) => OrderStatus | null;
  /** Статус, показанный оптимистично: применяется сразу, ещё до ответа сервера. */
  getStatusOverride: (orderId: string) => OrderStatus | null;
  getError: (orderId: string) => OrderStatusUpdateError | null;
  updateStatus: (orderId: string, status: OrderStatus, version: number) => Promise<void>;
  retryUpdate: (orderId: string) => Promise<void>;
  /**
   * Сверяет оптимистичные статусы с последними данными списка.
   * Вызывается после каждого ответа `GET /orders`, чтобы «оптимистичный» слой
   * не задерживался дольше, чем нужно.
   */
  syncWithOrders: (orders: readonly Order[]) => void;
}

/**
 * Смена статуса заказа с оптимистичным обновлением и блокировкой строки.
 *
 * Новый статус показывается сразу, а строка блокируется до ответа сервера: так оператор
 * не ждёт сеть, но и не может отправить вторую правку того же заказа.
 *
 * Вместе со статусом отправляется `version` показанного заказа — сервер запишет изменение
 * только при совпадении версии. Если заказ успел измениться, ответ будет `409`: тогда
 * сообщение показывается без кнопки «Повторить» (старая версия уже не пройдёт), а список
 * перезапрашивается, чтобы оператор увидел актуальные данные и мог повторить осознанно.
 * При прочих ошибках оптимистичное значение откатывается и доступен повтор.
 */
export function useOrderStatusUpdates(onUpdated: () => void): UseOrderStatusUpdatesResult {
  const [pendingByOrder, setPendingByOrder] = useState<Record<string, OrderStatus>>({});
  const [overrideByOrder, setOverrideByOrder] = useState<Record<string, OrderStatus>>({});
  const [errorsByOrder, setErrorsByOrder] = useState<Record<string, OrderStatusUpdateError>>({});
  const inFlightOrdersRef = useRef(new Set<string>());
  const confirmedOrdersRef = useRef(new Set<string>());
  const onUpdatedRef = useRef(onUpdated);

  useEffect(() => {
    onUpdatedRef.current = onUpdated;
  }, [onUpdated]);

  const clearKey = useCallback(<T>(source: Record<string, T>, orderId: string): Record<string, T> => {
    if (!(orderId in source)) {
      return source;
    }

    const next = { ...source };
    delete next[orderId];

    return next;
  }, []);

  const updateStatus = useCallback(
    async (orderId: string, status: OrderStatus, version: number) => {
      // Пока запрос в полёте, повторное изменение этого заказа недоступно.
      if (inFlightOrdersRef.current.has(orderId)) {
        return;
      }

      inFlightOrdersRef.current.add(orderId);
      confirmedOrdersRef.current.delete(orderId);
      setPendingByOrder((current) => ({ ...current, [orderId]: status }));
      // Оптимистичное значение: чип статуса меняется до ответа сервера.
      setOverrideByOrder((current) => ({ ...current, [orderId]: status }));
      setErrorsByOrder((current) => clearKey(current, orderId));

      try {
        await patchOrderStatus(orderId, status, version);
        confirmedOrdersRef.current.add(orderId);
        onUpdatedRef.current();
      } catch (error) {
        // Конфликт версий: заказ изменил другой оператор. Повтор с той же версией
        // снова получит 409, поэтому вместо «Повторить» перезапрашиваем список.
        const isVersionConflict = error instanceof ApiError && error.status === 409;

        // Откат: показываем статус, который подтверждён сервером.
        confirmedOrdersRef.current.delete(orderId);
        setOverrideByOrder((current) => clearKey(current, orderId));
        setErrorsByOrder((current) => ({
          ...current,
          [orderId]: {
            message: describeApiError(error),
            attemptedStatus: status,
            attemptedVersion: version,
            canRetry: !isVersionConflict,
          },
        }));

        if (isVersionConflict) {
          onUpdatedRef.current();
        }
      } finally {
        inFlightOrdersRef.current.delete(orderId);
        setPendingByOrder((current) => clearKey(current, orderId));
      }
    },
    [clearKey],
  );

  const retryUpdate = useCallback(
    async (orderId: string) => {
      const failed = errorsByOrder[orderId];

      if (!failed) {
        return;
      }

      await updateStatus(orderId, failed.attemptedStatus, failed.attemptedVersion);
    },
    [errorsByOrder, updateStatus],
  );

  const syncWithOrders = useCallback((orders: readonly Order[]) => {
    setOverrideByOrder((current) => {
      if (Object.keys(current).length === 0) {
        return current;
      }

      const statusById = new Map(orders.map((order) => [order.id, order.status]));
      const next = { ...current };
      let changed = false;

      for (const orderId of Object.keys(next)) {
        const override = next[orderId];
        const serverStatus = statusById.get(orderId);
        const isConfirmedByServer = statusById.has(orderId) && serverStatus === override;
        // Оптимистичный слой снимаем, когда сервер подтвердил статус, а также если
        // заказ ушёл из текущей выборки или сервер вернул другое значение.
        const isSettled = confirmedOrdersRef.current.has(orderId);

        if (isConfirmedByServer || isSettled) {
          delete next[orderId];
          confirmedOrdersRef.current.delete(orderId);
          changed = true;
        }
      }

      return changed ? next : current;
    });
  }, []);

  const getPendingStatus = useCallback((orderId: string) => pendingByOrder[orderId] ?? null, [pendingByOrder]);
  const getStatusOverride = useCallback((orderId: string) => overrideByOrder[orderId] ?? null, [overrideByOrder]);
  const getError = useCallback((orderId: string) => errorsByOrder[orderId] ?? null, [errorsByOrder]);

  return { getPendingStatus, getStatusOverride, getError, updateStatus, retryUpdate, syncWithOrders };
}
