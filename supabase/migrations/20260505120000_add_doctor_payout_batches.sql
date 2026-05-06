alter table public.admin_action_logs
  drop constraint if exists admin_action_logs_entity_type_check;

alter table public.admin_action_logs
  add constraint admin_action_logs_entity_type_check
  check (entity_type in ('doctor', 'patient', 'appointment', 'payout'));

create table if not exists public.doctor_payout_batches (
  id uuid primary key default gen_random_uuid(),
  doctor_user_id uuid not null references auth.users (id) on delete cascade,
  period_from timestamptz,
  period_to timestamptz,
  status text not null default 'pending_transfer'
    check (status in ('draft', 'pending_transfer', 'paid', 'cancelled')),
  currency text not null default 'INR',
  gross_collected_subunits integer not null check (gross_collected_subunits >= 0),
  service_charge_subunits integer not null check (service_charge_subunits >= 0),
  doctor_payout_subunits integer not null check (doctor_payout_subunits >= 0),
  payment_count integer not null check (payment_count >= 0),
  bank_account_holder_name text,
  bank_account_number_encrypted text,
  bank_account_number_last4 text,
  bank_ifsc_code text,
  bank_name text,
  bank_account_type text,
  transfer_reference text,
  paid_at timestamptz,
  paid_by_admin_user_id uuid references auth.users (id) on delete set null,
  cancelled_at timestamptz,
  cancelled_by_admin_user_id uuid references auth.users (id) on delete set null,
  cancellation_reason text,
  admin_notes text,
  created_by_admin_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (gross_collected_subunits = service_charge_subunits + doctor_payout_subunits),
  check (
    status <> 'paid'
    or (transfer_reference is not null and paid_at is not null)
  ),
  check (
    status <> 'cancelled'
    or (cancelled_at is not null and cancellation_reason is not null)
  )
);

create table if not exists public.doctor_payout_batch_items (
  id uuid primary key default gen_random_uuid(),
  payout_batch_id uuid not null references public.doctor_payout_batches (id) on delete cascade,
  payment_id uuid not null references public.appointment_payments (id) on delete restrict,
  appointment_id uuid not null references public.appointments (id) on delete restrict,
  amount_subunits integer not null check (amount_subunits > 0),
  service_charge_subunits integer not null check (service_charge_subunits >= 0),
  doctor_share_subunits integer not null check (doctor_share_subunits >= 0),
  currency text not null default 'INR',
  captured_at timestamptz not null,
  released_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  check (amount_subunits = service_charge_subunits + doctor_share_subunits)
);

create index if not exists doctor_payout_batches_doctor_status_idx
  on public.doctor_payout_batches (doctor_user_id, status, created_at desc);

create index if not exists doctor_payout_batches_period_idx
  on public.doctor_payout_batches (period_from, period_to);

create index if not exists doctor_payout_batch_items_batch_idx
  on public.doctor_payout_batch_items (payout_batch_id);

create unique index if not exists doctor_payout_batch_items_active_payment_uidx
  on public.doctor_payout_batch_items (payment_id)
  where released_at is null;

drop trigger if exists doctor_payout_batches_set_updated_at on public.doctor_payout_batches;

create trigger doctor_payout_batches_set_updated_at
before update on public.doctor_payout_batches
for each row
execute function public.set_updated_at();

grant select, insert, update on table public.doctor_payout_batches to service_role;
grant select, insert, update on table public.doctor_payout_batch_items to service_role;

alter table public.doctor_payout_batches enable row level security;
alter table public.doctor_payout_batch_items enable row level security;
