import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

const ADMIN_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const MIGRATIONS = join(import.meta.dirname, '../../../../supabase/migrations');

/** The tests delete data, so they only ever run against this computer. */
export function assertLocal(url: string): void {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) {
    throw new Error('Integration tests only run against a database on localhost.');
  }
}

function urlOf(name: string): string {
  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  return url.toString();
}
export const testDatabaseUrl = (worker: number) => urlOf(`cms_test_${worker}`);

/** Creates an empty database and returns its address. The name always starts with cms_test_. */
export async function createEmptyDatabase(suffix: string | number): Promise<string> {
  assertLocal(ADMIN_URL);
  const name = `cms_test_${suffix}`;
  await withClient(ADMIN_URL, async (admin) => {
    await admin.query(`drop database if exists ${name} with (force)`);
    await admin.query(`create database ${name} template template0`);
  });
  return urlOf(name);
}

/**
 * Creates a database for one Jest worker and runs the real migrations on it. The local
 * Supabase database that developers click around in is not touched.
 */
export async function createTestDatabase(worker: number): Promise<void> {
  await withClient(await createEmptyDatabase(worker), async (db) => {
    // The part of Supabase Auth that the migrations build on.
    await db.query(`create schema auth;
      create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb)`);
    for (const file of (await readdir(MIGRATIONS)).sort()) {
      await db.query(await readFile(join(MIGRATIONS, file), 'utf8'));
    }
  });
}

async function withClient(url: string, work: (db: pg.Client) => Promise<void>): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  try {
    await client.connect();
  } catch (error) {
    throw new Error('The local database is not running. Start it with: pnpm db:start', {
      cause: error,
    });
  }
  try {
    await work(client);
  } finally {
    await client.end();
  }
}
