-- Redefine consume_rate_limit to clean up expired rate limit buckets with a 1% probability on each check.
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

  -- Clean up expired buckets with 1% probability to prevent infinite table growth
  if random() < 0.01 then
    delete from public.rate_limit_buckets where expires_at < p_now;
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
