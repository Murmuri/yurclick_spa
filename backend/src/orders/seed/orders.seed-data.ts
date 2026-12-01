import { ORDER_STATUSES } from '@yurclick/api-types';

import type { OrderEntity } from '../entities/order.entity';

/** Имена подобраны так, чтобы демо-поиск «ан» и «анна» давали разные выборки. */
const CUSTOMER_NAMES = [
  'Анна Смирнова',
  'Александр Иванов',
  'Иван Петров',
  'Мария Соколова',
  'Анна Ковалёва',
  'Дмитрий Волков',
  'Екатерина Морозова',
  'Никита Лебедев',
  'Ольга Козлова',
  'Сергей Новиков',
] as const;

export const SEED_ORDERS_COUNT = 25;

const HOUR_IN_MS = 60 * 60 * 1000;

export type SeedOrder = Pick<OrderEntity, 'number' | 'customerName' | 'status' | 'createdAt' | 'updatedAt'>;

/**
 * Детерминированный набор демо-заказов: 25 записей, статусы распределены равномерно,
 * номера с ведущими нулями (ORD-1001 … ORD-1025).
 */
export function buildSeedOrders(now: number = Date.now()): SeedOrder[] {
  const firstCreatedAt = now - SEED_ORDERS_COUNT * HOUR_IN_MS;

  return Array.from({ length: SEED_ORDERS_COUNT }, (_, index) => {
    const createdAt = new Date(firstCreatedAt + index * HOUR_IN_MS);
    const status = ORDER_STATUSES[index % ORDER_STATUSES.length];

    return {
      number: `ORD-${1001 + index}`,
      customerName: CUSTOMER_NAMES[index % CUSTOMER_NAMES.length],
      status,
      createdAt,
      updatedAt: createdAt,
    };
  });
}
