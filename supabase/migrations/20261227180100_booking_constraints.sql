-- DB-02: the database itself prevents double bookings.

-- BR-7: two slots can never overlap. "[)" lets one slot start exactly when another ends.
alter table public.availability_slots
  add constraint availability_slots_no_overlap
  exclude using gist (tstzrange(starts_at, ends_at, '[)') with &&);

-- BR-1: one active booking per slot. Rejected and cancelled bookings free the slot again.
create unique index appointments_one_active_per_slot
  on public.appointments (slot_id)
  where status in ('pending', 'confirmed');
