create table if not exists public.eiva_subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  amount_subunits integer not null check (amount_subunits > 0),
  currency text not null default 'INR',
  billing_interval text not null check (billing_interval in ('monthly')),
  razorpay_plan_id text unique,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.eiva_subscription_plans (
  code,
  name,
  amount_subunits,
  currency,
  billing_interval
)
values ('standard', 'Standard', 9900, 'INR', 'monthly')
on conflict (code) do update
set
  name = excluded.name,
  amount_subunits = excluded.amount_subunits,
  currency = excluded.currency,
  billing_interval = excluded.billing_interval,
  updated_at = timezone('utc', now());

create table if not exists public.eiva_usage_counters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  guest_token uuid,
  free_questions_used integer not null default 0
    check (free_questions_used >= 0),
  merged_into_user_id uuid references auth.users (id) on delete set null,
  merged_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (
    (user_id is not null and guest_token is null) or
    (user_id is null and guest_token is not null)
  )
);

create unique index if not exists eiva_usage_counters_user_unique
  on public.eiva_usage_counters (user_id)
  where user_id is not null;

create unique index if not exists eiva_usage_counters_guest_unique
  on public.eiva_usage_counters (guest_token)
  where guest_token is not null;

create table if not exists public.eiva_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.eiva_subscription_plans (id),
  provider text not null default 'razorpay' check (provider = 'razorpay'),
  razorpay_subscription_id text not null unique,
  razorpay_customer_id text,
  status text not null default 'created'
    check (
      status in (
        'created',
        'authenticated',
        'active',
        'pending',
        'halted',
        'paused',
        'cancelled',
        'completed',
        'expired'
      )
    ),
  current_start timestamptz,
  current_end timestamptz,
  charge_at timestamptz,
  ended_at timestamptz,
  cancel_at_cycle_end boolean not null default false,
  paid_count integer not null default 0,
  remaining_count integer,
  provider_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists eiva_subscriptions_user_status_idx
  on public.eiva_subscriptions (user_id, status, current_end desc);

create unique index if not exists eiva_subscriptions_one_open_per_user
  on public.eiva_subscriptions (user_id)
  where status in ('created', 'authenticated', 'active', 'pending', 'halted', 'paused');

create table if not exists public.eiva_subscription_payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null
    references public.eiva_subscriptions (id) on delete cascade,
  razorpay_payment_id text not null unique,
  razorpay_invoice_id text,
  status text not null default 'captured',
  amount_subunits integer,
  currency text,
  billing_period_start timestamptz,
  billing_period_end timestamptz,
  provider_payload jsonb not null default '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists eiva_subscription_payments_subscription_idx
  on public.eiva_subscription_payments (subscription_id, created_at desc);

alter table public.eiva_subscription_plans enable row level security;
alter table public.eiva_usage_counters enable row level security;
alter table public.eiva_subscriptions enable row level security;
alter table public.eiva_subscription_payments enable row level security;

grant select, insert, update on table public.eiva_subscription_plans to service_role;
grant select, insert, update on table public.eiva_usage_counters to service_role;
grant select, insert, update on table public.eiva_subscriptions to service_role;
grant select, insert, update on table public.eiva_subscription_payments to service_role;

drop policy if exists "Users can view their EIVA subscriptions"
  on public.eiva_subscriptions;
create policy "Users can view their EIVA subscriptions"
on public.eiva_subscriptions
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can view EIVA subscription plans"
  on public.eiva_subscription_plans;
create policy "Users can view EIVA subscription plans"
on public.eiva_subscription_plans
for select
to authenticated
using (is_active = true);

drop trigger if exists eiva_subscription_plans_set_updated_at
  on public.eiva_subscription_plans;
create trigger eiva_subscription_plans_set_updated_at
before update on public.eiva_subscription_plans
for each row execute function public.set_updated_at();

drop trigger if exists eiva_usage_counters_set_updated_at
  on public.eiva_usage_counters;
create trigger eiva_usage_counters_set_updated_at
before update on public.eiva_usage_counters
for each row execute function public.set_updated_at();

drop trigger if exists eiva_subscriptions_set_updated_at
  on public.eiva_subscriptions;
create trigger eiva_subscriptions_set_updated_at
before update on public.eiva_subscriptions
for each row execute function public.set_updated_at();

drop trigger if exists eiva_subscription_payments_set_updated_at
  on public.eiva_subscription_payments;
create trigger eiva_subscription_payments_set_updated_at
before update on public.eiva_subscription_payments
for each row execute function public.set_updated_at();

