create table if not exists public.patient_admin_controls (
  patient_user_id uuid primary key references auth.users (id) on delete cascade,
  access_status text not null default 'active'
    check (access_status in ('active', 'suspended')),
  access_reason text,
  access_updated_at timestamptz,
  access_updated_by uuid references auth.users (id) on delete set null,
  duplicate_status text not null default 'clear'
    check (duplicate_status in ('clear', 'flagged')),
  duplicate_reason text,
  duplicate_updated_at timestamptz,
  duplicate_updated_by uuid references auth.users (id) on delete set null,
  bookings_status text not null default 'active'
    check (bookings_status in ('active', 'paused')),
  bookings_reason text,
  bookings_updated_at timestamptz,
  bookings_updated_by uuid references auth.users (id) on delete set null,
  chat_status text not null default 'active'
    check (chat_status in ('active', 'paused')),
  chat_reason text,
  chat_updated_at timestamptz,
  chat_updated_by uuid references auth.users (id) on delete set null,
  manual_review_required boolean not null default false,
  manual_review_reason text,
  manual_review_updated_at timestamptz,
  manual_review_updated_by uuid references auth.users (id) on delete set null,
  outreach_status text not null default 'new'
    check (outreach_status in ('new', 'under_review', 'contact_attempted', 'resolved')),
  outreach_note text,
  outreach_updated_at timestamptz,
  outreach_updated_by uuid references auth.users (id) on delete set null,
  risk_status text not null default 'normal'
    check (risk_status in ('normal', 'flagged')),
  risk_reason text,
  risk_updated_at timestamptz,
  risk_updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists patient_admin_controls_access_status_idx
  on public.patient_admin_controls (access_status, updated_at desc);

create index if not exists patient_admin_controls_manual_review_idx
  on public.patient_admin_controls (manual_review_required, updated_at desc);

create index if not exists patient_admin_controls_risk_status_idx
  on public.patient_admin_controls (risk_status, updated_at desc);

grant select, insert, update, delete on table public.patient_admin_controls to service_role;

alter table public.patient_admin_controls enable row level security;

drop trigger if exists patient_admin_controls_set_updated_at on public.patient_admin_controls;

create trigger patient_admin_controls_set_updated_at
before update on public.patient_admin_controls
for each row
execute function public.set_updated_at();
