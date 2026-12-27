import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { Role } from '@cms/shared';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { createLocalJWKSet, type CryptoKey, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { setupApp } from '../../src/app.setup.js';
import { TOKEN_KEYS } from '../../src/auth/token-verifier.js';
import { loadEnv } from '../../src/config/env.js';
import { DatabaseService } from '../../src/database/database.service.js';
import { EmailWorker } from '../../src/notifications/email-worker.js';
import { type MailMessage, MailTransport } from '../../src/notifications/mail-transport.js';
import { createTestDatabase, testDatabaseUrl } from './test-database.js';

const WORKER = Number(process.env.JEST_WORKER_ID ?? 1);
/** Every test file starts with a freshly migrated database. */
const databaseReady = createTestDatabase(WORKER);

const ISSUER = 'https://auth.test/auth/v1';

/** The email service is faked; the database never is. */
export class FakeMail extends MailTransport {
  readonly enabled = true;
  sent: MailMessage[] = [];
  down = false;

  send(message: MailMessage): Promise<void> {
    if (this.down) return Promise.reject(new Error('Email service is down'));
    this.sent.push(message);
    return Promise.resolve();
  }
}

export interface TestUser {
  id: string;
  email: string;
  token: string;
}

export async function createTestApp(overrides: NodeJS.ProcessEnv = {}) {
  await databaseReady;
  const env = loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DATABASE_URL: testDatabaseUrl(WORKER),
    AUTH_ISSUER: ISSUER,
    AUTH_JWKS_URL: `${ISSUER}/keys`,
    WEB_ORIGINS: 'http://localhost:3000',
    WEB_URL: 'http://localhost:3000',
    ...overrides,
  });
  const ours = await generateKeyPair('ES256');
  const keys = createLocalJWKSet({
    keys: [{ ...(await exportJWK(ours.publicKey)), alg: 'ES256', kid: 'test' }],
  });
  const mail = new FakeMail();

  const module = await Test.createTestingModule({ imports: [AppModule.forRoot(env)] })
    .overrideProvider(TOKEN_KEYS)
    .useValue(keys)
    .overrideProvider(MailTransport)
    .useValue(mail)
    .compile();
  const app = module.createNestApplication<NestExpressApplication>({
    logger: false,
    rawBody: true,
  });
  setupApp(app, env);
  // A real port, so parallel requests are really parallel.
  await app.listen(0, '127.0.0.1');
  const db = app.get(DatabaseService);

  const signToken = (
    userId: string,
    options: { issuer?: string; audience?: string; expires?: string; key?: CryptoKey } = {},
  ) =>
    new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'test' })
      .setSubject(userId)
      .setIssuer(options.issuer ?? ISSUER)
      .setAudience(options.audience ?? 'authenticated')
      .setIssuedAt()
      .setExpirationTime(options.expires ?? '10m')
      .sign(options.key ?? ours.privateKey);

  return {
    app,
    db,
    mail,
    signToken,
    worker: app.get(EmailWorker),
    close: () => app.close(),

    /** Empties every table, but keeps the settings row and the weekdays. */
    async reset(): Promise<void> {
      await db.query(`truncate public.appointment_events, public.appointments,
        public.availability_slots, public.clinic_services, public.announcements,
        public.inquiries, public.notification_outbox, public.profiles, auth.users cascade`);
      await db.query(`update public.clinic_settings set timezone = 'UTC', min_lead_hours = 2,
        max_advance_days = 60, max_active_bookings = 3, cancel_window_hours = 24`);
      mail.sent = [];
      mail.down = false;
    },

    async createUser(role: Role = 'client', name = `Test ${role}`): Promise<TestUser> {
      const id = randomUUID();
      const email = `${id.slice(0, 8)}@example.com`;
      await db.query(
        `insert into auth.users (id, email, raw_user_meta_data)
         values ($1, $2, jsonb_build_object('full_name', $3::text))`,
        [id, email, name],
      );
      await db.query('update public.profiles set role = $2 where id = $1', [id, role]);
      return { id, email, token: await signToken(id) };
    },

    /** A slot that starts a number of hours from now (negative: in the past). */
    async createSlot(hoursAhead: number): Promise<string> {
      const [row] = await db.query<{ id: string }>(
        `insert into public.availability_slots (starts_at, ends_at)
         select t, t + interval '30 minutes'
           from (select now() + make_interval(secs => $1::float8 * 3600) as t) x returning id`,
        [hoursAhead],
      );
      return row!.id;
    },

    async createService(name = 'Check-up', isActive = true): Promise<string> {
      const [row] = await db.query<{ id: string }>(
        'insert into public.clinic_services (name, is_active) values ($1, $2) returning id',
        [name, isActive],
      );
      return row!.id;
    },

    /** Calls the API, as a user or (without one) as a visitor. */
    call(method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, user?: TestUser) {
      const call = request(app.getHttpServer())[method](`/api/v1${path}`);
      return user ? call.set('Authorization', `Bearer ${user.token}`) : call;
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;
