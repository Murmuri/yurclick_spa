import { Button, Paper, Stack, Typography } from '@mui/material';

export interface OrdersEmptyStateProps {
  hasActiveFilters: boolean;
  onReset: () => void;
}

/** Пустой результат поиска/фильтра — с понятным следующим шагом. */
export function OrdersEmptyState({ hasActiveFilters, onReset }: OrdersEmptyStateProps) {
  return (
    <Paper
      variant="outlined"
      data-testid="orders-empty-state"
      sx={{ p: { xs: 3, sm: 4 }, borderRadius: 2, textAlign: 'center' }}
    >
      <Stack spacing={1.5} sx={{ alignItems: 'center' }}>
        <Typography component="h2" variant="h6">
          Заказы не найдены
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
          Попробуйте изменить поисковый запрос или выбрать другой статус.
        </Typography>
        {hasActiveFilters ? (
          <Button variant="contained" onClick={onReset}>
            Сбросить фильтры
          </Button>
        ) : null}
      </Stack>
    </Paper>
  );
}
