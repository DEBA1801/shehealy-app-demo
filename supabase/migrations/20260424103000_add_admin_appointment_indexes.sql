create index if not exists appointments_admin_starts_idx
  on public.appointments (starts_at desc);

create index if not exists appointments_admin_status_starts_idx
  on public.appointments (status, starts_at desc);
