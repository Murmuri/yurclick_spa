# yurclick / backend

API сервиса заказов интернет-магазина: **NestJS 11 + PostgreSQL + TypeORM**.
Репозиторий также содержит пакет общих типов `@yurclick/api-types`, который устанавливается
во фронтенд как обычная npm-зависимость.

## Быстрый старт (Docker)

```bash
docker compose up --build
```

- API: <http://localhost:3000/orders>
- PostgreSQL: `localhost:5433` (пользователь/пароль/база — `orders`)

При первом запуске база автоматически наполняется 25 демо-заказами (`ORD-1001 … ORD-1025`),
чтобы фронтенду сразу было с чем работать. Данные лежат в volume `yurclick-orders-db`,
удалить их можно командой `docker compose down -v`.

## API

### `GET /orders`

| Параметр | Тип                              | По умолчанию | Описание                                                              |
| -------- | -------------------------------- | ------------ | --------------------------------------------------------------------- |
| `q`      | string, ≤ 120                    | —            | Поиск по номеру заказа и имени покупателя, без учёта регистра (ILIKE) |
| `status` | `new` \| `in_progress` \| `done` | —            | Фильтр по статусу                                                     |
| `sort`   | `asc` \| `desc`                  | `desc`       | Сортировка по номеру заказа; по умолчанию новые номера первыми        |
| `page`   | integer от 1 до 10 000           | `1`          | Страница, размер фиксирован — 8 записей                               |

Ответ — `{ items, total }`, где `total` — количество заказов **после фильтрации, до пагинации**:

```json
{
  "items": [
    {
      "id": "3f2b0c9e-6a51-4b4c-a6f9-6f4f6f0f2f11",
      "number": "ORD-1025",
      "customerName": "Александр Иванов",
      "status": "done",
      "createdAt": "2026-01-01T09:00:00.000Z",
      "updatedAt": "2026-01-01T09:00:00.000Z",
      "version": 1
    }
  ],
  "total": 25
}
```

Неверные значения (`status=archived`, `page=0`, `sort=price`, `page=10001`, `q` длиннее 120 символов,
лишние query-параметры) дают `400` — контракт не «проглатывает» опечатки. Пустые необязательные
параметры (`?status=&sort=&page=`) считаются отсутствующими. Границы контракта
(`ORDERS_QUERY_MAX_LENGTH`, `ORDERS_MAX_PAGE`) экспортируются из `@yurclick/api-types`: фронтенд
обрезает по ним поиск и страницу, поэтому ссылка вида `?page=10001` открывает ближайшую доступную
страницу, а не ошибку.

### `PATCH /orders/:id`

```http
PATCH /orders/3f2b0c9e-6a51-4b4c-a6f9-6f4f6f0f2f11
Content-Type: application/json

{ "status": "in_progress", "version": 3 }
```

`version` обязательна: это версия заказа из последнего `GET /orders`. Возвращает обновлённый заказ
с новой версией (`version + 1`). Коды: невалидный статус или версия — `400`, несуществующий
заказ — `404`, невалидный UUID — `400`, **устаревшая версия — `409`**.

#### Оптимистичная блокировка

Запись выполняется одним условным `UPDATE orders SET status = $1, version = version + 1
WHERE id = $2 AND version = $3` (`@VersionColumn` в `order.entity.ts`): проверка версии и запись —
одна атомарная операция, окна для гонки нет. Если два оператора откроют один заказ и сохранят
разные статусы, второй получит `409` и не затрёт правку первого молча.

`affected = 0` различается по причине: заказ отсутствует — `404`, версия не совпала — `409`
с сообщением «Заказ изменён другим оператором. Обновите список и повторите.». Фронтенд на `409`
не повторяет запрос со старой версией, а перезапрашивает список и показывает актуальное значение.

Повторная отправка того же статуса с актуальной версией проходит как обычное обновление
(версия увеличивается): так клиент не зависит от того, изменилось ли значение по факту.

### Примеры

```bash
curl 'http://localhost:3000/orders?q=анна&status=new&sort=asc&page=1'
curl -X PATCH 'http://localhost:3000/orders/<id>' \
  -H 'Content-Type: application/json' -d '{"status":"done","version":1}'
```

