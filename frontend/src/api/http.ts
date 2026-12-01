import type { ApiErrorResponse } from '@yurclick/api-types';

const DEFAULT_API_BASE_URL = '/api';

/** Базовый URL API: в dev — Vite-прокси, в Docker — nginx-прокси, в тестах — мок. */
export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL).replace(/\/+$/, '');

/** Ошибка запроса к API с HTTP-статусом и деталями валидации. */
export class ApiError extends Error {
  readonly status: number;

  readonly details: string[];

  constructor(message: string, status: number, details: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

/** Текст ошибки для показа пользователю. */
export function describeApiError(error: unknown): string {
  if (error instanceof ApiError) {
    const details = error.details.filter((detail) => detail !== error.message);

    return details.length > 0 ? `${error.message} (${details.join('; ')})` : error.message;
  }

  if (error instanceof Error && error.message.trim() !== '') {
    return error.message;
  }

  return 'Неизвестная ошибка. Повторите попытку.';
}

function extractErrorMessage(body: unknown, status: number): { message: string; details: string[] } {
  const fallback = `Сервер вернул ошибку ${status}`;

  if (typeof body !== 'object' || body === null) {
    return { message: fallback, details: [] };
  }

  const rawMessage = (body as ApiErrorResponse).message;

  if (typeof rawMessage === 'string' && rawMessage.trim() !== '') {
    return { message: rawMessage, details: [] };
  }

  if (Array.isArray(rawMessage)) {
    const details = rawMessage.filter((item): item is string => typeof item === 'string' && item.trim() !== '');

    return { message: details[0] ?? fallback, details: details.slice(1) };
  }

  return { message: fallback, details: [] };
}

export interface JsonRequestOptions extends Omit<RequestInit, 'body'> {
  json?: unknown;
}

/** Единая точка выполнения JSON-запросов: ошибки нормализуются в ApiError. */
export async function requestJson<T>(path: string, options: JsonRequestOptions = {}): Promise<T> {
  const { json, headers, ...init } = options;
  const requestHeaders = new Headers({ Accept: 'application/json' });

  if (json !== undefined) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  new Headers(headers).forEach((value, key) => {
    requestHeaders.set(key, value);
  });

  let response: Response;

  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers: requestHeaders,
      body: json === undefined ? undefined : JSON.stringify(json),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }

    throw new ApiError('Не удалось связаться с сервером. Проверьте соединение и повторите попытку.', 0);
  }

  if (!response.ok) {
    const body: unknown = await (response.json() as Promise<unknown>).catch(() => null);
    const { message, details } = extractErrorMessage(body, response.status);

    throw new ApiError(message, response.status, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
