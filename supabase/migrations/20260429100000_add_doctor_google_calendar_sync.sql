create table if not exists public.doctor_google_calendar_connections (
  id uuid primary key default gen_random_uuid(),
  doctor_user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'google'
    check (provider = 'google'),
  google_account_email text,
  refresh_token_encrypted text,
  access_token_encrypted text,
  access_token_expires_at timestamptz,
  selected_calendar_id text,
  selected_calendar_summary text,
  scopes text[] not null default '{}',
  sync_enabled boolean not null default false,
  sync_status text not null default 'not_connected'
    check (sync_status in ('not_connected', 'connected', 'error', 'disconnected')),
  last_error text,
  connected_at timestamptz,
  disconnected_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (doctor_user_id, provider)
);

create index if not exists doctor_google_calendar_connections_doctor_idx
  on public.doctor_google_calendar_connections (doctor_user_id, provider);

create index if not exists doctor_google_calendar_connections_enabled_idx
  on public.doctor_google_calendar_connections (doctor_user_id)
  where sync_enabled is true;

grant select, insert, update, delete
  on table public.doctor_google_calendar_connections
  to service_role;

alter table public.doctor_google_calendar_connections enable row level security;

drop trigger if exists doctor_google_calendar_connections_set_updated_at
  on public.doctor_google_calendar_connections;

create trigger doctor_google_calendar_connections_set_updated_at
before update on public.doctor_google_calendar_connections
for each row
execute function public.set_updated_at();

create table if not exists public.appointment_google_calendar_events (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  doctor_user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'google'
    check (provider = 'google'),
  calendar_id text not null,
  provider_event_id text,
  provider_event_etag text,
  html_link text,
  sync_status text not null default 'synced'
    check (sync_status in ('synced', 'deleted', 'failed')),
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (provider, doctor_user_id, appointment_id)
);

create unique index if not exists appointment_google_calendar_events_provider_event_idx
  on public.appointment_google_calendar_events (provider, calendar_id, provider_event_id)
  where provider_event_id is not null;

create index if not exists appointment_google_calendar_events_appointment_idx
  on public.appointment_google_calendar_events (appointment_id, doctor_user_id);

create index if not exists appointment_google_calendar_events_doctor_status_idx
  on public.appointment_google_calendar_events (doctor_user_id, sync_status, updated_at desc);

grant select, insert, update, delete
  on table public.appointment_google_calendar_events
  to service_role;

alter table public.appointment_google_calendar_events enable row level security;

drop trigger if exists appointment_google_calendar_events_set_updated_at
  on public.appointment_google_calendar_events;

create trigger appointment_google_calendar_events_set_updated_at
before update on public.appointment_google_calendar_events
for each row
execute function public.set_updated_at();

create table if not exists public.google_calendar_sync_jobs (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  doctor_user_id uuid not null references auth.users (id) on delete cascade,
  action text not null
    check (action in ('upsert', 'delete')),
  idempotency_key text not null unique,
  queue_status text not null default 'pending'
    check (queue_status in ('pending', 'processing', 'succeeded', 'failed', 'cancelled')),
  scheduled_for timestamptz not null default timezone('utc', now()),
  processing_started_at timestamptz,
  completed_at timestamptz,
  retry_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists google_calendar_sync_jobs_queue_idx
  on public.google_calendar_sync_jobs (queue_status, scheduled_for, created_at);

create index if not exists google_calendar_sync_jobs_doctor_appointment_idx
  on public.google_calendar_sync_jobs (doctor_user_id, appointment_id, created_at desc);

grant select, insert, update, delete
  on table public.google_calendar_sync_jobs
  to service_role;

alter table public.google_calendar_sync_jobs enable row level security;

drop trigger if exists google_calendar_sync_jobs_set_updated_at
  on public.google_calendar_sync_jobs;

create trigger google_calendar_sync_jobs_set_updated_at
before update on public.google_calendar_sync_jobs
for each row
execute function public.set_updated_at();
