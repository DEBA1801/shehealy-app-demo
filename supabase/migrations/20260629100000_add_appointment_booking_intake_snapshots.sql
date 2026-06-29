alter table public.appointments
  add column if not exists booking_intake jsonb,
  add column if not exists personal_snapshot jsonb;

create index if not exists appointments_booking_intake_age_band_idx
  on public.appointments ((booking_intake ->> 'age_band'))
  where booking_intake is not null;