create or replace function public.get_eiva_entitlement(
  p_user_id uuid default null,
  p_guest_token uuid default null
)
returns table (
  can_send_message boolean,
  free_questions_used integer,
  free_questions_remaining integer,
  subscription_status text,
  current_period_end timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used integer := 0;
  v_historical integer := 0;
  v_subscription_status text;
  v_current_period_end timestamptz;
  v_subscribed boolean := false;
begin
  if (p_user_id is null) = (p_guest_token is null) then
    raise exception 'Exactly one EIVA identity is required.';
  end if;

  if p_user_id is not null then
    select count(*)::integer
      into v_historical
      from public.ai_chat_messages
      where sender_user_id = p_user_id
        and sender_role::text = 'patient';

    insert into public.eiva_usage_counters (user_id, free_questions_used)
    values (p_user_id, least(v_historical, 15))
    on conflict (user_id) where user_id is not null
    do update set free_questions_used = greatest(
      public.eiva_usage_counters.free_questions_used,
      least(v_historical, 15)
    );

    select status, current_end
      into v_subscription_status, v_current_period_end
      from public.eiva_subscriptions
      where user_id = p_user_id
        and (
          status in ('authenticated', 'active') or
          (
            status = 'cancelled' and
            current_end is not null and
            current_end > timezone('utc', now())
          )
        )
      order by created_at desc
      limit 1;

    v_subscribed := found;
  else
    insert into public.eiva_usage_counters (guest_token)
    values (p_guest_token)
    on conflict (guest_token) where guest_token is not null do nothing;
  end if;

  select counter.free_questions_used
    into v_used
    from public.eiva_usage_counters counter
    where
      (p_user_id is not null and counter.user_id = p_user_id) or
      (p_guest_token is not null and counter.guest_token = p_guest_token);

  return query select
    v_subscribed or v_used < 15,
    v_used,
    greatest(15 - v_used, 0),
    v_subscription_status,
    v_current_period_end;
end;
$$;

create or replace function public.consume_eiva_question(
  p_user_id uuid default null,
  p_guest_token uuid default null
)
returns table (
  allowed boolean,
  free_questions_used integer,
  free_questions_remaining integer,
  subscription_status text,
  current_period_end timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entitlement record;
  v_used integer;
begin
  perform pg_advisory_xact_lock(
    hashtextextended(coalesce(p_user_id::text, p_guest_token::text), 0)
  );

  select *
    into v_entitlement
    from public.get_eiva_entitlement(p_user_id, p_guest_token);

  if v_entitlement.subscription_status is not null then
    return query select
      true,
      v_entitlement.free_questions_used,
      v_entitlement.free_questions_remaining,
      v_entitlement.subscription_status,
      v_entitlement.current_period_end;
    return;
  end if;

  if not v_entitlement.can_send_message then
    return query select
      false,
      v_entitlement.free_questions_used,
      0,
      null::text,
      null::timestamptz;
    return;
  end if;

  update public.eiva_usage_counters counter
  set free_questions_used = counter.free_questions_used + 1
  where
    (p_user_id is not null and counter.user_id = p_user_id) or
    (p_guest_token is not null and counter.guest_token = p_guest_token)
  returning counter.free_questions_used into v_used;

  return query select
    true,
    v_used,
    greatest(15 - v_used, 0),
    null::text,
    null::timestamptz;
end;
$$;

create or replace function public.merge_eiva_guest_usage(
  p_user_id uuid,
  p_guest_token uuid
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guest_used integer := 0;
  v_user_used integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  select free_questions_used
    into v_guest_used
    from public.eiva_usage_counters
    where guest_token = p_guest_token
    for update;

  v_guest_used := coalesce(v_guest_used, 0);

  insert into public.eiva_usage_counters (user_id, free_questions_used)
  values (p_user_id, v_guest_used)
  on conflict (user_id) where user_id is not null
  do update set free_questions_used = greatest(
    public.eiva_usage_counters.free_questions_used,
    excluded.free_questions_used
  )
  returning free_questions_used into v_user_used;

  update public.eiva_usage_counters
  set
    merged_into_user_id = p_user_id,
    merged_at = timezone('utc', now())
  where guest_token = p_guest_token;

  return v_user_used;
end;
$$;

revoke all on function public.get_eiva_entitlement(uuid, uuid) from public;
revoke all on function public.consume_eiva_question(uuid, uuid) from public;
revoke all on function public.merge_eiva_guest_usage(uuid, uuid) from public;
grant execute on function public.get_eiva_entitlement(uuid, uuid) to service_role;
grant execute on function public.consume_eiva_question(uuid, uuid) to service_role;
grant execute on function public.merge_eiva_guest_usage(uuid, uuid) to service_role;
