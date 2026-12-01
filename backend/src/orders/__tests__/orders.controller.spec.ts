import { ConflictException, NotFoundException, ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Order, OrdersListResponse } from '@yurclick/api-types';
import request from 'supertest';

import { OrdersController } from '../controllers/orders.controller';
import { OrdersService } from '../services/orders.service';

const ORDER_ID = '6f1f0f2e-3f18-4a5a-9f2e-ecb1f9d4a001';

const emptyList: OrdersListResponse = { items: [], total: 0 };

const updatedOrder: Order = {
  id: ORDER_ID,
  number: 'ORD-1001',
  customerName: 'Анна Смирнова',
  status: 'done',
  createdAt: '2026-01-01T09:00:00.000Z',
  updatedAt: '2026-01-02T10:30:00.000Z',
  version: 2,
};

describe('OrdersController (HTTP)', () => {
  let app: INestApplication;
  const ordersService = {
    findAll: jest.fn(),
    updateStatus: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [{ provide: OrdersService, useValue: ordersService }],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });

  beforeEach(() => {
    ordersService.findAll.mockReset().mockResolvedValue(emptyList);
    ordersService.updateStatus.mockReset().mockResolvedValue(updatedOrder);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /orders', () => {
    it('отдаёт список и подставляет значения по умолчанию', async () => {
      const response = await request(app.getHttpServer()).get('/orders').expect(200);

      expect(response.body).toEqual(emptyList);
      expect(ordersService.findAll).toHaveBeenCalledWith(expect.objectContaining({ sort: 'desc', page: 1 }));
    });

    it('прокидывает q, status, sort и page в сервис', async () => {
      await request(app.getHttpServer())
        .get('/orders')
        .query({ q: 'Анна', status: 'new', sort: 'asc', page: '2' })
        .expect(200);

      expect(ordersService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'Анна', status: 'new', sort: 'asc', page: 2 }),
      );
    });

    it('отклоняет неизвестный статус', async () => {
      const response = await request(app.getHttpServer()).get('/orders?status=archived').expect(400);

      expect(JSON.stringify(response.body.message)).toContain('status');
      expect(ordersService.findAll).not.toHaveBeenCalled();
    });

    it('отклоняет неизвестную сортировку', async () => {
      await request(app.getHttpServer()).get('/orders?sort=price').expect(400);
    });

    it('отклоняет страницу меньше первой', async () => {
      await request(app.getHttpServer()).get('/orders?page=0').expect(400);
    });

    it('отклоняет нечисловую страницу', async () => {
      await request(app.getHttpServer()).get('/orders?page=abc').expect(400);
    });

    it('отклоняет страницу больше максимальной', async () => {
      const response = await request(app.getHttpServer()).get('/orders?page=10001').expect(400);

      expect(JSON.stringify(response.body.message)).toContain('10000');
      expect(ordersService.findAll).not.toHaveBeenCalled();
    });

    it('принимает граничные значения контракта', async () => {
      await request(app.getHttpServer()).get('/orders?page=10000').expect(200);
      await request(app.getHttpServer())
        .get(`/orders?q=${'а'.repeat(120)}`)
        .expect(200);

      expect(ordersService.findAll).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'а'.repeat(120) }));
    });

    it('отклоняет поиск длиннее контракта', async () => {
      const response = await request(app.getHttpServer())
        .get(`/orders?q=${'а'.repeat(121)}`)
        .expect(400);

      expect(JSON.stringify(response.body.message)).toContain('120');
      expect(ordersService.findAll).not.toHaveBeenCalled();
    });

    it('трактует пустые необязательные параметры как отсутствующие', async () => {
      await request(app.getHttpServer()).get('/orders?status=&sort=&page=').expect(200);

      expect(ordersService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ status: undefined, sort: 'desc', page: 1 }),
      );
    });

    it('отклоняет неизвестные query-параметры', async () => {
      await request(app.getHttpServer()).get('/orders?limit=100').expect(400);
    });

    it('возвращает total после фильтрации, до пагинации', async () => {
      ordersService.findAll.mockResolvedValue({ items: [], total: 17 });

      const response = await request(app.getHttpServer()).get('/orders?status=new').expect(200);

      expect(response.body.total).toBe(17);
      expect(response.body.items).toEqual([]);
    });
  });

  describe('PATCH /orders/:id', () => {
    it('меняет статус и возвращает обновлённый заказ', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/orders/${ORDER_ID}`)
        .send({ status: 'done', version: 1 })
        .expect(200);

      expect(ordersService.updateStatus).toHaveBeenCalledWith(ORDER_ID, 'done', 1);
      expect(response.body).toEqual(updatedOrder);
      expect(response.body.version).toBe(2);
    });

    it('отклоняет неизвестный статус', async () => {
      await request(app.getHttpServer())
        .patch(`/orders/${ORDER_ID}`)
        .send({ status: 'archived', version: 1 })
        .expect(400);

      expect(ordersService.updateStatus).not.toHaveBeenCalled();
    });

    it('отклоняет пустое тело', async () => {
      await request(app.getHttpServer()).patch(`/orders/${ORDER_ID}`).send({}).expect(400);
    });

    it('не принимает изменение без версии: без неё блокировку не проверить', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/orders/${ORDER_ID}`)
        .send({ status: 'done' })
        .expect(400);

      expect(JSON.stringify(response.body.message)).toContain('version');
      expect(ordersService.updateStatus).not.toHaveBeenCalled();
    });

    it('отклоняет версию, которая не является целым числом', async () => {
      await request(app.getHttpServer())
        .patch(`/orders/${ORDER_ID}`)
        .send({ status: 'done', version: '1' })
        .expect(400);

      await request(app.getHttpServer()).patch(`/orders/${ORDER_ID}`).send({ status: 'done', version: 0 }).expect(400);

      expect(ordersService.updateStatus).not.toHaveBeenCalled();
    });

    it('отклоняет id, который не является UUID', async () => {
      await request(app.getHttpServer()).patch('/orders/42').send({ status: 'done', version: 1 }).expect(400);
    });

    it('возвращает 404, если заказа нет', async () => {
      ordersService.updateStatus.mockRejectedValue(new NotFoundException('Заказ не найден'));

      await request(app.getHttpServer()).patch(`/orders/${ORDER_ID}`).send({ status: 'done', version: 1 }).expect(404);
    });

    it('возвращает 409, если заказ успел измениться', async () => {
      ordersService.updateStatus.mockRejectedValue(
        new ConflictException('Заказ изменён другим оператором. Обновите список и повторите.'),
      );

      const response = await request(app.getHttpServer())
        .patch(`/orders/${ORDER_ID}`)
        .send({ status: 'done', version: 1 })
        .expect(409);

      expect(JSON.stringify(response.body.message)).toContain('изменён другим оператором');
    });

    it('не отдаёт удаление заказа', async () => {
      await request(app.getHttpServer()).delete(`/orders/${ORDER_ID}`).expect(404);
    });
  });
});
