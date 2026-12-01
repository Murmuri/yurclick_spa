/**
 * Smoke-проверка SPA оператора в реальном браузере (puppeteer-core + установленный Chrome).
 *
 * Скрипт намеренно узкий: он закрывает только то, чего не может jsdom —
 * реальный layout (медиазапросы, карточки на 390 px, отсутствие горизонтальной прокрутки),
 * живой клик в MUI-меню и сетевой round-trip через nginx в backend.
 * Поведение списка, фильтров, пагинации и откатов проверяют юнит-тесты (`npm test`).
 *
 * Требует запущенный стек: backend + frontend (nginx проксирует /api).
 *   docker compose up -d --build   (в backend, затем в frontend)
 *   npm run test:e2e
 *
 * Адрес SPA, число демо-заказов и путь к Chrome можно переопределить:
 *   E2E_BASE_URL=http://localhost:8090 E2E_TOTAL=25 npm run test:e2e
 *   E2E_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:e2e
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

import puppeteer from 'puppeteer-core';

const BASE_URL = (process.env.E2E_BASE_URL ?? 'http://localhost:8080').replace(/\/+$/, '');
const EXPECTED_TOTAL = Number(process.env.E2E_TOTAL ?? 25);
const PAGE_SIZE = 8;

const TABLE = 'table';
const STATUS_CELL = 'table tbody tr td:nth-child(3)';
const ACTION_BUTTON = 'table tbody tr button[aria-label^="Изменить статус заказа"]';

const STATUS_LABELS = ['Новый', 'В работе', 'Выполнен'];

/** Подписи в интерфейсе → значения статусов в контракте API (PATCH принимает только их). */
const STATUS_VALUES_BY_LABEL = {
  Новый: 'new',
  'В работе': 'in_progress',
  Выполнен: 'done',
};

/**
 * puppeteer-core не скачивает браузер, поэтому Chrome берём из системы.
 * Порядок: явная переменная → стандартная переменная Puppeteer → типовые пути установки.
 */
const CHROME_CANDIDATES = [
  process.env.E2E_CHROME_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
].filter((candidate) => typeof candidate === 'string' && candidate.length > 0);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function step(name) {
  console.log(`  ✓ ${name}`);
}

function resolveChromePath() {
  const explicitPath = process.env.E2E_CHROME_PATH;

  if (explicitPath !== undefined && !existsSync(explicitPath)) {
    throw new Error(`E2E_CHROME_PATH указывает на несуществующий файл: ${explicitPath}`);
  }

  const found = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));

  if (found === undefined) {
    throw new Error(
      'Chrome не найден. Установите Google Chrome или укажите путь к исполняемому файлу в E2E_CHROME_PATH.',
    );
  }

  return found;
}

