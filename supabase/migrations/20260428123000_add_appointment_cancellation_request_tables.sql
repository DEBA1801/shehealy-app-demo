create extension if not exists pgcrypto;

create table if not exists public.appointment_cancellation_requests (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  doctor_user_id uuid not null references auth.users (id) on delete cascade,
  requested_by_role text not null default 'patient'
    check (requested_by_role in ('patient', 'doctor', 'admin')),
  requested_by_user_id uuid references auth.users (id) on delete set null,
  request_reason text,
  status text not null default 'pending_review'
    check (status in ('pending_review', 'approved', 'declined', 'withdrawn')),
  admin_decision_reason text,
  admin_notes text,
  reviewed_by_admin_user_id uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  requested_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (
    (status in ('approved', 'declined') and reviewed_by_admin_user_id is not null and reviewed_at is not null)
    or status in ('pending_review', 'withdrawn')
  ),
  check (
    (status = 'declined' and admin_decision_reason is not null and length(trim(admin_decision_reason)) > 0)
    or status <> 'declined'
  )
);

create table if not exists public.appointment_cancellation_request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.appointment_cancellation_requests (id) on delete cascade,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  actor_user_id uuid references auth.users (id) on delete set null,
  actor_role text not null check (actor_role in ('patient', 'doctor', 'admin', 'system')),
  event_type text not null
    check (
      event_type in (
        'request_created',
        'request_updated',
        'admin_viewed',
        'admin_note_added',
        'request_approved',
        'request_declined',
        'request_withdrawn',
        'refund_marked_not_required',
        'refund_initiated',
        'refund_completed',
        'refund_failed',
        'appointment_cancelled',
        'patient_notified',
        'doctor_notified'
      )
    ),
  event_note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.appointment_refund_records (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.appointment_cancellation_requests (id) on delete cascade,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  payment_id uuid references public.appointment_payments (id) on delete set null,
  refund_status text not null default 'pending'
    check (refund_status in ('not_required', 'pending', 'initiated', 'completed', 'failed')),
  amount_subunits integer check (amount_subunits is null or amount_subunits >= 0),
  currency text not null default 'INR',
  provider text not null default 'razorpay',
  provider_refund_id text,
  provider_payload jsonb not null default '{}'::jsonb,
  admin_notes text,
  processed_by_admin_user_id uuid references auth.users (id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.appointment_cancellation_requests (
  appointment_id,
  patient_user_id,
  doctor_user_id,
  requested_by_role,
  requested_by_user_id,
  status,
  requested_at,
  created_at,
  updated_at
)
select
  appointment.id,
  appointment.patient_user_id,
  appointment.doctor_user_id,
  'patient',
  appointment.patient_user_id,
  'pending_review',
  appointment.patient_cancellation_requested_at,
  appointment.patient_cancellation_requested_at,
  timezone('utc', now())
from public.appointments appointment
where appointment.patient_cancellation_requested_at is not null
  and appointment.status in ('payment_pending', 'requested', 'confirmed')
  and not exists (
    select 1
    from public.appointment_cancellation_requests request
    where request.appointment_id = appointment.id
      and request.requested_at = appointment.patient_cancellation_requested_at
  );

insert into public.appointment_cancellation_request_events (
  request_id,
  appointment_id,
  actor_user_id,
  actor_role,
  event_type,
  event_note,
  metadata,
  created_at
)
select
  request.id,
  request.appointment_id,
  request.requested_by_user_id,
  request.requested_by_role,
  'request_created',
  'Backfilled from appointments.patient_cancellation_requested_at.',
  jsonb_build_object('source', 'appointments.patient_cancellation_requested_at'),
  request.requested_at
from public.appointment_cancellation_requests request
where not exists (
  select 1
  from public.appointment_cancellation_request_events event
  where event.request_id = request.id
    and event.event_type = 'request_created'
);

create unique index if not exists appointment_cancellation_requests_pending_unique
  on public.appointment_cancellation_requests (appointment_id)
  where status = 'pending_review';

create unique index if not exists appointment_cancellation_requests_approved_unique
  on public.appointment_cancellation_requests (appointment_id)
  where status = 'approved';

create index if not exists appointment_cancellation_requests_appointment_idx
  on public.appointment_cancellation_requests (appointment_id, requested_at desc);

create index if not exists appointment_cancellation_requests_patient_idx
  on public.appointment_cancellation_requests (patient_user_id, requested_at desc);

create index if not exists appointment_cancellation_requests_doctor_idx
  on public.appointment_cancellation_requests (doctor_user_id, requested_at desc);

create index if not exists appointment_cancellation_requests_queue_idx
  on public.appointment_cancellation_requests (status, requested_at asc)
  where status = 'pending_review';

create index if not exists appointment_cancellation_request_events_request_idx
  on public.appointment_cancellation_request_events (request_id, created_at desc);

create index if not exists appointment_cancellation_request_events_appointment_idx
  on public.appointment_cancellation_request_events (appointment_id, created_at desc);

create index if not exists appointment_cancellation_request_events_type_idx
  on public.appointment_cancellation_request_events (event_type, created_at desc);

create index if not exists appointment_refund_records_request_idx
  on public.appointment_refund_records (request_id, created_at desc);

create index if not exists appointment_refund_records_appointment_idx
  on public.appointment_refund_records (appointment_id, created_at desc);

create index if not exists appointment_refund_records_payment_idx
  on public.appointment_refund_records (payment_id)
  where payment_id is not null;

create index if not exists appointment_refund_records_status_idx
  on public.appointment_refund_records (refund_status, updated_at desc);

create unique index if not exists appointment_refund_records_provider_refund_unique
  on public.appointment_refund_records (provider, provider_refund_id)
  where provider_refund_id is not null;

grant select, insert, update on table public.appointment_cancellation_requests to service_role;
grant select, insert on table public.appointment_cancellation_request_events to service_role;
grant select, insert, update on table public.appointment_refund_records to service_role;

alter table public.appointment_cancellation_requests enable row level security;
alter table public.appointment_cancellation_request_events enable row level security;
alter table public.appointment_refund_records enable row level security;

drop trigger if exists appointment_cancellation_requests_set_updated_at
  on public.appointment_cancellation_requests;

create trigger appointment_cancellation_requests_set_updated_at
before update on public.appointment_cancellation_requests
for each row
execute function public.set_updated_at();

drop trigger if exists appointment_refund_records_set_updated_at
  on public.appointment_refund_records;

create trigger appointment_refund_records_set_updated_at
before update on public.appointment_refund_records
for each row
execute function public.set_updated_at();

create or replace function public.prevent_appointment_cancellation_request_event_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'appointment_cancellation_request_events are append-only';
end;
$$;

drop trigger if exists appointment_cancellation_request_events_no_update
  on public.appointment_cancellation_request_events;

create trigger appointment_cancellation_request_events_no_update
before update or delete on public.appointment_cancellation_request_events
for each row
execute function public.prevent_appointment_cancellation_request_event_mutation();
