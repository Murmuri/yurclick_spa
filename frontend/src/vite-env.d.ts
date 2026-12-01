/// <reference types="vite/client" />

/** Переменные окружения, которые читает фронтенд (см. `.env.example`). */
interface ImportMetaEnv {
  /** Базовый путь API: `/api` в dev и Docker, можно указать абсолютный URL. */
  readonly VITE_API_BASE_URL?: string;
  /** Куда Vite проксирует `/api` в режиме разработки. */
  readonly VITE_PROXY_TARGET?: string;
  /** `false` отключает демо-инструменты (`window.__ordersDebug`). */
  readonly VITE_ENABLE_DEBUG_TOOLS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
