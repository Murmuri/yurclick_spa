import { ORDERS_QUERY_MAX_LENGTH, type Order, type OrdersListResponse } from '@yurclick/api-types';
import { ThemeProvider } from '@mui/material';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, MemoryRouter, RouterProvider, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from '../App';
import { ApiError } from '../api/http';
import { theme } from '../theme';

vi.mock('../api/orders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/orders')>();

  return { ...actual, fetchOrders: vi.fn(), patchOrderStatus: vi.fn() };
});

import { fetchOrders, patchOrderStatus } from '../api/orders';

const fetchOrdersMock = vi.mocked(fetchOrders);
const patchOrderStatusMock = vi.mocked(patchOrderStatus);

const SEARCH_FIELD_NAME = 'Поиск по номеру заказа или имени покупателя';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-1',
    number: 'ORD-1001',
    customerName: 'Анна Смирнова',
    status: 'new',
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
    version: 1,
    ...overrides,
  };
}

function makeResponse(items: Order[], total: number = items.length): OrdersListResponse {
  return { items, total };
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolveFn, rejectFn) => {
    resolve = resolveFn;
    reject = rejectFn;
  });

  return { promise, resolve, reject };
}

function LocationProbe() {
  const location = useLocation();

  return <div data-testid="location">{decodeURIComponent(location.search)}</div>;
}

function renderOrdersPage(initialEntry = '/') {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <App />
        <LocationProbe />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

function currentSearch(): string {
  return screen.getByTestId('location').textContent ?? '';
}

function getSearchField(): HTMLElement {
  return screen.getByRole('textbox', { name: SEARCH_FIELD_NAME });
}

function getStatusSelect(): HTMLElement {
  return screen.getByRole('combobox', { name: 'Статус' });
}

function getSortSelect(): HTMLElement {
  return screen.getByRole('combobox', { name: 'Сортировка' });
}

async function selectOption(user: ReturnType<typeof userEvent.setup>, select: HTMLElement, option: string) {
  await user.click(select);
  await user.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  fetchOrdersMock.mockReset();
  patchOrderStatusMock.mockReset();
});

