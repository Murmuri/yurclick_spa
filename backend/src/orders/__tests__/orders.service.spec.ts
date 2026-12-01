import { ConflictException, NotFoundException } from '@nestjs/common';
import { ORDERS_PAGE_SIZE } from '@yurclick/api-types';
import type { Repository } from 'typeorm';

import { OrderEntity } from '../entities/order.entity';
import { OrdersService, escapeLikePattern } from '../services/orders.service';

interface QueryBuilderMock {
  andWhere: jest.Mock;
  orderBy: jest.Mock;
  skip: jest.Mock;
  take: jest.Mock;
  getManyAndCount: jest.Mock;
}

interface UpdateQueryBuilderMock {
  update: jest.Mock;
  set: jest.Mock;
  where: jest.Mock;
  andWhere: jest.Mock;
  execute: jest.Mock;
}

interface RepositoryMock {
  createQueryBuilder: jest.Mock;
  findOne: jest.Mock;
  exists: jest.Mock;
}

const baseEntity: OrderEntity = {
  id: '6f1f0f2e-3f18-4a5a-9f2e-ecb1f9d4a001',
  number: 'ORD-1001',
  customerName: 'Анна Смирнова',
  status: 'new',
  createdAt: new Date('2026-01-01T09:00:00.000Z'),
  updatedAt: new Date('2026-01-02T10:30:00.000Z'),
  version: 1,
};

function createQueryBuilderMock(): QueryBuilderMock {
  const builder: QueryBuilderMock = {
    andWhere: jest.fn(),
    orderBy: jest.fn(),
    skip: jest.fn(),
    take: jest.fn(),
    getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
  };

  builder.andWhere.mockReturnValue(builder);
  builder.orderBy.mockReturnValue(builder);
  builder.skip.mockReturnValue(builder);
  builder.take.mockReturnValue(builder);

  return builder;
}

function createUpdateQueryBuilderMock(): UpdateQueryBuilderMock {
  const builder: UpdateQueryBuilderMock = {
    update: jest.fn(),
    set: jest.fn(),
    where: jest.fn(),
    andWhere: jest.fn(),
    execute: jest.fn().mockResolvedValue({ affected: 1 }),
  };

  builder.update.mockReturnValue(builder);
  builder.set.mockReturnValue(builder);
  builder.where.mockReturnValue(builder);
  builder.andWhere.mockReturnValue(builder);

  return builder;
}

