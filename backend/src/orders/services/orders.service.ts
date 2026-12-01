import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DEFAULT_ORDER_SORT, DEFAULT_ORDERS_PAGE, ORDERS_PAGE_SIZE, isOrderSortDirection } from '@yurclick/api-types';
import type { Order, OrdersListQuery, OrdersListResponse, OrderStatus } from '@yurclick/api-types';
import type { Repository } from 'typeorm';

import { OrderEntity } from '../entities/order.entity';
import { toOrderDto } from '../mappers/order.mapper';

const LIKE_SPECIAL_CHARS = /[\\%_]/g;

/** Экранирует спецсимволы LIKE, чтобы `%` и `_` в поисковой строке искались буквально. */
export function escapeLikePattern(value: string): string {
  return value.replace(LIKE_SPECIAL_CHARS, (char) => `\\${char}`);
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(OrderEntity)
    private readonly ordersRepository: Repository<OrderEntity>,
  ) {}

  /**
   * Список заказов с поиском (номер и имя покупателя, без учёта регистра),
   * фильтром по статусу, сортировкой по номеру и пагинацией.
   * `total` — количество заказов после фильтрации, до пагинации.
   */
  async findAll(query: OrdersListQuery = {}): Promise<OrdersListResponse> {
    const page =
      Number.isInteger(query.page) && (query.page ?? 0) >= DEFAULT_ORDERS_PAGE
        ? (query.page as number)
        : DEFAULT_ORDERS_PAGE;
    const sort = isOrderSortDirection(query.sort) ? query.sort : DEFAULT_ORDER_SORT;
    const search = query.q?.trim();

    const builder = this.ordersRepository.createQueryBuilder('o');

    if (search) {
      builder.andWhere('(o.number ILIKE :pattern OR o.customer_name ILIKE :pattern)', {
        pattern: `%${escapeLikePattern(search)}%`,
      });
    }

    if (query.status) {
      builder.andWhere('o.status = :status', { status: query.status });
    }

    builder.orderBy('o.number', sort === 'asc' ? 'ASC' : 'DESC');
    builder.skip((page - 1) * ORDERS_PAGE_SIZE).take(ORDERS_PAGE_SIZE);

    const [items, total] = await builder.getManyAndCount();

    return { items: items.map(toOrderDto), total };
  }

  /**
   * Меняет статус заказа с оптимистичной блокировкой.
   *
   * Запись выполняется одним условным `UPDATE ... WHERE id = :id AND version = :version`:
   * между проверкой версии и записью нет окна, поэтому параллельная правка другого
   * оператора не затирается молча. TypeORM сам увеличивает `version` и `updated_at`.
   *
   * `affected === 0` означает одно из двух: заказа нет (`404`) или он успел измениться
   * и версия не совпала (`409`). Клиент по `409` перезапрашивает список, а не повторяет
   * запрос со старой версией.
   */
  async updateStatus(id: string, status: OrderStatus, version: number): Promise<Order> {
    const result = await this.ordersRepository
      .createQueryBuilder()
      .update(OrderEntity)
      .set({ status })
      .where('id = :id', { id })
      .andWhere('version = :version', { version })
      .execute();

    if (!result.affected) {
      const exists = await this.ordersRepository.exists({ where: { id } });

      if (!exists) {
        throw new NotFoundException(`Заказ с id «${id}» не найден`);
      }

      throw new ConflictException('Заказ изменён другим оператором. Обновите список и повторите.');
    }

    const updated = await this.ordersRepository.findOne({ where: { id } });

    if (!updated) {
      throw new NotFoundException(`Заказ с id «${id}» не найден`);
    }

    return toOrderDto(updated);
  }
}
