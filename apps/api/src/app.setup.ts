import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { ErrorFilter } from './common/error.filter.js';
import { createValidationPipe } from './common/validation.js';
import type { Env } from './config/env.js';

/** Everything the app needs besides its modules. Shared by main.ts and the integration tests. */
export function setupApp(app: INestApplication, env: Env): void {
  const express = app as NestExpressApplication;
  // The live API sits behind exactly one proxy (Railway); needed for per-visitor rate limits.
  express.set('trust proxy', env.NODE_ENV === 'production' ? 1 : false);
  express.disable('x-powered-by');
  app.use(helmet());
  app.enableCors({
    origin: env.WEB_ORIGINS,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ErrorFilter());
}

export function setupDocs(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Clinic Management System API')
    .setDescription(
      'Log in with Supabase Auth and send the access token as a bearer token. ' +
        'Every error has the same format: { code, message, requestId, fields? }.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, config));
}
