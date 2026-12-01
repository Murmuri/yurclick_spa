/**
 * Контракты HTTP API сервиса заказов.
 *
 * Пакет используется и бэкендом (валидация, пагинация), и фронтендом (запросы, URL),
 * поэтому правила разбора параметров и формат ответов описаны в одном месте.
 */

/** Статусы заказа. */
export const ORDER_STATUSES = ['new', 'in_progress', 'done'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Человекочитаемые названия статусов. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Новый',
  in_progress: 'В работе',
  done: 'Выполнен',
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);
}

/** Статусы, которые можно выбрать вместо текущего. */
export function getAlternativeOrderStatuses(status: OrderStatus): OrderStatus[] {
  return ORDER_STATUSES.filter((candidate) => candidate !== status);
}

/** Направление сортировки по номеру заказа. */
export const ORDER_SORT_DIRECTIONS = ['desc', 'asc'] as const;

export type OrderSortDirection = (typeof ORDER_SORT_DIRECTIONS)[number];

/** По умолчанию новые номера заказов идут первыми. */
export const DEFAULT_ORDER_SORT: OrderSortDirection = 'desc';

export const ORDER_SORT_LABELS: Record<OrderSortDirection, string> = {
  desc: 'Сначала новые',
  asc: 'Сначала старые',
};

export function isOrderSortDirection(value: unknown): value is OrderSortDirection {
  return typeof value === 'string' && (ORDER_SORT_DIRECTIONS as readonly string[]).includes(value);
}

/** Размер страницы фиксирован контрактом API. */
export const ORDERS_PAGE_SIZE = 8;

export const DEFAULT_ORDERS_PAGE = 1;

/**
 * Ограничения `GET /orders`, общие для сервера и клиента.
 * Сервер валидирует их (иначе `400`), клиент приводит к ним состояние URL и запрос:
 * ссылка с «дикими» значениями должна открывать ближайший корректный список, а не тупик.
 */
export const ORDERS_QUERY_MAX_LENGTH = 120;

export const ORDERS_MAX_PAGE = 10_000;

/** Обрезает поисковый запрос по краям и до максимальной длины. */
export function normalizeOrdersQuery(q: string): string {
  return q.trim().slice(0, ORDERS_QUERY_MAX_LENGTH);
}

/** Приводит номер страницы к диапазону `[1, ORDERS_MAX_PAGE]`. */
export function normalizeOrdersPage(page: number): number {
  if (!Number.isInteger(page) || page < DEFAULT_ORDERS_PAGE) {
    return DEFAULT_ORDERS_PAGE;
  }

  return Math.min(page, ORDERS_MAX_PAGE);
}

/** Заказ в том виде, в котором его отдаёт API. */
export interface Order {
  id: string;
  number: string;
  customerName: string;
  status: OrderStatus;
  /** ISO-8601 */
  createdAt: string;
  /** ISO-8601 */
  updatedAt: string;
  /**
   * Версия записи для оптимистичной блокировки. Клиент обязан вернуть её в
   * `PATCH /orders/:id`; если на сервере версия уже другая — `409 Conflict`.
   */
  version: number;
}

/**
 * Полное состояние списка заказов: хранится в URL и передаётся в API.
 * `status: null` означает «все статусы», `q: ''` — «поиск не задан».
 */
export interface OrdersListParams {
  q: string;
  status: OrderStatus | null;
  sort: OrderSortDirection;
  page: number;
}

export const DEFAULT_ORDERS_LIST_PARAMS: OrdersListParams = {
  q: '',
  status: null,
  sort: DEFAULT_ORDER_SORT,
  page: DEFAULT_ORDERS_PAGE,
};

/** Параметры GET /orders. */
export interface OrdersListQuery {
  q?: string;
  status?: OrderStatus;
  sort?: OrderSortDirection;
  page?: number;
}

/** Ответ GET /orders: total — количество заказов после фильтрации, до пагинации. */
export interface OrdersListResponse {
  items: Order[];
  total: number;
}

