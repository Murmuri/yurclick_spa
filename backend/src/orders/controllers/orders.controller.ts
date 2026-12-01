import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import type { Order, OrdersListResponse } from '@yurclick/api-types';

import { FindOrdersQueryDto } from '../dto/find-orders-query.dto';
import { UpdateOrderStatusDto } from '../dto/update-order-status.dto';
import { OrdersService } from '../services/orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /** GET /orders?q=&status=&sort=&page= */
  @Get()
  findAll(@Query() query: FindOrdersQueryDto): Promise<OrdersListResponse> {
    return this.ordersService.findAll(query);
  }

  /**
   * PATCH /orders/:id — меняет статус заказа и возвращает обновлённый заказ.
   * Если заказ изменился с момента чтения (`version` не совпала) — `409`.
   */
  @Patch(':id')
  updateStatus(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
    @Body() payload: UpdateOrderStatusDto,
  ): Promise<Order> {
    return this.ordersService.updateStatus(id, payload.status, payload.version);
  }
}
