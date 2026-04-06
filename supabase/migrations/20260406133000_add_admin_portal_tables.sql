create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

alter table if exists public.doctor_profiles
  add column if not exists admin_review_reason text,
  add column if not exists admin_reviewed_by uuid references auth.users (id) on delete set null,
  add column if not exists admin_reviewed_at timestamptz;

create table if not exists public.admin_action_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references auth.users (id) on delete cascade,
  action_type text not null,
  entity_type text not null
    check (entity_type in ('doctor', 'patient', 'appointment')),
  entity_id uuid not null,
  target_user_id uuid references auth.users (id) on delete set null,
  reason text,
  metadata jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists admin_action_logs_admin_user_id_idx
  on public.admin_action_logs (admin_user_id);

create index if not exists admin_action_logs_entity_idx
  on public.admin_action_logs (entity_type, entity_id, created_at desc);

create index if not exists admin_action_logs_action_type_idx
  on public.admin_action_logs (action_type, created_at desc);

grant select, insert, update, delete on table public.admin_action_logs to service_role;

alter table public.admin_action_logs enable row level security;

create table if not exists public.admin_notes (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references auth.users (id) on delete cascade,
  entity_type text not null
    check (entity_type in ('doctor', 'patient', 'appointment')),
  entity_id uuid not null,
  note_text text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists admin_notes_entity_idx
  on public.admin_notes (entity_type, entity_id, created_at desc);

create index if not exists admin_notes_admin_user_id_idx
  on public.admin_notes (admin_user_id);

grant select, insert, update, delete on table public.admin_notes to service_role;

alter table public.admin_notes enable row level security;

drop trigger if exists admin_notes_set_updated_at on public.admin_notes;

create trigger admin_notes_set_updated_at
before update on public.admin_notes
for each row
execute function public.set_updated_at();

create table if not exists public.admin_cases (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null
    check (entity_type in ('doctor', 'patient', 'appointment')),
  entity_id uuid not null,
  queue_type text not null
    check (queue_type in ('doctor_review', 'patient_risk', 'appointment_exception')),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  assigned_admin_user_id uuid references auth.users (id) on delete set null,
  acknowledged_at timestamptz,
  escalated_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint admin_cases_queue_entity_unique unique (queue_type, entity_type, entity_id)
);

create index if not exists admin_cases_status_priority_idx
  on public.admin_cases (queue_type, status, priority, updated_at desc);

create index if not exists admin_cases_assigned_admin_idx
  on public.admin_cases (assigned_admin_user_id, status, updated_at desc);

grant select, insert, update, delete on table public.admin_cases to service_role;

alter table public.admin_cases enable row level security;

drop trigger if exists admin_cases_set_updated_at on public.admin_cases;

create trigger admin_cases_set_updated_at
before update on public.admin_cases
for each row
execute function public.set_updated_at();
