import { ORDER_STATUSES } from '@yurclick/api-types';
import type { OrderStatus } from '@yurclick/api-types';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn } from 'typeorm';

@Entity({ name: 'orders' })
export class OrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Номер заказа, уникальный, с ведущими нулями — лексикографическая сортировка совпадает с числовой. */
  @Column({ type: 'varchar', length: 32, unique: true })
  number!: string;

  @Column({ name: 'customer_name', type: 'varchar', length: 160 })
  customerName!: string;

  @Column({ type: 'enum', enum: [...ORDER_STATUSES], enumName: 'orders_status_enum' })
  status!: OrderStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  /**
   * Счётчик версий для оптимистичной блокировки. TypeORM увеличивает его при каждом
   * обновлении, а `PATCH /orders/:id` требует совпадения версии: если заказ успел
   * измениться, запись не пройдёт и клиент получит `409`.
   *
   * `default: 1` нужен, чтобы `synchronize` мог добавить колонку в уже заполненную
   * таблицу (демо-база) — иначе NOT NULL без значения не даст применить схему.
   */
  @VersionColumn({ default: 1 })
  version!: number;
}
