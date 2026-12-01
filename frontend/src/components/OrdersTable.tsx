import { Fragment } from 'react';
import { Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';

import { OrderStatusAction } from './OrderStatusAction';
import { OrderStatusChip } from './OrderStatusChip';
import { OrderStatusUpdateError } from './OrderStatusUpdateError';
import type { OrdersListProps } from './ordersListTypes';

const COLUMNS_COUNT = 4;

/** Табличное представление списка заказов (широкий экран). */
export function OrdersTable({ orders, getPendingStatus, getError, onStatusSelect, onRetry }: OrdersListProps) {
  return (
    <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
      <Table aria-label="Список заказов">
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 160, fontWeight: 600 }}>Заказ</TableCell>
            <TableCell sx={{ fontWeight: 600 }}>Покупатель</TableCell>
            <TableCell sx={{ width: 150, fontWeight: 600 }}>Статус</TableCell>
            <TableCell align="right" sx={{ width: 230, fontWeight: 600 }}>
              Действие
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {orders.map((order) => {
            const pendingStatus = getPendingStatus(order.id);
            const error = getError(order.id);

            return (
              <Fragment key={order.id}>
                <TableRow hover aria-busy={pendingStatus !== null}>
                  <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                    {order.number}
                  </TableCell>
                  <TableCell>{order.customerName}</TableCell>
                  <TableCell>
                    <OrderStatusChip status={order.status} />
                  </TableCell>
                  <TableCell align="right">
                    <OrderStatusAction order={order} pendingStatus={pendingStatus} onSelect={onStatusSelect} />
                  </TableCell>
                </TableRow>
                {error ? (
                  <TableRow>
                    <TableCell colSpan={COLUMNS_COUNT} sx={{ pt: 0, border: 0 }}>
                      <OrderStatusUpdateError
                        orderNumber={order.number}
                        attemptedStatus={error.attemptedStatus}
                        message={error.message}
                        canRetry={error.canRetry}
                        onRetry={() => onRetry(order.id)}
                      />
                    </TableCell>
                  </TableRow>
                ) : null}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
