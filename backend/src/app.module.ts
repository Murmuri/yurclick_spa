import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { env } from './config/env';
import { migrations } from './database/migrations';
import { OrderEntity } from './orders/entities/order.entity';
import { OrdersModule } from './orders/orders.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: env.database.host,
      port: env.database.port,
      username: env.database.username,
      password: env.database.password,
      database: env.database.name,
      entities: [OrderEntity],
      migrations,
      // Демо: схема создаётся из сущностей. Прод: синхронизация выключена,
      // а изменения схемы приезжают миграциями (при старте или отдельной командой).
      synchronize: env.database.synchronize,
      migrationsRun: env.database.migrationsRun,
      logging: false,
      retryAttempts: 10,
      retryDelay: 2_000,
    }),
    OrdersModule,
  ],
})
export class AppModule {}
