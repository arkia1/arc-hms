-- DB-01: core tables. All times are stored in UTC (timestamptz).

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- One row per login account. The role is always decided here, never by the client.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text check (char_length(phone) <= 30),
  role text not null default 'client' check (role in ('client', 'staff', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);

create table public.clinic_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  name text not null check (char_length(name) between 1 and 120),
  tagline text not null default '' check (char_length(tagline) <= 200),
  description text not null default '' check (char_length(description) <= 2000),
  phone text not null default '' check (char_length(phone) <= 30),
  email text not null default '' check (char_length(email) <= 254),
  address text not null default '' check (char_length(address) <= 300),
  timezone text not null default 'Asia/Famagusta',
  min_lead_hours integer not null default 2 check (min_lead_hours between 0 and 168),
  max_advance_days integer not null default 60 check (max_advance_days between 1 and 365),
  max_active_bookings integer not null default 3 check (max_active_bookings between 1 and 20),
  cancel_window_hours integer not null default 24 check (cancel_window_hours between 0 and 168),
  updated_at timestamptz not null default now()
);

-- Weekday follows JavaScript and Postgres "dow": 0 = Sunday ... 6 = Saturday.
create table public.opening_hours (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null unique check (weekday between 0 and 6),
  is_closed boolean not null default false,
  opens_at time,
  closes_at time,
  check (is_closed or (opens_at is not null and closes_at is not null and opens_at < closes_at))
);

create table public.clinic_services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index clinic_services_name_key on public.clinic_services (lower(name));

create table public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_blocked boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at = starts_at + interval '30 minutes')
);
create index availability_slots_starts_at_idx on public.availability_slots (starts_at);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete restrict,
  slot_id uuid not null references public.availability_slots (id) on delete restrict,
  service_id uuid not null references public.clinic_services (id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'rejected', 'cancelled', 'completed', 'no_show')),
  note text check (char_length(note) <= 500),
  status_reason text check (char_length(status_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'rejected' or status_reason is not null)
);
create index appointments_client_idx on public.appointments (client_id, status);
create index appointments_slot_idx on public.appointments (slot_id);
create index appointments_service_idx on public.appointments (service_id);

-- Status history: one row for every change, including the first booking.
create table public.appointment_events (
  id bigint generated always as identity primary key,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  from_status text,
  to_status text not null,
  reason text,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index appointment_events_appointment_idx on public.appointment_events (appointment_id);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 10000),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or published_at is not null)
);
create index announcements_public_idx on public.announcements (published_at desc) where status = 'published';

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  client_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254),
  message text not null check (char_length(message) between 1 and 2000),
  status text not null default 'open' check (status in ('open', 'answered')),
  reply text check (char_length(reply) <= 4000),
  replied_by uuid references public.profiles (id) on delete set null,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'answered' or (reply is not null and replied_at is not null))
);
create index inquiries_status_idx on public.inquiries (status, created_at desc);
create index inquiries_client_idx on public.inquiries (client_id);

-- Emails waiting to be sent. Written in the same transaction as the change that caused them.
create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  template text not null check (template in
    ('booking_received', 'booking_confirmed', 'booking_rejected', 'booking_cancelled', 'inquiry_reply')),
  recipient_email text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notification_outbox_due_idx on public.notification_outbox (next_attempt_at) where status = 'pending';

create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger clinic_settings_updated before update on public.clinic_settings
  for each row execute function public.set_updated_at();
create trigger clinic_services_updated before update on public.clinic_services
  for each row execute function public.set_updated_at();
create trigger appointments_updated before update on public.appointments
  for each row execute function public.set_updated_at();
create trigger announcements_updated before update on public.announcements
  for each row execute function public.set_updated_at();

-- Sign-up creates the profile. Any "role" sent by the browser is ignored on purpose.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    nullif(left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 30), ''),
    'client'
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- The app needs one settings row and seven weekdays to work, so they belong to the schema.
insert into public.clinic_settings (name) values ('Clinic');
insert into public.opening_hours (weekday, is_closed, opens_at, closes_at) values
  (0, true, null, null),
  (1, false, '09:00', '17:00'),
  (2, false, '09:00', '17:00'),
  (3, false, '09:00', '17:00'),
  (4, false, '09:00', '17:00'),
  (5, false, '09:00', '17:00'),
  (6, true, null, null);
