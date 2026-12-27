-- Demo content for a general / family clinic. Safe to run on the live demo: it creates no accounts.
-- Running it twice does not create duplicates.

update public.clinic_settings set
  name = 'Arc Family Clinic',
  tagline = 'Everyday care for every age',
  description = 'A small general practice for families. We look after check-ups, vaccinations and the everyday health questions in between.',
  phone = '+90 392 000 00 00',
  email = 'hello@arc-clinic.example',
  address = '12 Example Street, Nicosia',
  timezone = 'Asia/Famagusta';

update public.opening_hours set is_closed = false, opens_at = '09:00', closes_at = '17:00' where weekday between 1 and 5;
update public.opening_hours set is_closed = false, opens_at = '09:00', closes_at = '13:00' where weekday = 6;
update public.opening_hours set is_closed = true, opens_at = null, closes_at = null where weekday = 0;

insert into public.clinic_services (name, description, sort_order) values
  ('General check-up', 'A routine visit to look at your overall health and talk through any concerns.', 1),
  ('Child check-up', 'Growth and development checks for babies, children and teenagers.', 2),
  ('Vaccination', 'Routine and travel vaccinations for adults and children.', 3),
  ('Blood pressure check', 'A quick measurement with advice on what the numbers mean.', 4),
  ('Blood test', 'Sample taken at the clinic. Please ask us whether you need to fast beforehand.', 5),
  ('Follow-up visit', 'A return visit after an earlier appointment.', 6)
on conflict do nothing;

-- Free slots for the next 21 days, following the opening hours in the clinic's own time zone.
insert into public.availability_slots (starts_at, ends_at)
select s.starts_at, s.starts_at + interval '30 minutes'
from public.clinic_settings c
cross join generate_series(1, 21) as d(day_offset)
cross join lateral (select ((now() at time zone c.timezone)::date + d.day_offset) as local_day) day
join public.opening_hours h on h.weekday = extract(dow from day.local_day) and not h.is_closed
cross join lateral (
  select (t at time zone c.timezone) as starts_at
  from generate_series(day.local_day + h.opens_at, day.local_day + h.closes_at - interval '30 minutes', interval '30 minutes') as t
) s
on conflict do nothing;

insert into public.announcements (title, body, status, published_at)
select v.title, v.body, v.status, v.published_at
from (values
  ('Book your visit online', E'You can now choose a free time and book it yourself, at any hour.\n\nNew bookings are confirmed by our team. You will get an email when the status changes.', 'published', now() - interval '1 day'),
  ('Saturday mornings are back', E'From this month we are open on Saturdays from 09:00 to 13:00.', 'published', now() - interval '6 days'),
  ('Winter vaccination appointments', E'Appointments for seasonal vaccinations are available now. Choose "Vaccination" when you book.', 'published', now() - interval '12 days'),
  ('Holiday opening hours', E'Draft: confirm the dates before publishing.', 'draft', null::timestamptz)
) as v(title, body, status, published_at)
where not exists (select 1 from public.announcements);
