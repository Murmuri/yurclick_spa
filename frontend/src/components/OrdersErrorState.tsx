import { Alert, AlertTitle, Box, Button } from '@mui/material';

export interface OrdersErrorStateProps {
  message: string | null;
  onRetry: () => void;
}

/** Ошибка загрузки списка: сообщение и кнопка повтора того же запроса. */
export function OrdersErrorState({ message, onRetry }: OrdersErrorStateProps) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Повторить
        </Button>
      }
    >
      <AlertTitle>Не удалось загрузить заказы</AlertTitle>
      <Box component="span" sx={{ display: 'block' }}>
        {message ?? 'Повторите попытку.'}
      </Box>
    </Alert>
  );
}
