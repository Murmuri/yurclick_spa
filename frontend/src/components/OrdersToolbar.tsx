import {
  ORDERS_QUERY_MAX_LENGTH,
  ORDER_SORT_DIRECTIONS,
  ORDER_SORT_LABELS,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  type OrderSortDirection,
  type OrderStatus,
} from '@yurclick/api-types';
import { Button, FormControl, InputLabel, MenuItem, Paper, Select, Stack, TextField } from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';

const STATUS_ALL_VALUE = 'all';

export interface OrdersToolbarProps {
  searchValue: string;
  status: OrderStatus | null;
  sort: OrderSortDirection;
  hasActiveFilters: boolean;
  onSearchChange: (value: string) => void;
  onStatusChange: (status: OrderStatus | null) => void;
  onSortChange: (sort: OrderSortDirection) => void;
  onReset: () => void;
}

/** Поиск, фильтр по статусу и сортировка. Все изменения сразу отражаются в URL. */
export function OrdersToolbar({
  searchValue,
  status,
  sort,
  hasActiveFilters,
  onSearchChange,
  onStatusChange,
  onSortChange,
  onReset,
}: OrdersToolbarProps) {
  const handleStatusChange = (event: SelectChangeEvent) => {
    const value = event.target.value;
    onStatusChange(value === STATUS_ALL_VALUE ? null : (value as OrderStatus));
  };

  const handleSortChange = (event: SelectChangeEvent) => {
    onSortChange(event.target.value as OrderSortDirection);
  };

  return (
    <Paper
      component="section"
      aria-label="Поиск и фильтры"
      variant="outlined"
      sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}
    >
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        useFlexGap
        sx={{ flexWrap: 'wrap', alignItems: { xs: 'stretch', md: 'center' } }}
      >
        <TextField
          label="Поиск"
          placeholder="Номер заказа или покупатель"
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          size="small"
          sx={{ flex: { xs: '0 0 auto', md: '1 1 280px' }, minWidth: { xs: '100%', md: 260 } }}
          slotProps={{
            htmlInput: {
              'aria-label': 'Поиск по номеру заказа или имени покупателя',
              autoComplete: 'off',
              spellCheck: false,
              // Лимит из общего контракта: длиннее — сервер ответит 400.
              maxLength: ORDERS_QUERY_MAX_LENGTH,
            },
          }}
        />

        <FormControl size="small" sx={{ flex: '0 0 auto', minWidth: { xs: '100%', md: 170 } }}>
          <InputLabel id="orders-status-label">Статус</InputLabel>
          <Select
            labelId="orders-status-label"
            id="orders-status"
            label="Статус"
            value={status ?? STATUS_ALL_VALUE}
            onChange={handleStatusChange}
          >
            <MenuItem value={STATUS_ALL_VALUE}>Все статусы</MenuItem>
            {ORDER_STATUSES.map((option) => (
              <MenuItem key={option} value={option}>
                {ORDER_STATUS_LABELS[option]}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ flex: '0 0 auto', minWidth: { xs: '100%', md: 180 } }}>
          <InputLabel id="orders-sort-label">Сортировка</InputLabel>
          <Select
            labelId="orders-sort-label"
            id="orders-sort"
            label="Сортировка"
            value={sort}
            onChange={handleSortChange}
          >
            {ORDER_SORT_DIRECTIONS.map((option) => (
              <MenuItem key={option} value={option}>
                {ORDER_SORT_LABELS[option]}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Button onClick={onReset} disabled={!hasActiveFilters} sx={{ alignSelf: { xs: 'stretch', md: 'center' } }}>
          Сбросить фильтры
        </Button>
      </Stack>
    </Paper>
  );
}
