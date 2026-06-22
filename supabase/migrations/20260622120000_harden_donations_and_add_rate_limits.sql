drop policy if exists "Allow public read access to completed donations"
  on public.donations;
drop policy if exists "Allow public insert to donations"
  on public.donations;

revoke all on table public.donations from anon, authenticated;
grant select, insert, update, delete on table public.donations to service_role;

alter table public.donations
  add column if not exists completed_at timestamptz,
  add column if not exists failed_at timestamptz,
  add column if not exists verified_amount bigint,
  add column if not exists verified_currency text,
  add column if not exists confirmed_by uuid references auth.users(id) on delete set null,
  add column if not exists manual_reference text,
  add column if not exists failure_reason text;

update public.donations
set completed_at = coalesce(completed_at, created_at)
where status = 'completed';

create unique index if not exists donations_razorpay_order_id_unique
  on public.donations (razorpay_order_id)
  where razorpay_order_id is not null;

create unique index if not exists donations_razorpay_payment_id_unique
  on public.donations (razorpay_payment_id)
  where razorpay_payment_id is not null;

alter table public.admin_action_logs
  drop constraint if exists admin_action_logs_entity_type_check;

alter table public.admin_action_logs
  add constraint admin_action_logs_entity_type_check
  check (entity_type in ('healer', 'healie', 'appointment', 'payout', 'donation'));

alter table public.healie_profiles
  add column if not exists consent_version text,
  add column if not exists consent_accepted_at timestamptz;

update public.healie_profiles
set consent_version = 'legacy_unversioned'
where consent_version is null;

create table if not exists public.rate_limit_buckets (
  route_key text not null,
  identifier_hash text not null,
  bucket_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  expires_at timestamptz not null,
  primary key (route_key, identifier_hash, bucket_started_at)
);

create index if not exists rate_limit_buckets_expires_at_idx
  on public.rate_limit_buckets (expires_at);

revoke all on table public.rate_limit_buckets from public, anon, authenticated;
grant select, insert, update, delete on table public.rate_limit_buckets to service_role;
alter table public.rate_limit_buckets enable row level security;

create or replace function public.consume_rate_limit(
  p_route_key text,
  p_identifier_hash text,
  p_limit integer,
  p_window_seconds integer,
  p_now timestamptz default timezone('utc', now())
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_bucket_started_at timestamptz;
  v_expires_at timestamptz;
  v_count integer;
begin
  if p_limit <= 0 or p_window_seconds <= 0 then
    raise exception 'Rate limit and window must be positive.';
  end if;

  v_bucket_started_at :=
    to_timestamp(floor(extract(epoch from p_now) / p_window_seconds) * p_window_seconds);
  v_expires_at := v_bucket_started_at + make_interval(secs => p_window_seconds);

  insert into public.rate_limit_buckets (
    route_key,
    identifier_hash,
    bucket_started_at,
    request_count,
    expires_at
  )
  values (
    p_route_key,
    p_identifier_hash,
    v_bucket_started_at,
    1,
    v_expires_at
  )
  on conflict (route_key, identifier_hash, bucket_started_at)
  do update set
    request_count = public.rate_limit_buckets.request_count + 1,
    expires_at = excluded.expires_at
  returning request_count into v_count;

  return query
  select
    v_count <= p_limit,
    greatest(p_limit - v_count, 0),
    case
      when v_count <= p_limit then 0
      else greatest(ceil(extract(epoch from (v_expires_at - p_now)))::integer, 1)
    end;
end;
$$;

revoke execute on function public.consume_rate_limit(
  text,
  text,
  integer,
  integer,
  timestamptz
) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(
  text,
  text,
  integer,
  integer,
  timestamptz
) to service_role;

create table if not exists public.operational_alerts (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  severity text not null check (severity in ('warning', 'critical')),
  fingerprint text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  occurrence_count integer not null default 1,
  first_seen_at timestamptz not null default timezone('utc', now()),
  last_seen_at timestamptz not null default timezone('utc', now()),
  resolved_at timestamptz
);

revoke all on table public.operational_alerts from public, anon, authenticated;
grant select, insert, update, delete on table public.operational_alerts to service_role;
alter table public.operational_alerts enable row level security;

create index if not exists operational_alerts_open_idx
  on public.operational_alerts (severity, last_seen_at desc)
  where resolved_at is null;

create unique index if not exists operational_alerts_open_fingerprint_unique
  on public.operational_alerts (category, fingerprint)
  where resolved_at is null;
