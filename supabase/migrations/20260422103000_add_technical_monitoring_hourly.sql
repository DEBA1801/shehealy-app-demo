create table if not exists public.technical_monitoring_hourly (
  route_key text not null,
  bucket_start timestamptz not null,
  request_count integer not null default 0,
  success_count integer not null default 0,
  client_error_count integer not null default 0,
  server_error_count integer not null default 0,
  timeout_count integer not null default 0,
  slow_count integer not null default 0,
  total_duration_ms bigint not null default 0,
  max_duration_ms integer not null default 0,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (route_key, bucket_start)
);

create index if not exists technical_monitoring_hourly_bucket_start_idx
  on public.technical_monitoring_hourly (bucket_start desc);

create index if not exists technical_monitoring_hourly_route_key_idx
  on public.technical_monitoring_hourly (route_key, bucket_start desc);

grant select, insert, update, delete on table public.technical_monitoring_hourly to service_role;

alter table public.technical_monitoring_hourly enable row level security;

create or replace function public.record_route_monitoring_event(
  p_route_key text,
  p_bucket_start timestamptz,
  p_request_count integer,
  p_success_count integer,
  p_client_error_count integer,
  p_server_error_count integer,
  p_timeout_count integer,
  p_slow_count integer,
  p_total_duration_ms bigint,
  p_max_duration_ms integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.technical_monitoring_hourly (
    route_key,
    bucket_start,
    request_count,
    success_count,
    client_error_count,
    server_error_count,
    timeout_count,
    slow_count,
    total_duration_ms,
    max_duration_ms,
    updated_at
  )
  values (
    p_route_key,
    date_trunc('hour', p_bucket_start),
    greatest(p_request_count, 0),
    greatest(p_success_count, 0),
    greatest(p_client_error_count, 0),
    greatest(p_server_error_count, 0),
    greatest(p_timeout_count, 0),
    greatest(p_slow_count, 0),
    greatest(p_total_duration_ms, 0),
    greatest(p_max_duration_ms, 0),
    timezone('utc', now())
  )
  on conflict (route_key, bucket_start) do update
  set request_count = public.technical_monitoring_hourly.request_count + greatest(p_request_count, 0),
      success_count = public.technical_monitoring_hourly.success_count + greatest(p_success_count, 0),
      client_error_count =
        public.technical_monitoring_hourly.client_error_count + greatest(p_client_error_count, 0),
      server_error_count =
        public.technical_monitoring_hourly.server_error_count + greatest(p_server_error_count, 0),
      timeout_count = public.technical_monitoring_hourly.timeout_count + greatest(p_timeout_count, 0),
      slow_count = public.technical_monitoring_hourly.slow_count + greatest(p_slow_count, 0),
      total_duration_ms =
        public.technical_monitoring_hourly.total_duration_ms + greatest(p_total_duration_ms, 0),
      max_duration_ms =
        greatest(public.technical_monitoring_hourly.max_duration_ms, greatest(p_max_duration_ms, 0)),
      updated_at = timezone('utc', now());
end;
$$;

grant execute on function public.record_route_monitoring_event(
  text,
  timestamptz,
  integer,
  integer,
  integer,
  integer,
  integer,
  integer,
  bigint,
  integer
) to service_role;
