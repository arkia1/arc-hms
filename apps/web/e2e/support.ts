import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import pg from 'pg';

// These tests change data, so the address is fixed to this computer.
const DATABASE = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const INBOX = 'http://127.0.0.1:54324/api/v1';
/** The local test accounts from supabase/seeds/02_local_users.sql. */
const SEED_PASSWORD = 'clinic-local-123';

export async function sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: DATABASE });
  await client.connect();
  try {
    return (await client.query(text, values)).rows as T[];
  } finally {
    await client.end();
  }
}

export const newEmail = () => `e2e-${randomUUID().slice(0, 8)}@example.com`;

/** A confirmed client of its own for one test, made from a seeded account's password. */
export async function createClient(fullName = 'E2E Person') {
  const email = newEmail();
  const id = randomUUID();
  await sql(
    `with source as (select * from auth.users where email = 'client@example.com'), u as (
       insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
         email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
         confirmation_token, recovery_token, email_change, email_change_token_new)
       select instance_id, $1, aud, role, $2, encrypted_password, now(), raw_app_meta_data,
         jsonb_build_object('full_name', $3::text), now(), now(), '', '', '', '' from source
       returning id)
     insert into auth.identities (id, user_id, provider_id, provider, identity_data,
       last_sign_in_at, created_at, updated_at)
     select gen_random_uuid(), id, id::text, 'email',
       jsonb_build_object('sub', id::text, 'email', $2::text), now(), now(), now() from u`,
    [id, email, fullName],
  );
  return { id, email, fullName };
}

export async function logIn(page: Page, email: string, password = SEED_PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).not.toHaveURL(/login/);
}

/** A free slot far enough away that nothing else uses it. */
export async function createSlot(daysAhead: number, time: string) {
  const [slot] = await sql<{ id: string; day: string }>(
    `insert into public.availability_slots (starts_at, ends_at)
     select t, t + interval '30 minutes' from (select
       (((now() at time zone c.timezone)::date + $1::int) + $2::time) at time zone c.timezone as t
       from public.clinic_settings c) x
     returning id, to_char(starts_at at time zone
       (select timezone from public.clinic_settings), 'YYYY-MM-DD') as day`,
    [daysAhead, time],
  );
  return slot!;
}

export async function book(clientId: string, slotId: string, status = 'pending') {
  await sql(
    `insert into public.appointments (client_id, slot_id, service_id, status)
     select $1, $2, id, $3 from public.clinic_services where is_active order by sort_order limit 1`,
    [clientId, slotId, status],
  );
}

/** Waits for an email in the local inbox and returns its text. */
export async function readMail(to: string, subject: RegExp): Promise<string> {
  let id = '';
  await expect(async () => {
    const found = await fetch(`${INBOX}/search?query=${encodeURIComponent(`to:${to}`)}`);
    const { messages } = (await found.json()) as { messages: { ID: string; Subject: string }[] };
    id = messages.find((m) => subject.test(m.Subject))?.ID ?? '';
    expect(id, `email "${subject}" to ${to}`).not.toBe('');
  }).toPass({ timeout: 20_000 });
  const message = (await (await fetch(`${INBOX}/message/${id}`)).json()) as {
    Text: string;
    HTML: string;
  };
  return `${message.Text}\n${message.HTML}`;
}

export const linkIn = (mail: string) =>
  /href="([^"]*verify[^"]*)"/.exec(mail)![1]!.replaceAll('&amp;', '&');
