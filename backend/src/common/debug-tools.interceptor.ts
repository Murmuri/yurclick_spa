import {
  Injectable,
  ServiceUnavailableException,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { defer, lastValueFrom, type Observable } from 'rxjs';

import { env } from '../config/env';

const MAX_DEBUG_DELAY_MS = 15_000;

interface HeaderCarrier {
  header(name: string): string | undefined;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function readDelayMs(raw: string | undefined): number {
  if (!raw) {
    return 0;
  }

  const parsed = Number(raw);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }

  return Math.min(Math.round(parsed), MAX_DEBUG_DELAY_MS);
}

/**
 * Демонстрационные заголовки для воспроизводимых сценариев:
 * - `X-Debug-Delay: 1500` — задержать ответ на 1.5 c;
 * - `X-Debug-Fail: 1` — ответить 503 после задержки.
 *
 * Нужны, чтобы детерминированно воспроизвести гонку ответов и отказ API.
 * Отключаются переменной окружения `ENABLE_DEBUG_TOOLS=false`.
 */
@Injectable()
export class DebugToolsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (!env.enableDebugTools) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<HeaderCarrier>();
    const delayMs = readDelayMs(request.header('x-debug-delay'));
    const shouldFail = ['1', 'true', 'yes'].includes((request.header('x-debug-fail') ?? '').trim().toLowerCase());

    if (delayMs === 0 && !shouldFail) {
      return next.handle();
    }

    return defer(async (): Promise<unknown> => {
      if (delayMs > 0) {
        await sleep(delayMs);
      }

      if (shouldFail) {
        throw new ServiceUnavailableException('Демонстрационный сбой: ответ отклонён из-за заголовка X-Debug-Fail');
      }

      return (await lastValueFrom(next.handle())) as unknown;
    });
  }
}
