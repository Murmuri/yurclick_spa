import { getAlternativeOrderStatuses, ORDER_STATUS_LABELS, type Order, type OrderStatus } from '@yurclick/api-types';
import { Button, CircularProgress, Menu, MenuItem } from '@mui/material';
import { useId, useState, type MouseEvent } from 'react';

export interface OrderStatusActionProps {
  order: Order;
  /** Статус, который сохраняется прямо сейчас; в это время меню не открывается. */
  pendingStatus: OrderStatus | null;
  onSelect: (orderId: string, status: OrderStatus, version: number) => void;
  fullWidth?: boolean;
}

/** Кнопка «Изменить статус» с меню доступных статусов и индикатором сохранения. */
export function OrderStatusAction({ order, pendingStatus, onSelect, fullWidth = false }: OrderStatusActionProps) {
  const [anchorElement, setAnchorElement] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const isOpen = anchorElement !== null;
  const isPending = pendingStatus !== null;

  const closeMenu = () => setAnchorElement(null);

  const handleOpenMenu = (event: MouseEvent<HTMLButtonElement>) => {
    // disabled здесь использовать нельзя: вместе с фокусом он «выкидывает» клавиатурного
    // оператора из таблицы на время запроса. Поэтому доступность выражается через
    // aria-disabled, а повторное открытие меню блокируется вручную.
    if (isPending) {
      return;
    }

    setAnchorElement(event.currentTarget);
  };

  const handleSelect = (status: OrderStatus) => {
    closeMenu();
    // Версия отправляется вместе со статусом: сервер запишет изменение, только если
    // заказ не успел измениться (иначе 409 и перезапрос списка).
    onSelect(order.id, status, order.version);
  };

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        fullWidth={fullWidth}
        aria-disabled={isPending}
        aria-label={`Изменить статус заказа ${order.number}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        startIcon={isPending ? <CircularProgress size={14} color="inherit" /> : undefined}
        onClick={handleOpenMenu}
      >
        {isPending ? `Сохраняем «${ORDER_STATUS_LABELS[pendingStatus]}»…` : 'Изменить статус'}
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchorElement}
        open={isOpen}
        onClose={closeMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ list: { 'aria-label': `Новый статус для заказа ${order.number}` } }}
      >
        {getAlternativeOrderStatuses(order.status).map((status) => (
          <MenuItem key={status} onClick={() => handleSelect(status)} sx={{ minWidth: 200 }}>
            {ORDER_STATUS_LABELS[status]}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
