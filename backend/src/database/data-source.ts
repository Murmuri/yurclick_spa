import 'reflect-metadata';

import { DataSource } from 'typeorm';

import { env } from '../config/env';
import { OrderEntity } from '../orders/entities/order.entity';
import { migrations } from './migrations';

/**
 * Соединение для TypeORM CLI: `npm run migration:run` / `migration:revert` / `migration:show`.
 *
 * Параметры подключения берутся из того же `env`, что и у приложения, поэтому миграции и
 * рантайм всегда смотрят в одну базу. `synchronize` здесь всегда `false`: CLI не должен
 * менять схему — только применять миграции.
 *
 * Экспорт по умолчанию обязателен и должен быть единственным: CLI выбирает DataSource
 * среди экспортов модуля и падает, если их несколько.
 */
const appDataSource = new DataSource({
  type: 'postgres',
  host: env.database.host,
  port: env.database.port,
  username: env.database.username,
  password: env.database.password,
  database: env.database.name,
  entities: [OrderEntity],
  migrations,
  synchronize: false,
  logging: false,
});

export default appDataSource;
