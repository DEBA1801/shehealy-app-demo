alter table public.appointments
  add column if not exists cancelled_by_role text
    check (cancelled_by_role in ('patient', 'doctor', 'admin')),
  add column if not exists healie_cancellation_requested_at timestamptz;

create index if not exists appointments_healie_cancellation_requested_at_idx
  on public.appointments (healie_cancellation_requested_at desc)
  where healie_cancellation_requested_at is not null;
