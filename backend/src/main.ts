import 'reflect-metadata';

import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { DebugToolsInterceptor } from './common/debug-tools.interceptor';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      validationError: { target: false, value: false },
    }),
  );
  app.useGlobalInterceptors(new DebugToolsInterceptor());

  const corsOrigins = env.corsOrigins;

  app.enableCors({
    // Пустой CORS_ORIGINS — демо-режим: разрешаем любой Origin, чтобы SPA открывалась
    // с любого адреса. В проде список Origin задаётся явно.
    origin: corsOrigins.length > 0 ? corsOrigins : true,
    methods: ['GET', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'X-Debug-Delay', 'X-Debug-Fail'],
    maxAge: 600,
  });
  app.enableShutdownHooks();

  if (corsOrigins.length === 0) {
    Logger.warn(
      'CORS_ORIGINS не задан: разрешён любой Origin. Для прода перечислите доверенные Origin через запятую.',
      'Bootstrap',
    );
  }

  if (env.enableDebugTools) {
    Logger.warn(
      'ENABLE_DEBUG_TOOLS=true: заголовки X-Debug-Delay / X-Debug-Fail меняют ответы API. Не используйте в проде.',
      'Bootstrap',
    );
  }

  await app.listen(env.port, '0.0.0.0');

  Logger.log(`API заказов доступно на http://localhost:${env.port}/orders`, 'Bootstrap');
}

bootstrap().catch((error: unknown) => {
  Logger.error(
    `Не удалось запустить API: ${error instanceof Error ? error.message : String(error)}`,
    error instanceof Error ? error.stack : undefined,
    'Bootstrap',
  );
  process.exitCode = 1;
});
