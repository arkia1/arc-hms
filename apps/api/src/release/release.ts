import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

const SUPABASE = join(import.meta.dirname, '../../../../supabase');
/** Any fixed number; it stops two releases from running at the same time. */
const LOCK = 488_2026;

export interface ReleaseOptions {
  databaseUrl: string;
  /** Adds services, news and time slots when the clinic has no services yet. */
  demoContent?: boolean;
  /** Makes this existing account the first admin. Does nothing once there is an admin. */
  firstAdminEmail?: string | undefined;
  /** How long to wait for Supabase Auth to create its tables on the very first start. */
  waitSeconds?: number;
  log?: (message: string) => void;
}

/** Prepares the live database before a new version of the API starts. Safe to run again. */
export async function release(options: ReleaseOptions): Promise<void> {
  const { databaseUrl, demoContent = false, firstAdminEmail, waitSeconds = 120 } = options;
  const log = options.log ?? (() => undefined);
  const db = new pg.Client({ connectionString: databaseUrl });
  await db.connect();
  try {
    await db.query('select pg_advisory_lock($1)', [LOCK]);
    await db.query('create schema if not exists auth');
    await waitForAuth(db, waitSeconds, log);
    await migrate(db, log);
    if (demoContent) await addDemoContent(db, log);
    if (firstAdminEmail) await makeFirstAdmin(db, firstAdminEmail, log);
  } finally {
    await db.end();
  }
}

async function waitForAuth(db: pg.Client, seconds: number, log: (m: string) => void) {
  const deadline = Date.now() + seconds * 1000;
  for (;;) {
    const { rows } = await db.query<{ ready: boolean }>(
      `select to_regclass('auth.users') is not null as ready`,
    );
    if (rows[0]?.ready) return;
    if (Date.now() >= deadline) {
      throw new Error('Supabase Auth has not created its tables. Is the auth service running?');
    }
    log('Waiting for Supabase Auth to create its tables');
    await new Promise((resolve) => setTimeout(resolve, 3_000));
  }
}

/** Uses the same history table as the Supabase CLI, so both tools understand each other. */
async function migrate(db: pg.Client, log: (m: string) => void) {
  await db.query(`create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations
      (version text primary key, statements text[], name text)`);
  const { rows } = await db.query<{ version: string }>(
    'select version from supabase_migrations.schema_migrations',
  );
  const done = new Set(rows.map((row) => row.version));
  const files = (await readdir(join(SUPABASE, 'migrations'))).filter((f) => f.endsWith('.sql'));
  for (const file of files.sort()) {
    const [, version, name] = /^(\d+)_(.+)\.sql$/.exec(file) ?? [];
    if (!version || done.has(version)) continue;
    const sql = await readFile(join(SUPABASE, 'migrations', file), 'utf8');
    await inTransaction(db, async () => {
      await db.query(sql);
      await db.query(
        'insert into supabase_migrations.schema_migrations (version, name) values ($1, $2)',
        [version, name],
      );
    });
    log(`Applied migration ${file}`);
  }
}

async function addDemoContent(db: pg.Client, log: (m: string) => void) {
  const { rowCount } = await db.query('select 1 from public.clinic_services limit 1');
  if (rowCount) return;
  const sql = await readFile(join(SUPABASE, 'seeds/01_demo_content.sql'), 'utf8');
  await inTransaction(db, () => db.query(sql));
  log('Added demo content');
}

async function makeFirstAdmin(db: pg.Client, email: string, log: (m: string) => void) {
  const { rowCount } = await db.query(
    `update public.profiles set role = 'admin' where lower(email) = lower($1)
       and not exists (select 1 from public.profiles where role = 'admin')`,
    [email.trim()],
  );
  log(rowCount ? 'Made the first admin' : 'First admin: nothing to do');
}

async function inTransaction(db: pg.Client, work: () => Promise<unknown>): Promise<void> {
  await db.query('begin');
  try {
    await work();
    await db.query('commit');
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
}
