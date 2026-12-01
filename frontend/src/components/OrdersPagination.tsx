import { getOrdersTotalPages } from '@yurclick/api-types';
import { Pagination, Stack, Typography } from '@mui/material';

export interface OrdersPaginationProps {
  page: number;
  total: number;
  onPageChange: (page: number) => void;
}

/** Нумерация страниц: номер страницы хранится в URL и меняется без перезагрузки. */
export function OrdersPagination({ page, total, onPageChange }: OrdersPaginationProps) {
  const totalPages = getOrdersTotalPages(total);

  if (totalPages <= 1) {
    return null;
  }

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1}
      sx={{ alignItems: 'center', justifyContent: 'space-between' }}
    >
      <Typography variant="body2" color="text.secondary">
        Страница {page} из {totalPages}
      </Typography>
      <Pagination
        count={totalPages}
        page={page}
        onChange={(_event, value) => onPageChange(value)}
        color="primary"
        siblingCount={0}
        boundaryCount={1}
        showFirstButton
        showLastButton
        aria-label="Страницы списка заказов"
        getItemAriaLabel={(type, pageNumber) => {
          switch (type) {
            case 'page':
              return `Перейти на страницу ${pageNumber}`;
            case 'first':
              return 'Первая страница';
            case 'last':
              return 'Последняя страница';
            case 'next':
              return 'Следующая страница';
            default:
              return 'Предыдущая страница';
          }
        }}
      />
    </Stack>
  );
}
