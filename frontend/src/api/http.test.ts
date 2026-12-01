import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, describeApiError, requestJson } from './http';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('requestJson', () => {
  it('превращает ответ NestJS в ApiError с сообщением и деталями валидации', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            statusCode: 400,
            message: ['page must not be less than 1', 'status must be valid'],
            error: 'Bad Request',
          },
          400,
        ),
      ),
    );

    const error = await requestJson('/orders').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect(describeApiError(error)).toBe('page must not be less than 1 (status must be valid)');
  });

  it('сообщает о недоступности сервера, когда сеть недоступна', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const error = await requestJson('/orders').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
    expect(describeApiError(error)).toContain('Не удалось связаться с сервером');
  });

  it('пробрасывает отмену запроса без подмены ошибки', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Отменён', 'AbortError')));

    const error = await requestJson('/orders').catch((caught: unknown) => caught);

    expect(error).not.toBeInstanceOf(ApiError);
    expect((error as DOMException).name).toBe('AbortError');
  });

  it('возвращает undefined для ответа 204', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(null, 204)));

    await expect(requestJson('/orders/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});
