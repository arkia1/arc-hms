import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { createTestApp, type TestApp } from './setup/test-app.js';
import { assertLocal } from './setup/test-database.js';

/** TC-01 with the real local Supabase Auth, to prove that login and API fit together. */
const SUPABASE = process.env.TEST_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const DATABASE =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
// The public key that every local Supabase stack uses. It is not a secret.
const PUBLIC_KEY =
  process.env.TEST_SUPABASE_PUBLIC_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';

describe('TC-01 register and log in', () => {
  const email = `tc01-${randomUUID()}@example.com`;
  const password = randomUUID();
  const auth = (path: string, body: object) =>
    request(SUPABASE).post(`/auth/v1${path}`).set('apikey', PUBLIC_KEY).send(body);
  let db: pg.Client;
  let t: TestApp;

  beforeAll(async () => {
    assertLocal(DATABASE);
    db = new pg.Client({ connectionString: DATABASE });
    await db.connect();
    const { body: keys } = await request(SUPABASE)
      .get('/auth/v1/.well-known/jwks.json')
      .expect(200);
    expect(keys.keys.length).toBeGreaterThan(0);
    t = await createTestApp({ DATABASE_URL: DATABASE, AUTH_ISSUER: `${SUPABASE}/auth/v1` });
    // This test uses the real keys instead of the test keys.
    const { createRemoteJWKSet } = await import('jose');
    const { TokenVerifier } = await import('../src/auth/token-verifier.js');
    Object.assign(t.app.get(TokenVerifier, { strict: false }), {
      keys: createRemoteJWKSet(new URL(`${SUPABASE}/auth/v1/.well-known/jwks.json`)),
    });
  });
  afterAll(async () => {
    await db.query('delete from auth.users where email = $1', [email]);
    await db.end();
    await t.close();
  });

  it('refuses bad sign-ups', async () => {
    await auth('/signup', { email: 'not-an-email', password }).expect(400);
    await auth('/signup', { email, password: 'short' }).expect(422);
  });

  it('creates a client account, needs verification, then accepts the token', async () => {
    await auth('/signup', {
      email,
      password,
      data: { full_name: 'New Person', role: 'admin' },
    }).expect(200);
    const early = await auth('/token?grant_type=password', { email, password }).expect(400);
    expect(early.body.error_code).toBe('email_not_confirmed');

    // What the link in the verification email does.
    await db.query('update auth.users set email_confirmed_at = now() where email = $1', [email]);
    const login = await auth('/token?grant_type=password', { email, password }).expect(200);

    const me = await t
      .call('get', '/me')
      .set('Authorization', `Bearer ${login.body.access_token}`)
      .expect(200);
    expect(me.body).toMatchObject({ email, fullName: 'New Person', role: 'client' });
  });

  it.each(['profiles', 'appointments', 'inquiries', 'clinic_settings', 'notification_outbox'])(
    'the public key cannot read %s',
    async (table) => {
      const response = await request(SUPABASE).get(`/rest/v1/${table}`).set('apikey', PUBLIC_KEY);
      expect([401, 403]).toContain(response.status);
    },
  );
});
