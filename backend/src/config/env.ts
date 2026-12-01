import 'dotenv/config';

function readNumber(name: string, fallback: number): number {
  const raw = process.env[name];

  if (!raw) {
    return fallback;
  }

  const value = Number(raw);

  return Number.isFinite(value) ? value : fallback;
}

function readBoolean(name: string, fallback: boolean): boolean {
  const raw = process.env[name];

  if (raw === undefined) {
    return fallback;
  }

  return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
}

/**
 * Конфигурация берётся из переменных окружения (см. `.env.example`).
 * Значения по умолчанию рассчитаны на локальный запуск с docker-compose из этого репозитория.
 */
export const env = {
  port: readNumber('PORT', 3000),
  database: {
    host: process.env.DB_HOST ?? 'localhost',
    port: readNumber('DB_PORT', 5433),
    username: process.env.DB_USER ?? 'orders',
    password: process.env.DB_PASSWORD ?? 'orders',
    name: process.env.DB_NAME ?? 'orders',
    synchronize: readBoolean('DB_SYNCHRONIZE', true),
    /**
     * Применять миграции при старте. В проде включается вместе с `DB_SYNCHRONIZE=false`:
     * иначе схему менять нечему, а полагаться на `synchronize` в проде нельзя.
     */
    migrationsRun: readBoolean('DB_MIGRATIONS_RUN', false),
  },
  /** Включает заголовки X-Debug-Delay / X-Debug-Fail для воспроизводимых демо-сценариев. */
  enableDebugTools: readBoolean('ENABLE_DEBUG_TOOLS', true),
  /**
   * Список Origin, которым разрешены кросс-доменные запросы (через запятую).
   * Пустой список — демо-режим: разрешён любой Origin, чтобы SPA можно было
   * открыть с другого адреса. В проде список задаётся явно.
   */
  corsOrigins: (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0),
} as const;