describe('Список заказов', () => {
  it('показывает заглушку во время первой загрузки, затем таблицу и сводку', async () => {
    const pending = deferred<OrdersListResponse>();
    fetchOrdersMock.mockReturnValue(pending.promise);

    renderOrdersPage('/?q=анна&status=new&sort=asc&page=2');

    expect(screen.getByRole('status')).toHaveTextContent('Загружаем заказы…');
    expect(screen.getByTestId('orders-skeleton')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await act(async () => {
      pending.resolve(makeResponse([makeOrder()], 9));
    });

    expect(await screen.findByText('ORD-1001')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Список заказов' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Показано 9–9 из 9');
    expect(fetchOrdersMock).toHaveBeenCalledTimes(1);
    expect(fetchOrdersMock.mock.calls[0]?.[0]).toEqual({ q: 'анна', status: 'new', sort: 'asc', page: 2 });
  });

  it('игнорирует запоздавший ответ на устаревший запрос — даже если он пришёл с ошибкой', async () => {
    const user = userEvent.setup();
    const slowResponse = deferred<OrdersListResponse>();
    const fastResponse = deferred<OrdersListResponse>();

    fetchOrdersMock
      .mockResolvedValueOnce(makeResponse([makeOrder({ id: 'initial', number: 'ORD-0001' })], 1))
      .mockReturnValueOnce(slowResponse.promise)
      .mockReturnValueOnce(fastResponse.promise)
      .mockReturnValue(new Promise<OrdersListResponse>(() => undefined));

    renderOrdersPage();

    await screen.findByText('ORD-0001');

    await user.type(getSearchField(), 'ан');
    await waitFor(() => expect(fetchOrdersMock).toHaveBeenCalledTimes(2));
    expect(fetchOrdersMock.mock.calls[1]?.[0]).toEqual({ q: 'ан', status: null, sort: 'desc', page: 1 });

    await user.type(getSearchField(), 'на');
    await waitFor(() => expect(fetchOrdersMock).toHaveBeenCalledTimes(3));
    expect(fetchOrdersMock.mock.calls[2]?.[0]).toEqual({ q: 'анна', status: null, sort: 'desc', page: 1 });

    // Быстрый ответ на актуальный запрос «анна» приходит первым.
    await act(async () => {
      fastResponse.resolve(makeResponse([makeOrder({ id: 'ann-1', number: 'ORD-2001' })], 1));
    });
    expect(await screen.findByText('ORD-2001')).toBeInTheDocument();

    // Запоздавший и неуспешный ответ на «ан» не должен ни перезаписать список, ни показать ошибку.
    await act(async () => {
      slowResponse.reject(new ApiError('Запрос отклонён демо-инструментом', 503));
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('ORD-2001')).toBeInTheDocument();
    expect(currentSearch()).toBe('?q=анна');
  });

  it('берёт состояние из URL и сбрасывает страницу при смене фильтра', async () => {
    const user = userEvent.setup();
    fetchOrdersMock.mockResolvedValue(makeResponse([makeOrder()], 20));

    renderOrdersPage('/?q=анна&status=new&sort=asc&page=2');

    expect(await screen.findByText('ORD-1001')).toBeInTheDocument();
    expect(fetchOrdersMock.mock.calls[0]?.[0]).toEqual({ q: 'анна', status: 'new', sort: 'asc', page: 2 });
    expect(getStatusSelect()).toHaveTextContent('Новый');
    expect(getSortSelect()).toHaveTextContent('Сначала старые');

    await selectOption(user, getStatusSelect(), 'Выполнен');

    await waitFor(() => expect(currentSearch()).toBe('?q=анна&status=done&sort=asc'));
    await waitFor(() =>
      expect(fetchOrdersMock).toHaveBeenLastCalledWith({ q: 'анна', status: 'done', sort: 'asc', page: 1 }),
    );
  });
  it('меняет страницу через пагинацию, не трогая фильтры', async () => {
    const user = userEvent.setup();
    fetchOrdersMock.mockResolvedValue(makeResponse([makeOrder()], 20));

    renderOrdersPage('/?q=анна&sort=asc');

    expect(await screen.findByText('ORD-1001')).toBeInTheDocument();
    expect(screen.getByText('Страница 1 из 3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Перейти на страницу 2' }));

    await waitFor(() => expect(currentSearch()).toBe('?q=анна&sort=asc&page=2'));
    await waitFor(() =>
      expect(fetchOrdersMock).toHaveBeenLastCalledWith({ q: 'анна', status: null, sort: 'asc', page: 2 }),
    );
    expect(await screen.findByText('Страница 2 из 3')).toBeInTheDocument();
  });

  it('восстанавливает состояние списка кнопками истории браузера', async () => {
    const user = userEvent.setup();
    fetchOrdersMock.mockResolvedValue(makeResponse([makeOrder()], 10));

    const router = createMemoryRouter(
      [
        {
          path: '*',
          element: (
            <>
              <App />
              <LocationProbe />
            </>
          ),
        },
      ],
      { initialEntries: ['/'] },
    );

    render(
      <ThemeProvider theme={theme}>
        <RouterProvider router={router} />
      </ThemeProvider>,
    );

    await screen.findByText('ORD-1001');
    await selectOption(user, getStatusSelect(), 'В работе');
    await waitFor(() => expect(router.state.location.search).toBe('?status=in_progress'));

    await selectOption(user, getSortSelect(), 'Сначала старые');
    await waitFor(() => expect(router.state.location.search).toBe('?status=in_progress&sort=asc'));

    await act(async () => {
      await router.navigate(-1);
    });
    await waitFor(() => expect(router.state.location.search).toBe('?status=in_progress'));
    await waitFor(() =>
      expect(fetchOrdersMock).toHaveBeenLastCalledWith({ q: '', status: 'in_progress', sort: 'desc', page: 1 }),
    );

    await act(async () => {
      await router.navigate(1);
    });
    await waitFor(() => expect(router.state.location.search).toBe('?status=in_progress&sort=asc'));
    await waitFor(() =>
      expect(fetchOrdersMock).toHaveBeenLastCalledWith({ q: '', status: 'in_progress', sort: 'asc', page: 1 }),
    );
  });
});

describe('Смена статуса заказа', () => {
  it('сохраняет статус, обновляет список и уходит на предыдущую страницу, если текущая опустела', async () => {
    const user = userEvent.setup();

    fetchOrdersMock
      .mockResolvedValueOnce(makeResponse([makeOrder({ id: 'only-item', number: 'ORD-1001' })], 9))
      .mockResolvedValueOnce(makeResponse([], 8))
      .mockResolvedValue(makeResponse([makeOrder({ id: 'page-1-item', number: 'ORD-1002' })], 8));
    patchOrderStatusMock.mockResolvedValue(makeOrder({ id: 'only-item', status: 'in_progress' }));

    renderOrdersPage('/?status=new&page=2');

    await user.click(await screen.findByRole('button', { name: 'Изменить статус заказа ORD-1001' }));
    await user.click(await screen.findByRole('menuitem', { name: 'В работе' }));

    await waitFor(() => expect(patchOrderStatusMock).toHaveBeenCalledWith('only-item', 'in_progress', 1));
    await waitFor(() => expect(fetchOrdersMock).toHaveBeenCalledTimes(3));
    expect(fetchOrdersMock.mock.calls[2]?.[0]).toEqual({ q: '', status: 'new', sort: 'desc', page: 1 });

    expect(await screen.findByText('ORD-1002')).toBeInTheDocument();
    expect(currentSearch()).toBe('?status=new');
    expect(screen.getByRole('status')).toHaveTextContent('Показано 1–1 из 8');
  });

  it('при отказе API оставляет прежний статус, показывает ошибку рядом с заказом и позволяет повторить', async () => {
    const user = userEvent.setup();

    fetchOrdersMock.mockResolvedValue(makeResponse([makeOrder()], 1));
    patchOrderStatusMock
      .mockRejectedValueOnce(new ApiError('Демонстрационный сбой при сохранении', 503))
      .mockResolvedValueOnce(makeOrder({ status: 'in_progress' }));

    renderOrdersPage();

    await user.click(await screen.findByRole('button', { name: 'Изменить статус заказа ORD-1001' }));
    await user.click(await screen.findByRole('menuitem', { name: 'В работе' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Статус не изменён');
    expect(alert).toHaveTextContent('Демонстрационный сбой при сохранении');
    expect(within(alert).getByRole('button', { name: 'Повторить' })).toBeInTheDocument();

    // Статус в списке остался прежним, список не перезапрашивался.
    expect(screen.getByText('Новый')).toBeInTheDocument();
    expect(fetchOrdersMock).toHaveBeenCalledTimes(1);

    await user.click(within(alert).getByRole('button', { name: 'Повторить' }));

    await waitFor(() => expect(patchOrderStatusMock).toHaveBeenCalledTimes(2));
    expect(patchOrderStatusMock).toHaveBeenLastCalledWith('order-1', 'in_progress', 1);
    await waitFor(() => expect(fetchOrdersMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('показывает новый статус сразу и блокирует строку, пока идёт сохранение', async () => {
    const user = userEvent.setup();
    const pendingPatch = deferred<Order>();

    fetchOrdersMock
      .mockResolvedValueOnce(makeResponse([makeOrder()], 1))
      .mockResolvedValue(makeResponse([makeOrder({ status: 'in_progress' })], 1));
    patchOrderStatusMock.mockReturnValue(pendingPatch.promise);

    renderOrdersPage();

    await user.click(await screen.findByRole('button', { name: 'Изменить статус заказа ORD-1001' }));
    await user.click(await screen.findByRole('menuitem', { name: 'В работе' }));

    const actionButton = screen.getByRole('button', { name: 'Изменить статус заказа ORD-1001' });
    await waitFor(() => expect(actionButton).toHaveAttribute('aria-disabled', 'true'));
    expect(screen.getByText('Сохраняем «В работе»…')).toBeInTheDocument();

    // Кнопка остаётся в фокусе: настоящий disabled «выбросил» бы клавиатурного оператора на body.
    expect(actionButton).toHaveFocus();

    // Повторное нажатие во время сохранения не открывает меню и не шлёт второй запрос.
    await user.click(actionButton);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(patchOrderStatusMock).toHaveBeenCalledTimes(1);

    // Оптимистичное обновление: статус в строке меняется, не дожидаясь ответа сервера.
    const row = screen.getByRole('row', { name: /ORD-1001/ });
    expect(within(row).getByText('В работе')).toBeInTheDocument();
    expect(within(row).queryByText('Новый')).not.toBeInTheDocument();

    await act(async () => {
      pendingPatch.resolve(makeOrder({ status: 'in_progress' }));
    });

    await waitFor(() => expect(actionButton).toHaveAttribute('aria-disabled', 'false'));
    await waitFor(() => expect(fetchOrdersMock).toHaveBeenCalledTimes(2));
    expect(within(row).getByText('В работе')).toBeInTheDocument();
  });

  it('откатывает оптимистичный статус, если сервер отклонил изменение', async () => {
    const user = userEvent.setup();
    const pendingPatch = deferred<Order>();

    fetchOrdersMock.mockResolvedValue(makeResponse([makeOrder()], 1));
    patchOrderStatusMock.mockReturnValue(pendingPatch.promise);

    renderOrdersPage();

    await user.click(await screen.findByRole('button', { name: 'Изменить статус заказа ORD-1001' }));
    await user.click(await screen.findByRole('menuitem', { name: 'В работе' }));

    const row = screen.getByRole('row', { name: /ORD-1001/ });
    await waitFor(() => expect(within(row).getByText('В работе')).toBeInTheDocument());

    await act(async () => {
      pendingPatch.reject(new ApiError('Сервер недоступен', 0));
    });

    // Откат к статусу, подтверждённому сервером, и предложение повторить.
    await waitFor(() => expect(within(row).getByText('Новый')).toBeInTheDocument());
    expect(await screen.findByRole('alert')).toHaveTextContent('Статус не изменён');
    expect(fetchOrdersMock).toHaveBeenCalledTimes(1);
  });

  it('при конфликте версий показывает актуальный статус и не предлагает повтор', async () => {
    const user = userEvent.setup();

    fetchOrdersMock
      .mockResolvedValueOnce(makeResponse([makeOrder({ version: 1 })], 1))
      .mockResolvedValue(makeResponse([makeOrder({ status: 'done', version: 2 })], 1));
    patchOrderStatusMock.mockRejectedValue(
      new ApiError('Заказ изменён другим оператором. Обновите список и повторите.', 409),
    );

    renderOrdersPage();

    await user.click(await screen.findByRole('button', { name: 'Изменить статус заказа ORD-1001' }));
    await user.click(await screen.findByRole('menuitem', { name: 'В работе' }));

    // Версия из списка уходит на сервер вместе со статусом.
    expect(patchOrderStatusMock).toHaveBeenCalledWith('order-1', 'in_progress', 1);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Заказ изменён другим оператором');

    // Повтор со старой версией снова получил бы 409 — кнопки «Повторить» нет.
    expect(within(alert).queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument();

    // Список перезапрашивается, чтобы оператор увидел актуальные данные.
    await waitFor(() => expect(fetchOrdersMock).toHaveBeenCalledTimes(2));

    // В строке заказа теперь серверный статус, а не оптимистичный «В работе».
    const row = screen.getByRole('rowheader', { name: 'ORD-1001' }).closest('tr');
    expect(row).not.toBeNull();
    await waitFor(() => expect(within(row as HTMLElement).getByText('Выполнен')).toBeInTheDocument());
  });
});

describe('Ошибки, пустой результат и доступность', () => {
  it('показывает ошибку загрузки и повторяет запрос с теми же параметрами', async () => {
    const user = userEvent.setup();

    fetchOrdersMock
      .mockRejectedValueOnce(new ApiError('Сервер недоступен', 0))
      .mockResolvedValueOnce(makeResponse([makeOrder()], 1));

    renderOrdersPage('/?q=анна&status=new');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Не удалось загрузить заказы');
    expect(alert).toHaveTextContent('Сервер недоступен');
    expect(screen.getByRole('status')).toHaveTextContent('Список заказов не загружен');
    expect(currentSearch()).toBe('?q=анна&status=new');

    await user.click(within(alert).getByRole('button', { name: 'Повторить' }));

    await waitFor(() => expect(fetchOrdersMock).toHaveBeenCalledTimes(2));
    expect(fetchOrdersMock.mock.calls[1]?.[0]).toEqual({ q: 'анна', status: 'new', sort: 'desc', page: 1 });
    expect(await screen.findByText('ORD-1001')).toBeInTheDocument();
  });

  it('показывает пустой результат и сбрасывает фильтры', async () => {
    const user = userEvent.setup();
    fetchOrdersMock.mockResolvedValue(makeResponse([], 0));

    renderOrdersPage('/?q=zzz&status=done');

    expect(await screen.findByText('Заказы не найдены')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Ничего не найдено');

    const emptyState = screen.getByTestId('orders-empty-state');
    await user.click(within(emptyState).getByRole('button', { name: 'Сбросить фильтры' }));

    await waitFor(() => expect(currentSearch()).toBe(''));
    await waitFor(() =>
      expect(fetchOrdersMock).toHaveBeenLastCalledWith({ q: '', status: null, sort: 'desc', page: 1 }),
    );
    expect(getSearchField()).toHaveValue('');
    expect(getStatusSelect()).toHaveTextContent('Все статусы');
  });

  it('позволяет дойти до смены статуса с клавиатуры', async () => {
    const user = userEvent.setup();
    fetchOrdersMock.mockResolvedValue(makeResponse([makeOrder()], 1));

    renderOrdersPage();
    await screen.findByText('ORD-1001');

    await user.click(getSearchField());
    await user.tab();
    expect(getStatusSelect()).toHaveFocus();

    await user.tab();
    expect(getSortSelect()).toHaveFocus();

    await user.tab();
    const actionButton = screen.getByRole('button', { name: 'Изменить статус заказа ORD-1001' });
    expect(actionButton).toHaveFocus();

    await user.keyboard('{Enter}');
    const menuItem = await screen.findByRole('menuitem', { name: 'В работе' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(menuItem).not.toBeInTheDocument());
    expect(actionButton).toHaveFocus();
  });

  it('ограничивает длину поиска тем же лимитом, что и контракт API', async () => {
    fetchOrdersMock.mockResolvedValue(makeResponse([makeOrder()], 1));

    renderOrdersPage('?q=анна');
    await screen.findByText('ORD-1001');

    expect(getSearchField()).toHaveAttribute('maxlength', String(ORDERS_QUERY_MAX_LENGTH));
  });

  it('приводит страницу из URL к границам контракта, а не к ошибке', async () => {
    fetchOrdersMock.mockResolvedValueOnce(makeResponse([], 25)).mockResolvedValue(makeResponse([makeOrder()], 25));

    renderOrdersPage('/?page=10001');

    expect(fetchOrdersMock.mock.calls[0]?.[0]).toEqual({ q: '', status: null, sort: 'desc', page: 10_000 });

    // Страница за пределами списка: приложение открывает последнюю доступную.
    await waitFor(() => expect(currentSearch()).toBe('?page=4'));
    await waitFor(() =>
      expect(fetchOrdersMock).toHaveBeenLastCalledWith({ q: '', status: null, sort: 'desc', page: 4 }),
    );
  });
});
