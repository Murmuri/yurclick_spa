import { Paper, Stack, Typography } from '@mui/material';

import { OrderStatusAction } from './OrderStatusAction';
import { OrderStatusChip } from './OrderStatusChip';
import { OrderStatusUpdateError } from './OrderStatusUpdateError';
import type { OrdersListProps } from './ordersListTypes';

/** Карточки заказов — компактное представление для узких экранов (от 390 px). */
export function OrdersCards({ orders, getPendingStatus, getError, onStatusSelect, onRetry }: OrdersListProps) {
  return (
    <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }} aria-label="Список заказов">
      {orders.map((order) => {
        const pendingStatus = getPendingStatus(order.id);
        const error = getError(order.id);

        return (
          <Paper
            component="li"
            key={order.id}
            variant="outlined"
            sx={{ p: 2, borderRadius: 2 }}
            aria-busy={pendingStatus !== null}
          >
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {order.number}
                </Typography>
                <OrderStatusChip status={order.status} />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {order.customerName}
              </Typography>
              <OrderStatusAction order={order} pendingStatus={pendingStatus} onSelect={onStatusSelect} fullWidth />
              {error ? (
                <OrderStatusUpdateError
                  orderNumber={order.number}
                  attemptedStatus={error.attemptedStatus}
                  message={error.message}
                  canRetry={error.canRetry}
                  onRetry={() => onRetry(order.id)}
                />
              ) : null}
            </Stack>
          </Paper>
        );
      })}
    </Stack>
  );
}
