import { ORDERS_PAGE_SIZE } from '@yurclick/api-types';
import { Paper, Skeleton, Stack } from '@mui/material';

/** Плейсхолдер на время первой загрузки: сохраняет высоту будущего списка. */
export function OrdersListSkeleton() {
  return (
    <Paper variant="outlined" data-testid="orders-skeleton" sx={{ p: 2, borderRadius: 2 }}>
      <Stack spacing={1.5} aria-hidden="true">
        {Array.from({ length: ORDERS_PAGE_SIZE }, (_, index) => (
          <Skeleton key={index} variant="rounded" height={44} />
        ))}
      </Stack>
    </Paper>
  );
}