async function textOf(page, selector) {
  return page.$eval(selector, (element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim());
}

async function clickByText(page, selector, text) {
  const handles = await page.$$(selector);

  for (const handle of handles) {
    const content = await handle.evaluate((element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim());

    if (content === text) {
      await handle.click();
      return;
    }
  }

  throw new Error(`Не найден элемент «${selector}» с текстом «${text}»`);
}

async function waitForFirstRowStatus(page, expected) {
  await page.waitForFunction(
    (cellSelector, status) => document.querySelector(cellSelector)?.textContent?.trim() === status,
    {},
    STATUS_CELL,
    expected,
  );
}

/** Открывает меню смены статуса у первой строки и выбирает пункт по подписи. */
async function chooseStatus(page, label) {
  await page.click(ACTION_BUTTON);
  await page.waitForSelector('[role="menuitem"]');
  await clickByText(page, '[role="menuitem"]', label);
  await page.waitForFunction(() => document.querySelector('[role="menuitem"]') === null);
}

async function fetchOrder(orderNumber) {
  const response = await fetch(`${BASE_URL}/api/orders?q=${encodeURIComponent(orderNumber)}&sort=desc&page=1`);
  const { items } = await response.json();
  const order = items.find((item) => item.number === orderNumber);

  if (order === undefined) {
    throw new Error(`Заказ ${orderNumber} не найден в API`);
  }

  return order;
}

/** PATCH идёт по сети: ждём подтверждения не в UI, а в данных сервера. */
async function waitForServerStatus(orderNumber, statusLabel, timeoutMs = 10000) {
  const expected = STATUS_VALUES_BY_LABEL[statusLabel];
  const deadline = Date.now() + timeoutMs;
  let lastStatus;

  while (Date.now() < deadline) {
    lastStatus = (await fetchOrder(orderNumber)).status;

    if (lastStatus === expected) {
      return;
    }

    await sleep(200);
  }

  throw new Error(`Сервер не подтвердил статус ${orderNumber} за ${timeoutMs} мс (сейчас «${lastStatus}»)`);
}

/**
 * Меняет статус через API.
 * `version` обязательна: PATCH без неё сервер отклоняет как неполный запрос (400).
 */
async function setStatusOnServer(order, statusLabel) {
  const response = await fetch(`${BASE_URL}/api/orders/${order.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: STATUS_VALUES_BY_LABEL[statusLabel], version: order.version }),
  });

  if (!response.ok) {
    throw new Error(`PATCH ${order.number} вернул ${response.status}`);
  }
}

async function main() {
  try {
    const probe = await fetch(`${BASE_URL}/api/orders?sort=desc&page=1`);

    assert.equal(probe.status, 200, `API недоступен через ${BASE_URL}/api (код ${probe.status})`);
  } catch (error) {
    throw new Error(`Стек не запущен: ${BASE_URL}. Поднимите backend и frontend (docker compose up -d --build).`, {
      cause: error,
    });
  }

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: resolveChromePath(),
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  // Заказ, который меняли во время прогона: вернуть его в исходный статус нужно
  // даже если проверка упала на середине — иначе следующий прогон стартует с чужих данных.
  let changedOrder;

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });

    console.log('E2E: стек, таблица и сводка');

    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
    await page.waitForSelector(TABLE);

    assert.match(await textOf(page, 'h1'), /Заказы/);
    assert.equal(await textOf(page, '[role="status"]'), `Показано 1–${PAGE_SIZE} из ${EXPECTED_TOTAL}`);
    step(`SPA открылась через ${BASE_URL}: таблица и сводка «Показано 1–${PAGE_SIZE} из ${EXPECTED_TOTAL}»`);

    console.log('E2E: round-trip смены статуса через UI и API');

    const orderNumber = await textOf(page, 'table tbody tr th');
    const initialStatus = await textOf(page, STATUS_CELL);
    const targetStatus = STATUS_LABELS.find((label) => label !== initialStatus) ?? 'Новый';
    changedOrder = { orderNumber, initialStatus };

    await chooseStatus(page, targetStatus);
    await waitForFirstRowStatus(page, targetStatus);
    await waitForServerStatus(orderNumber, targetStatus);
    step(`статус ${orderNumber} сменён на «${targetStatus}» в UI и сохранён на сервере`);

    console.log('E2E: клавиатура');

    await page.focus(ACTION_BUTTON);
    await page.keyboard.press('Enter');
    await page.waitForSelector('[role="menuitem"]');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('[role="menuitem"]') === null);
    step('меню смены статуса открывается по Enter и закрывается по Escape');

    console.log('E2E: мобильный вид');

    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.reload({ waitUntil: 'networkidle2' });
    await page.waitForSelector('main ul li');

    assert.equal(await page.$(TABLE), null, 'на узком экране таблица заменяется карточками');
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    assert.equal(hasHorizontalOverflow, false, 'на 390 px не должно быть горизонтальной прокрутки');
    step('на 390 px карточки вместо таблицы и нет горизонтальной прокрутки');

    console.log(`\nE2E smoke пройден: ${BASE_URL}`);
  } finally {
    if (changedOrder !== undefined) {
      const { orderNumber, initialStatus } = changedOrder;

      try {
        const order = await fetchOrder(orderNumber);
        await setStatusOnServer(order, initialStatus);
        step(`статус ${orderNumber} возвращён в «${initialStatus}»`);
      } catch (error) {
        console.error(
          `  ! не удалось вернуть статус ${orderNumber}: ${error instanceof Error ? error.message : error}`,
        );
      }
    }

    await browser.close();
  }
}

main().catch((error) => {
  console.error('\nE2E провален:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
