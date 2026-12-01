import type { Order } from '@yurclick/api-types';

import type { OrderEntity } from '../entities/order.entity';

export function toOrderDto(entity: OrderEntity): Order {
  return {
    id: entity.id,
    number: entity.number,
    customerName: entity.customerName,
    status: entity.status,
    createdAt: new Date(entity.createdAt).toISOString(),
    updatedAt: new Date(entity.updatedAt).toISOString(),
    version: entity.version,
  };
}
