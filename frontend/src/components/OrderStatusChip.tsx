import { ORDER_STATUS_LABELS, type OrderStatus } from '@yurclick/api-types';
import { Chip } from '@mui/material';

const STATUS_COLORS: Record<OrderStatus, 'info' | 'warning' | 'success'> = {
  new: 'info',
  in_progress: 'warning',
  done: 'success',
};

export interface OrderStatusChipProps {
  status: OrderStatus;
}

/** Статус заказа: цвет + текстовое название (цвет не единственный носитель смысла). */
export function OrderStatusChip({ status }: OrderStatusChipProps) {
  return (
    <Chip
      size="small"
      label={ORDER_STATUS_LABELS[status]}
      color={STATUS_COLORS[status]}
      variant="outlined"
      sx={{ fontWeight: 600 }}
    />
  );
}
