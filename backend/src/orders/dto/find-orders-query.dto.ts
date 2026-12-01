import {
  DEFAULT_ORDER_SORT,
  DEFAULT_ORDERS_PAGE,
  ORDERS_MAX_PAGE,
  ORDERS_QUERY_MAX_LENGTH,
  ORDER_SORT_DIRECTIONS,
  ORDER_STATUSES,
} from '@yurclick/api-types';
import type { OrderSortDirection, OrderStatus } from '@yurclick/api-types';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/**
 * Query-параметры GET /orders.
 * Валидация намеренно строгая: неверные значения дают 400, а не «тихо» игнорируются.
 * Границы (`ORDERS_QUERY_MAX_LENGTH`, `ORDERS_MAX_PAGE`) берутся из пакета типов,
 * чтобы клиент и сервер считали одинаково.
 */
export class FindOrdersQueryDto {
  @IsOptional()
  @IsString({ message: 'q должен быть строкой' })
  @MaxLength(ORDERS_QUERY_MAX_LENGTH, {
    message: `q не должен быть длиннее ${ORDERS_QUERY_MAX_LENGTH} символов`,
  })
  q?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === '' || value === undefined ? undefined : value))
  @IsIn(ORDER_STATUSES, { message: `status должен быть одним из: ${ORDER_STATUSES.join(', ')}` })
  status?: OrderStatus;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === '' || value === undefined || value === null ? DEFAULT_ORDER_SORT : value,
  )
  @IsIn(ORDER_SORT_DIRECTIONS, {
    message: `sort должен быть одним из: ${ORDER_SORT_DIRECTIONS.join(', ')}`,
  })
  sort: OrderSortDirection = DEFAULT_ORDER_SORT;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined || value === null) {
      return DEFAULT_ORDERS_PAGE;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();

      return trimmed === '' ? DEFAULT_ORDERS_PAGE : Number(trimmed);
    }

    return value;
  })
  @IsInt({ message: 'page должен быть целым числом' })
  @Min(1, { message: 'page должен быть больше или равен 1' })
  @Max(ORDERS_MAX_PAGE, { message: `page должен быть не больше ${ORDERS_MAX_PAGE}` })
  page: number = DEFAULT_ORDERS_PAGE;
}
