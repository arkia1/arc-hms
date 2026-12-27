import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { release } from '../src/release/release.js';
import { createEmptyDatabase } from './setup/test-database.js';

describe('release step', () => {
  let url: string;
  let db: pg.Client;
  beforeAll(async () => {
    url = await createEmptyDatabase(`release_${process.env.JEST_WORKER_ID ?? 1}`);
    db = new pg.Client({ connectionString: url });
    await db.connect();
  });
  afterAll(() => db.end());
  const count = async (sql: string) =>
    (await db.query<{ n: number }>(`select count(*)::int as n from ${sql}`)).rows[0]!.n;

  it('stops with a clear message when the login service is not there', async () => {
    await expect(release({ databaseUrl: url, waitSeconds: 0 })).rejects.toThrow(/auth service/);
  });

  it('prepares an empty database and changes nothing the second time', async () => {
    await db.query(
      'create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb)',
    );
    const options = { databaseUrl: url, demoContent: true, firstAdminEmail: 'First@Example.com' };
    await release(options);
    const services = await count('public.clinic_services');
    const slots = await count('public.availability_slots');
    expect(services).toBeGreaterThan(0);
    expect(slots).toBeGreaterThan(0);
    // The account does not exist yet, so nobody became admin.
    expect(await count('public.profiles')).toBe(0);

    for (const email of ['first@example.com', 'second@example.com']) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [randomUUID(), email]);
    }
    await release(options);
    await release({ ...options, firstAdminEmail: 'second@example.com' });
    const { rows } = await db.query(`select email from public.profiles where role = 'admin'`);
    expect(rows).toEqual([{ email: 'first@example.com' }]);
    expect(await count('public.clinic_services')).toBe(services);
    expect(await count('public.availability_slots')).toBe(slots);
    expect(await count('supabase_migrations.schema_migrations')).toBe(3);
  });
});
