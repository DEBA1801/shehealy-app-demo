do $$
begin
  if to_regtype('public.appointment_status') is not null then
    alter type public.appointment_status add value if not exists 'payment_pending';
    alter type public.appointment_status add value if not exists 'payment_failed';
    alter type public.appointment_status add value if not exists 'payment_expired';
  end if;
end $$;

do $$
declare
  constraint_record record;
  is_status_enum boolean;
begin
  select attribute.atttypid = to_regtype('public.appointment_status')
    into is_status_enum
  from pg_attribute attribute
  where attribute.attrelid = 'public.appointments'::regclass
    and attribute.attname = 'status'
    and not attribute.attisdropped;

  if coalesce(is_status_enum, false) then
    return;
  end if;

  for constraint_record in
    select conname
    from pg_constraint
    where conrelid = 'public.appointments'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
      and pg_get_constraintdef(oid) ilike '%requested%'
      and pg_get_constraintdef(oid) ilike '%confirmed%'
  loop
    execute format('alter table public.appointments drop constraint if exists %I', constraint_record.conname);
  end loop;
end $$;

do $$
declare
  is_status_enum boolean;
begin
  select attribute.atttypid = to_regtype('public.appointment_status')
    into is_status_enum
  from pg_attribute attribute
  where attribute.attrelid = 'public.appointments'::regclass
    and attribute.attname = 'status'
    and not attribute.attisdropped;

  if not coalesce(is_status_enum, false) then
    alter table public.appointments
      add constraint appointments_status_check
      check (
        status in (
          'payment_pending',
          'requested',
          'confirmed',
          'completed',
          'cancelled',
          'no_show',
          'payment_failed',
          'payment_expired'
        )
      );
  end if;
end $$;

create table if not exists public.appointment_payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  doctor_user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'razorpay' check (provider = 'razorpay'),
  status text not null default 'order_created'
    check (status in ('order_created', 'checkout_verified', 'captured', 'failed', 'expired')),
  amount_subunits integer not null check (amount_subunits > 0),
  currency text not null default 'INR',
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  razorpay_signature text,
  receipt text not null,
  order_payload jsonb not null default '{}'::jsonb,
  payment_payload jsonb not null default '{}'::jsonb,
  failure_code text,
  failure_description text,
  signature_verified_at timestamptz,
  captured_at timestamptz,
  failed_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists appointment_payments_appointment_id_idx
  on public.appointment_payments (appointment_id);

create index if not exists appointment_payments_patient_status_idx
  on public.appointment_payments (patient_user_id, status, created_at desc);

create index if not exists appointment_payments_expires_idx
  on public.appointment_payments (status, expires_at);

create table if not exists public.razorpay_webhook_events (
  event_id text primary key,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz,
  processing_error text,
  created_at timestamptz not null default now()
);

grant select, insert, update on table public.appointment_payments to service_role;
grant select, insert, update on table public.razorpay_webhook_events to service_role;

alter table public.appointment_payments enable row level security;
alter table public.razorpay_webhook_events enable row level security;
