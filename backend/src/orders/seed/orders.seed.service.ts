import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';

import { OrderEntity } from '../entities/order.entity';
import { buildSeedOrders } from './orders.seed-data';

/** Наполняет пустую базу демо-заказами, чтобы фронтенд сразу было с чем работать. */
@Injectable()
export class OrdersSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(OrdersSeedService.name);

  constructor(
    @InjectRepository(OrderEntity)
    private readonly ordersRepository: Repository<OrderEntity>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      const existing = await this.ordersRepository.count();

      if (existing > 0) {
        this.logger.log(`Демо-данные не требуются: в таблице уже ${existing} заказов`);
        return;
      }

      const orders = buildSeedOrders();

      await this.ordersRepository.save(orders);
      this.logger.log(`Загружено ${orders.length} демо-заказов`);
    } catch (error) {
      this.logger.error('Не удалось загрузить демо-заказы', error instanceof Error ? error.stack : String(error));
    }
  }
}
