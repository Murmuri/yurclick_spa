# @yurclick/api-types

Общие типы, интерфейсы, константы и правила сериализации параметров для HTTP API сервиса заказов.

Пакет живёт в репозитории бэкенда (`backend/packages/api-types`) и устанавливается во фронтенд
как обычная npm-зависимость — типы и контракты не дублируются.

## Что внутри

- `Order`, `OrdersListParams`, `OrdersListResponse`, `UpdateOrderStatusPayload` — модели данных и API.
  `Order.version` — версия записи для оптимистичной блокировки; `UpdateOrderStatusPayload.version`
  обязательна, по рассинхрону сервер отвечает `409`.
- `ORDER_STATUSES`, `ORDER_STATUS_LABELS`, `getAlternativeOrderStatuses()` — статусы и переходы между ними.
- `ORDER_SORT_DIRECTIONS`, `DEFAULT_ORDER_SORT`, `ORDER_SORT_LABELS` — сортировка по номеру заказа.
- `ORDERS_PAGE_SIZE` — размер страницы (8), зафиксирован контрактом API.
- `ORDERS_QUERY_MAX_LENGTH` (120) и `ORDERS_MAX_PAGE` (10 000) — границы `GET /orders`; из них же
  строятся сообщения `400` на бэкенде и `maxLength` поля поиска на фронтенде.
- `normalizeOrdersQuery()` / `normalizeOrdersPage()` — приведение поиска и страницы к этим границам
  (обрезает слишком длинный `q`, поднимает `page` до 1 и опускает до `ORDERS_MAX_PAGE`).
- `parseOrdersListParams()` / `serializeOrdersListParams()` — единые правила «URL ⇄ состояние списка».
- `toOrdersListQuery()` — преобразование состояния списка в query-параметры `GET /orders`.
- `getOrdersTotalPages()` / `clampOrdersPage()` — расчёт страниц.

## Установка

```bash
# 1. Собрать пакет
npm run types:build

# 2. Установить локально из исходников
npm install ../yurclick-backend/packages/api-types

# 3. Либо установить из tarball (npm pack)
npm pack ./packages/api-types --pack-destination ./dist-types
npm install ./dist-types/yurclick-api-types-1.0.0.tgz
```

`npm run types:pack` в корне бэкенда собирает пакет и сразу кладёт tarball в
`../frontend/vendor/yurclick-api-types-1.0.0.tgz` — именно эту зависимость использует фронтенд
(`"@yurclick/api-types": "file:vendor/yurclick-api-types-1.0.0.tgz"`), поэтому Docker-сборка
фронтенда остаётся самодостаточной.

`npm run types:verify` проверяет, что tarball в `frontend/vendor` совпадает с текущими исходниками:
после правки контракта забытый `types:pack` больше не проходит незамеченным. Заодно проверяется
`integrity` в `frontend/package-lock.json`: `npm ci` берёт пакет по этому хешу, и устаревшее
значение привело бы к установке старой версии контракта из кеша npm. Если хеш отстал —
`npm run types:sync` пересчитает его (дальше во фронтенде нужен `npm ci`).

## Пример

```ts
import {
  ORDERS_PAGE_SIZE,
  parseOrdersListParams,
  serializeOrdersListParams,
  toOrdersListQuery,
  type OrdersListResponse,
} from '@yurclick/api-types';

const params = parseOrdersListParams(new URLSearchParams(window.location.search));
const query = toOrdersListQuery(params); // { q, status, sort, page }

const response: OrdersListResponse = await fetch(`/api/orders?page=${query.page}`).then((r) => r.json());

console.log(response.total, response.items.length, ORDERS_PAGE_SIZE);
console.log(serializeOrdersListParams(params).toString());
```
