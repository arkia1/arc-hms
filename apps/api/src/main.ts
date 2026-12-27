import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { setupApp, setupDocs } from './app.setup.js';
import { loadEnv } from './config/env.js';

const env = loadEnv();
const app = await NestFactory.create(AppModule.forRoot(env), { bufferLogs: true, rawBody: true });
app.useLogger(app.get(Logger));
setupApp(app, env);
setupDocs(app);
app.enableShutdownHooks();
// "::" also accepts IPv4 and is what Railway's private network needs.
await app.listen(env.PORT, '::');
