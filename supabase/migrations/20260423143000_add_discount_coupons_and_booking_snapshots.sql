create table if not exists public.discount_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  normalized_code text not null unique,
  status text not null check (status in ('active', 'retired')),
  discount_type text not null check (discount_type in ('percentage', 'flat')),
  discount_value numeric not null check (discount_value > 0),
  currency text,
  expires_at timestamptz,
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  created_by_admin_user_id uuid references auth.users (id) on delete set null,
  retired_by_admin_user_id uuid references auth.users (id) on delete set null,
  retired_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (discount_type = 'percentage' and discount_value <= 100)
    or discount_type = 'flat'
  )
);

create table if not exists public.discount_coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.discount_coupons (id) on delete restrict,
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  coupon_code text not null,
  discount_type text not null,
  discount_value numeric not null,
  base_amount numeric not null,
  discount_amount numeric not null,
  final_amount numeric not null,
  currency text not null,
  redeemed_at timestamptz not null default now()
);

create unique index if not exists discount_coupon_redemptions_coupon_patient_unique
  on public.discount_coupon_redemptions (coupon_id, patient_user_id);

create unique index if not exists discount_coupon_redemptions_appointment_unique
  on public.discount_coupon_redemptions (appointment_id);

alter table public.appointments
  add column if not exists base_price_amount numeric,
  add column if not exists discount_coupon_id uuid references public.discount_coupons (id) on delete set null,
  add column if not exists discount_coupon_code text,
  add column if not exists discount_type text,
  add column if not exists discount_value numeric,
  add column if not exists discount_amount numeric,
  add column if not exists final_price_amount numeric;

alter table public.appointment_payments
  add column if not exists discount_coupon_id uuid references public.discount_coupons (id) on delete set null,
  add column if not exists discount_coupon_code text,
  add column if not exists base_amount_subunits integer,
  add column if not exists discount_amount_subunits integer;

grant select, insert, update on table public.discount_coupons to service_role;
grant select, insert, update on table public.discount_coupon_redemptions to service_role;

alter table public.discount_coupons enable row level security;
alter table public.discount_coupon_redemptions enable row level security;