## Демо-заголовки для воспроизводимых сценариев

Включены при `ENABLE_DEBUG_TOOLS=true` (по умолчанию):

- `X-Debug-Delay: 1500` — задержать ответ на 1.5 с (максимум 15 с);
- `X-Debug-Fail: 1` — ответить `503` после задержки.

Нужны, чтобы детерминированно воспроизвести гонку ответов («ан» отвечает позже, чем «анна»)
и отказ API при смене статуса. Подробный сценарий — в README фронтенда.

При старте с включёнными демо-инструментами и без ограничения CORS API пишет об этом в лог
(`Bootstrap`), чтобы такие настройки не уехали в прод незамеченными.

## CORS

`CORS_ORIGINS` — список Origin через запятую:

```bash
CORS_ORIGINS=https://orders.example.com,https://admin.example.com
```

Переменная не задана — демо-режим: разрешён любой Origin (так SPA открывается с любого адреса,
а `docker compose` из коробки работает без настройки). В проде список задаётся явно: API меняет
данные (`PATCH /orders/:id`), поэтому доверять произвольному Origin нельзя.

## Миграции

Схема описана миграциями TypeORM в `src/database/migrations`:

| Миграция                          | Что делает                                                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CreateOrdersSchema1796000000000` | Базовая схема: расширение `uuid-ossp`, тип `orders_status_enum`, таблица `orders` — ровно тот DDL, который `synchronize` строит из `OrderEntity` |
| `AddOrderVersion1796083200000`    | Колонка `version` для оптимистичной блокировки: `integer NOT NULL DEFAULT 1`                                                                     |

Обе идемпотентны (`IF NOT EXISTS`, тип создаётся под `duplicate_object`), поэтому применяются и к демо-базе, где схему уже создал `synchronize`, и к пустой базе прода.

```bash
npm run migration:run      # применить все неприменённые миграции
npm run migration:revert   # откатить последнюю
npm run migration:show     # что применено, что осталось
```

Скрипты собирают проект и запускают TypeORM CLI с `dist/database/data-source.js`; подключение берётся из тех же переменных `DB_*`, что и у приложения, поэтому миграции и API всегда смотрят в одну базу.

В рантайм-образе `devDependencies` нет, поэтому `npm run migration:*` там не выполнится — в контейнере используется уже скомпилированный CLI:

```bash
node node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js
# например: docker exec -it yurclick-api node node_modules/typeorm/cli.js migration:show -d dist/database/data-source.js
```

Применение при старте включается `DB_MIGRATIONS_RUN=true` (миграции прогоняются до `app.listen`). Рабочая связка для прода:

```bash
DB_SYNCHRONIZE=false
DB_MIGRATIONS_RUN=true
```

Если реплик несколько, миграции лучше вынести отдельным шагом деплоя (`npm run migration:run`), а в приложении оставить `DB_MIGRATIONS_RUN=false`. Демо-`docker compose` включает оба флага: `synchronize` поднимает схему с нуля, а миграции заодно проверяют путь обновления.

## Запуск без Docker

```bash
cp .env.example .env          # DB_PORT=5433 — порт контейнера с базой
docker compose up -d db       # только PostgreSQL
npm install
npm run start:dev             # http://localhost:3000
```

## Пакет типов `@yurclick/api-types`

Лежит в `packages/api-types` (npm workspaces) и собирается в `dist`:

```bash
npm run types:build            # tsc -> packages/api-types/dist (index.js + index.d.ts)
npm run types:pack             # собирает и кладёт tarball в ../frontend/vendor
npm run types:verify           # проверяет, что tarball в ../frontend/vendor актуален
npm run types:sync             # пересчитывает integrity пакета в ../frontend/package-lock.json
```

`npm run types:verify` входит в `npm run check`: правка контракта без `types:pack` (или без
обновления lock-файла) не проходит проверку, потому что фронтенд ставит пакет из tarball.

Установка в любой проект:

```bash
npm install ../yurclick-backend/packages/api-types      # из исходников
npm install ./yurclick-api-types-1.0.0.tgz              # из tarball
```

Что внутри: `Order`, `OrdersListParams`, `OrdersListResponse`, `UpdateOrderStatusPayload`,
`ORDER_STATUSES`, `ORDER_STATUS_LABELS`, `ORDERS_PAGE_SIZE`, `ORDERS_QUERY_MAX_LENGTH`,
`ORDERS_MAX_PAGE`, `parseOrdersListParams()`, `serializeOrdersListParams()`, `toOrdersListQuery()`,
`getOrdersTotalPages()`, `clampOrdersPage()` и др.

Бэкенд использует тот же пакет для валидации (`@IsIn(ORDER_STATUSES)`, `@MaxLength`, `@Max`)
и размера страницы, поэтому контракт — включая лимиты поиска и страницы — описан в одном месте.

## Тесты

```bash
npm test
```

- `orders/__tests__/orders.service.spec.ts` — сборка запроса: поиск с экранированием LIKE, фильтр,
  сортировка, пагинация, маппинг в DTO, условное обновление статуса по версии (`409`/`404`).
- `orders/__tests__/orders.controller.spec.ts` — HTTP-уровень через `supertest`: разбор query,
  коды `400/404/409`, обязательность `version`, формат ответов, отсутствие лишних методов.

Тесты лежат отдельно от кода, поэтому файловая структура модуля читается как «слои»,
а не как «код вперемешку с проверками».

## Линтер

ESLint 10 в flat-конфиге (`eslint.config.mjs`): `typescript-eslint` в режиме `recommendedTypeChecked`
плюс `stylistic`, правила `no-floating-promises` и `consistent-type-imports`. В `*.spec.ts` ослаблены
правила про `any` (моки и ответы `supertest`).

## Форматирование (Prettier)

Prettier 3 отвечает только за форматирование, ESLint — за корректность: `eslint-config-prettier`
подключён последним в `eslint.config.mjs` и отключает правила, конфликтующие с Prettier.
Конфиг общий для backend и frontend — `.prettierrc.json` в корне репозитория (ширина 120, одинарные
кавычки, точки с запятой, LF), игнорируются `dist`, `coverage`, `packages/api-types/dist` и
`package-lock.json` (`.prettierignore`).

```bash
npm run lint          # проверка
npm run lint:fix      # автоисправление
npm run format        # форматирование Prettier
npm run format:check  # проверка формата (входит в check)
npm run check         # format:check + lint + typecheck + тесты — перед пушем
```

## Структура

Модуль `orders` разложен по слоям: контроллеры, сервисы, сущность, мапперы, DTO, демо-данные
и тесты не смешиваются в одной папке.

```
src/
  config/env.ts                     переменные окружения
  common/debug-tools.interceptor.ts X-Debug-Delay / X-Debug-Fail
  database/
    data-source.ts                  DataSource для TypeORM CLI
    migrations/                     схема и её обновления (npm run migration:run)
  orders/
    orders.module.ts                сборка модуля
    controllers/orders.controller.ts  GET /orders, PATCH /orders/:id
    services/orders.service.ts      фильтрация, сортировка, пагинация
    entities/order.entity.ts        сущность TypeORM
    mappers/order.mapper.ts         entity -> DTO
    dto/                            валидация query и тела PATCH
    seed/
      orders.seed-data.ts           детерминированные демо-заказы
      orders.seed.service.ts        наполнение пустой базы
    __tests__/
      orders.controller.spec.ts     HTTP-уровень (supertest)
      orders.service.spec.ts        сервис и SQL-условия
packages/api-types/                 публикуемый пакет типов и контрактов
scripts/verify-vendored-types.mjs   сверка tarball в frontend/vendor с исходниками
```

## Осознанные компромиссы

- `synchronize: true` включён по умолчанию только для демо — пустая база поднимается одним
  `docker compose up`. Изменения схемы при этом описаны миграциями, и связка
  `DB_SYNCHRONIZE=false` + `DB_MIGRATIONS_RUN=true` поднимает базу с нуля без `synchronize`.
- Размер страницы (8) зафиксирован контрактом и экспортируется из пакета типов,
  чтобы фронтенд и бэкенд не разъезжались.
- NestJS 11 (CommonJS) выбран вместо NestJS 12 (ESM-only) ради простой и надёжной
  связки с `jest`/`ts-jest` без экспериментальных флагов.
