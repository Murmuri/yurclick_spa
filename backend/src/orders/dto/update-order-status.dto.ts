import { ORDER_STATUSES } from '@yurclick/api-types';
import type { OrderStatus, UpdateOrderStatusPayload } from '@yurclick/api-types';
import { IsIn, IsInt, Min } from 'class-validator';

/**
 * Тело PATCH /orders/:id.
 *
 * `version` обязательна: без неё сервер не отличит свежий запрос от запроса
 * по устаревшим данным, а значит не сможет защитить заказ от перезаписи.
 */
export class UpdateOrderStatusDto implements UpdateOrderStatusPayload {
  @IsIn(ORDER_STATUSES, {
    message: `status должен быть одним из: ${ORDER_STATUSES.join(', ')}`,
  })
  status!: OrderStatus;

  @IsInt({ message: 'version должен быть целым числом' })
  @Min(1, { message: 'version должен быть больше или равен 1' })
  version!: number;
}
