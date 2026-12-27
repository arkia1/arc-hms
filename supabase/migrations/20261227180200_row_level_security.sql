-- DB-03: Row-Level Security is on everywhere, with no policies. The public Supabase key can
-- therefore read and write nothing; all data goes through the NestJS API.

alter table public.profiles enable row level security;
alter table public.clinic_settings enable row level security;
alter table public.opening_hours enable row level security;
alter table public.clinic_services enable row level security;
alter table public.availability_slots enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_events enable row level security;
alter table public.announcements enable row level security;
alter table public.inquiries enable row level security;
alter table public.notification_outbox enable row level security;

revoke execute on function public.handle_new_user() from public;
revoke execute on function public.handle_user_email_change() from public;

-- These roles exist on Supabase but not on a plain PostgreSQL server.
do $$
declare
  api_role text;
begin
  foreach api_role in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = api_role) then
      execute format('revoke all on all tables in schema public from %I', api_role);
      execute format('revoke all on all sequences in schema public from %I', api_role);
      execute format('revoke all on all functions in schema public from %I', api_role);
      execute format('alter default privileges in schema public revoke all on tables from %I', api_role);
    end if;
  end loop;
end $$;
