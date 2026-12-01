import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Базовая схема заказов — то, что `synchronize` создаёт из `OrderEntity`.
 *
 * Нужна, чтобы окружение без `DB_SYNCHRONIZE` (прод) можно было поднять с нуля
 * и дальше менять схему только миграциями. DDL снят с базы, которую построил сам
 * TypeORM (`typeorm schema:sync`), вместе с его именами констант `PK_…` / `UQ_…`,
 * так что результат миграций совпадает со схемой от `synchronize` один в один.
 *
 * Все операторы идемпотентны: база, где таблицу уже создал `synchronize` (демо),
 * пропускает существующие объекты, а не падает.
 */
export class CreateOrdersSchema1796000000000 implements MigrationInterface {
  name = 'CreateOrdersSchema1796000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // `uuid_generate_v4()` — значение по умолчанию для первичного ключа (`@PrimaryGeneratedColumn('uuid')`).
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "public"');

    await queryRunner.query(`
      DO $$
      BEGIN
        CREATE TYPE "public"."orders_status_enum" AS ENUM('new', 'in_progress', 'done');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END
      $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "orders" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "number" character varying(32) NOT NULL,
        "customer_name" character varying(160) NOT NULL,
        "status" "public"."orders_status_enum" NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "version" integer NOT NULL DEFAULT 1,
        CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_4e174e347d448617acdf98fef0d" UNIQUE ("number")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "orders"');
    await queryRunner.query('DROP TYPE IF EXISTS "public"."orders_status_enum"');
  }
}
