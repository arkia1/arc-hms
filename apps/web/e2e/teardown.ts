import { sql } from './support';

/** Removes everything the tests made, and only that. */
export default async function teardown() {
  const mine = `select id from public.profiles where email like 'e2e-%@example.com'`;
  await sql(`delete from public.appointments where client_id in (${mine})`);
  await sql(`delete from public.inquiries where email like 'e2e-%@example.com'`);
  await sql(
    `delete from public.notification_outbox where recipient_email like 'e2e-%@example.com'`,
  );
  await sql(`delete from public.announcements where title like 'E2E %'`);
  await sql(`delete from public.clinic_services where name like 'E2E %'`);
  await sql(`delete from auth.users where email like 'e2e-%@example.com'`);
  // The tests use times outside the opening hours, which the seed never creates.
  await sql(`delete from public.availability_slots s where
    extract(hour from s.starts_at at time zone (select timezone from public.clinic_settings)) >= 18
    and not exists (select 1 from public.appointments a where a.slot_id = s.id)`);
}
