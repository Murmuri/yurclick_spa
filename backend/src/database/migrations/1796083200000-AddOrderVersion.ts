import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Добавляет колонку `version` для оптимистичной блокировки `PATCH /orders/:id`.
 *
 * `DEFAULT 1` нужен, чтобы `NOT NULL` применился к уже заполненной таблице: все
 * существующие заказы получают версию 1, а дальше TypeORM увеличивает её при каждом
 * обновлении. `IF NOT EXISTS` делает миграцию безопасной для демо-баз, где колонку уже
 * создал `DB_SYNCHRONIZE=true` — повторный запуск не падает.
 */
export class AddOrderVersion1796083200000 implements MigrationInterface {
  name = 'AddOrderVersion1796083200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "version" integer NOT NULL DEFAULT 1');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "orders" DROP COLUMN IF EXISTS "version"');
  }
}
