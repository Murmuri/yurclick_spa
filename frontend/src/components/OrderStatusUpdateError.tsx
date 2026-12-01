import { ORDER_STATUS_LABELS, type OrderStatus } from '@yurclick/api-types';
import { Alert, AlertTitle, Button } from '@mui/material';

export interface OrderStatusUpdateErrorProps {
  orderNumber: string;
  attemptedStatus: OrderStatus;
  message: string;
  /** `409`: повтор с устаревшей версией не поможет, кнопка не нужна. */
  canRetry: boolean;
  onRetry: () => void;
}

/** Ошибка сохранения статуса показывается рядом с конкретным заказом. */
export function OrderStatusUpdateError({
  orderNumber,
  attemptedStatus,
  message,
  canRetry,
  onRetry,
}: OrderStatusUpdateErrorProps) {
  return (
    <Alert
      severity="error"
      sx={{ alignItems: 'flex-start', '& .MuiAlert-message': { width: '100%' } }}
      action={
        canRetry ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            Повторить
          </Button>
        ) : undefined
      }
    >
      <AlertTitle sx={{ mb: 0.5 }}>Статус не изменён</AlertTitle>
      Не удалось сохранить статус «{ORDER_STATUS_LABELS[attemptedStatus]}» для заказа {orderNumber}. {message}
    </Alert>
  );
}