/**
 * Тело PATCH /orders/:id.
 *
 * `version` — версия заказа, которую видел клиент (из последнего ответа `GET /orders`).
 * Сервер обновляет строку только при совпадении версии, иначе отвечает `409 Conflict`:
 * так параллельная правка другого оператора не затирается молча.
 */
export interface UpdateOrderStatusPayload {
  status: OrderStatus;
  version: number;
}

/** Тело ошибки NestJS (ValidationPipe / HttpException). */
export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
}

export const ORDERS_QUERY_PARAMS = {
  q: 'q',
  status: 'status',
  sort: 'sort',
  page: 'page',
} as const;

type RawQuerySource = URLSearchParams | Readonly<Record<string, string | string[] | undefined>>;

function readRawParam(source: RawQuerySource, name: string): string | undefined {
  if (source instanceof URLSearchParams) {
    return source.get(name) ?? undefined;
  }

  const value = source[name];

  return Array.isArray(value) ? value[0] : value;
}

/**
 * Разбирает параметры списка из URL. Невалидные значения молча заменяются значениями
 * по умолчанию, а выходящие за контракт — ближайшими допустимыми (`page`, длина `q`),
 * чтобы ссылка «не ломалась» из-за опечатки или подмены параметров.
 */
export function parseOrdersListParams(source: RawQuerySource): OrdersListParams {
  const rawPage = readRawParam(source, ORDERS_QUERY_PARAMS.page);
  const rawStatus = readRawParam(source, ORDERS_QUERY_PARAMS.status);
  const rawSort = readRawParam(source, ORDERS_QUERY_PARAMS.sort);
  const rawQ = readRawParam(source, ORDERS_QUERY_PARAMS.q);

  return {
    q: normalizeOrdersQuery(rawQ ?? ''),
    status: isOrderStatus(rawStatus) ? rawStatus : null,
    sort: isOrderSortDirection(rawSort) ? rawSort : DEFAULT_ORDER_SORT,
    page: normalizeOrdersPage(Number((rawPage ?? '').trim())),
  };
}

/**
 * Сериализует параметры списка в URL, опуская значения по умолчанию,
 * чтобы ссылки оставались короткими и стабильными.
 */
export function serializeOrdersListParams(params: OrdersListParams): URLSearchParams {
  const search = new URLSearchParams();
  const q = normalizeOrdersQuery(params.q);
  const page = normalizeOrdersPage(params.page);

  if (q) {
    search.set(ORDERS_QUERY_PARAMS.q, q);
  }

  if (params.status) {
    search.set(ORDERS_QUERY_PARAMS.status, params.status);
  }

  if (params.sort !== DEFAULT_ORDER_SORT) {
    search.set(ORDERS_QUERY_PARAMS.sort, params.sort);
  }

  if (page > DEFAULT_ORDERS_PAGE) {
    search.set(ORDERS_QUERY_PARAMS.page, String(page));
  }

  return search;
}

/** Преобразует состояние списка в параметры запроса GET /orders. */
export function toOrdersListQuery(params: OrdersListParams): OrdersListQuery {
  const q = normalizeOrdersQuery(params.q);

  return {
    ...(q ? { q } : {}),
    ...(params.status ? { status: params.status } : {}),
    sort: isOrderSortDirection(params.sort) ? params.sort : DEFAULT_ORDER_SORT,
    page: normalizeOrdersPage(params.page),
  };
}

/** Количество страниц при известном `total`. */
export function getOrdersTotalPages(total: number): number {
  if (!Number.isFinite(total) || total <= 0) {
    return 1;
  }

  return Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE));
}

/** Приводит номер страницы к диапазону [1, totalPages]. */
export function clampOrdersPage(page: number, total: number): number {
  const safePage = Number.isInteger(page) && page >= DEFAULT_ORDERS_PAGE ? page : DEFAULT_ORDERS_PAGE;

  return Math.min(safePage, getOrdersTotalPages(total));
}