describe('OrdersService', () => {
  let builder: QueryBuilderMock;
  let updateBuilder: UpdateQueryBuilderMock;
  let repository: RepositoryMock;
  let service: OrdersService;

  beforeEach(() => {
    builder = createQueryBuilderMock();
    updateBuilder = createUpdateQueryBuilderMock();
    repository = {
      // `findAll` строит select-запрос с алиасом, `updateStatus` — update без алиаса.
      createQueryBuilder: jest.fn((alias?: string) => (alias === undefined ? updateBuilder : builder)),
      findOne: jest.fn(),
      exists: jest.fn(),
    };
    service = new OrdersService(repository as unknown as Repository<OrderEntity>);
  });

  describe('findAll', () => {
    it('по умолчанию сортирует по номеру по убыванию и отдаёт первую страницу', async () => {
      builder.getManyAndCount.mockResolvedValue([[baseEntity], 42]);

      const result = await service.findAll();

      expect(repository.createQueryBuilder).toHaveBeenCalledWith('o');
      expect(builder.orderBy).toHaveBeenCalledWith('o.number', 'DESC');
      expect(builder.skip).toHaveBeenCalledWith(0);
      expect(builder.take).toHaveBeenCalledWith(ORDERS_PAGE_SIZE);
      expect(builder.andWhere).not.toHaveBeenCalled();
      expect(result).toEqual({
        total: 42,
        items: [
          {
            id: baseEntity.id,
            number: 'ORD-1001',
            customerName: 'Анна Смирнова',
            status: 'new',
            createdAt: '2026-01-01T09:00:00.000Z',
            updatedAt: '2026-01-02T10:30:00.000Z',
            version: 1,
          },
        ],
      });
    });

    it('ищет по номеру заказа и имени покупателя через ILIKE', async () => {
      await service.findAll({ q: '  анна  ' });

      expect(builder.andWhere).toHaveBeenCalledWith('(o.number ILIKE :pattern OR o.customer_name ILIKE :pattern)', {
        pattern: '%анна%',
      });
    });

    it('экранирует спецсимволы LIKE в поисковой строке', async () => {
      await service.findAll({ q: '100%_\\' });

      expect(builder.andWhere).toHaveBeenCalledWith(expect.any(String), {
        pattern: `%${escapeLikePattern('100%_\\')}%`,
      });
      expect(escapeLikePattern('100%_\\')).toBe('100\\%\\_\\\\');
    });

    it('не добавляет поиск, если строка состоит из пробелов', async () => {
      await service.findAll({ q: '   ' });

      expect(builder.andWhere).not.toHaveBeenCalled();
    });

    it('фильтрует по статусу и сортирует по возрастанию', async () => {
      await service.findAll({ status: 'in_progress', sort: 'asc' });

      expect(builder.andWhere).toHaveBeenCalledWith('o.status = :status', { status: 'in_progress' });
      expect(builder.orderBy).toHaveBeenCalledWith('o.number', 'ASC');
    });

    it('пересчитывает skip для запрошенной страницы', async () => {
      builder.getManyAndCount.mockResolvedValue([[], 42]);

      await service.findAll({ page: 3 });

      expect(builder.skip).toHaveBeenCalledWith(2 * ORDERS_PAGE_SIZE);
      expect(builder.take).toHaveBeenCalledWith(ORDERS_PAGE_SIZE);
    });

    it('некорректный номер страницы приводит к первой странице', async () => {
      await service.findAll({ page: 0 });
      expect(builder.skip).toHaveBeenCalledWith(0);
    });

    it('неизвестная сортировка откатывается к значению по умолчанию', async () => {
      await service.findAll({ sort: 'unknown' as never });

      expect(builder.orderBy).toHaveBeenCalledWith('o.number', 'DESC');
    });

    it('возвращает total после фильтрации, до пагинации', async () => {
      builder.getManyAndCount.mockResolvedValue([[baseEntity], 17]);

      const result = await service.findAll({ status: 'new', page: 5 });

      expect(result.total).toBe(17);
      expect(result.items).toHaveLength(1);
    });
  });

  describe('updateStatus', () => {
    it('обновляет статус условным UPDATE по версии и возвращает свежий заказ', async () => {
      const updatedEntity: OrderEntity = { ...baseEntity, status: 'done', version: 2 };

      updateBuilder.execute.mockResolvedValue({ affected: 1 });
      repository.findOne.mockResolvedValue(updatedEntity);

      const result = await service.updateStatus(baseEntity.id, 'done', 1);

      expect(updateBuilder.update).toHaveBeenCalledWith(OrderEntity);
      expect(updateBuilder.set).toHaveBeenCalledWith({ status: 'done' });
      expect(updateBuilder.where).toHaveBeenCalledWith('id = :id', { id: baseEntity.id });
      expect(updateBuilder.andWhere).toHaveBeenCalledWith('version = :version', { version: 1 });
      expect(repository.findOne).toHaveBeenCalledWith({ where: { id: baseEntity.id } });
      expect(result).toEqual({
        id: updatedEntity.id,
        number: 'ORD-1001',
        customerName: 'Анна Смирнова',
        status: 'done',
        createdAt: '2026-01-01T09:00:00.000Z',
        updatedAt: '2026-01-02T10:30:00.000Z',
        version: 2,
      });
    });

    it('передаёт параметры версии отдельно от текста запроса', async () => {
      updateBuilder.execute.mockResolvedValue({ affected: 1 });
      repository.findOne.mockResolvedValue({ ...baseEntity, version: 2 });

      await service.updateStatus(baseEntity.id, 'done', 7);

      // Значения уходят параметрами: подстановки в SQL-строку нет.
      expect(updateBuilder.andWhere).toHaveBeenCalledWith('version = :version', { version: 7 });
    });

    it('бросает ConflictException, если версия устарела', async () => {
      updateBuilder.execute.mockResolvedValue({ affected: 0 });
      repository.exists.mockResolvedValue(true);

      await expect(service.updateStatus(baseEntity.id, 'done', 1)).rejects.toBeInstanceOf(ConflictException);
      expect(repository.findOne).not.toHaveBeenCalled();
    });

    it('бросает NotFoundException, если заказа нет', async () => {
      updateBuilder.execute.mockResolvedValue({ affected: 0 });
      repository.exists.mockResolvedValue(false);

      await expect(service.updateStatus('missing', 'done', 1)).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.findOne).not.toHaveBeenCalled();
    });
  });
});
