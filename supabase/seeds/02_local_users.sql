-- LOCAL ONLY. Test accounts, one per role. Never run this file on a live database.
-- Password for all of them: clinic-local-123

do $$
declare
  account record;
begin
  for account in
    select * from (values
      ('00000000-0000-4000-8000-000000000001'::uuid, 'client@example.com', 'Deniz Kaya', 'client'),
      ('00000000-0000-4000-8000-000000000002'::uuid, 'client2@example.com', 'Sam Aydin', 'client'),
      ('00000000-0000-4000-8000-000000000003'::uuid, 'staff@example.com', 'Selin Demir', 'staff'),
      ('00000000-0000-4000-8000-000000000004'::uuid, 'admin@example.com', 'Alex Yilmaz', 'admin')
    ) as v(id, email, full_name, role)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', account.id, 'authenticated', 'authenticated', account.email,
      extensions.crypt('clinic-local-123', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', account.full_name, 'phone', '+90 533 000 00 00'),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), account.id, account.id::text, 'email',
      jsonb_build_object('sub', account.id::text, 'email', account.email, 'email_verified', true), now(), now(), now());
    update public.profiles set role = account.role where id = account.id;
  end loop;
end $$;

-- A few bookings and questions, so the staff pages are not empty.
with free as (
  select id, row_number() over (order by starts_at) as n
  from public.availability_slots where starts_at > now() + interval '2 days'
), service as (
  select id, row_number() over (order by sort_order) as n from public.clinic_services
), booked as (
  insert into public.appointments (client_id, slot_id, service_id, status, note)
  select v.client_id, free.id, service.id, v.status, v.note
  from (values
    ('00000000-0000-4000-8000-000000000001'::uuid, 3, 1, 'pending', 'I prefer a short visit, please.'),
    ('00000000-0000-4000-8000-000000000002'::uuid, 5, 3, 'pending', null),
    ('00000000-0000-4000-8000-000000000002'::uuid, 22, 2, 'confirmed', null)
  ) as v(client_id, slot_n, service_n, status, note)
  join free on free.n = v.slot_n
  join service on service.n = v.service_n
  returning id, client_id, status
)
insert into public.appointment_events (appointment_id, to_status, actor_id)
select id, status, client_id from booked;

insert into public.inquiries (reference, name, email, message) values
  ('INQ-DEMO01', 'Robin Kara', 'robin@example.com', 'Do you have parking close to the clinic?'),
  ('INQ-DEMO02', 'Mina Oz', 'mina@example.com', 'Can I bring both of my children to one appointment?');
