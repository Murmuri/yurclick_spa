import { CreateOrdersSchema1796000000000 } from './1796000000000-CreateOrdersSchema';
import { AddOrderVersion1796083200000 } from './1796083200000-AddOrderVersion';

/**
 * Миграции в порядке применения: используется и TypeORM CLI (`npm run migration:run`),
 * и стартом приложения при `DB_MIGRATIONS_RUN=true`.
 *
 * Порядок важен: сначала базовая схема (на пустой базе), затем колонка `version`
 * (на базе, созданной до её появления).
 */
export const migrations = [CreateOrdersSchema1796000000000, AddOrderVersion1796083200000];
