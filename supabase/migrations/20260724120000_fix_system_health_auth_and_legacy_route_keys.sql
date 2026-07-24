create or replace function public.list_system_health_issue_aggregates(
  p_page integer default 1,
  p_limit integer default 20
)
returns table (
  area text,
  bucket_start timestamptz,
  request_count bigint,
  success_count bigint,
  client_error_count bigint,
  server_error_count bigint,
  timeout_count bigint,
  slow_count bigint,
  total_duration_ms bigint,
  max_duration_ms integer,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  with params as (
    select
      greatest(coalesce(p_page, 1), 1) as page_value,
      least(greatest(coalesce(p_limit, 20), 1), 100) as limit_value
  ),
  mapped as (
    select
      mapped_area.area,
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
    from public.technical_monitoring_hourly
    cross join lateral unnest(
      case
        when route_key in ('auth_signin', 'auth_signup', 'auth_session_start')
          then array['auth']
        when route_key = 'healie_signin'
          then array['auth', 'healie_portal']
        when route_key = 'healer_signin'
          then array['auth', 'healer_portal']
        when route_key = 'admin_signin'
          then array['auth', 'admin_portal']
        when route_key in ('healie_dashboard', 'patient_dashboard')
          then array['healie_portal']
        when route_key in ('healer_dashboard', 'doctor_dashboard')
          then array['healer_portal']
        when route_key = 'admin_dashboard'
          then array['admin_portal']
        when route_key in ('payment_verify', 'payment_webhook')
          then array['payments']
        when route_key in ('email_dispatch', 'email_webhook')
          then array['email']
        else array[]::text[]
      end
    ) as mapped_area(area)
    where route_key in (
      'auth_signin',
      'auth_signup',
      'auth_session_start',
      'healie_signin',
      'healer_signin',
      'admin_signin',
      'healie_dashboard',
      'patient_dashboard',
      'healer_dashboard',
      'doctor_dashboard',
      'admin_dashboard',
      'payment_verify',
      'payment_webhook',
      'email_dispatch',
      'email_webhook'
    )
  ),
  grouped as (
    select
      area,
      bucket_start,
      sum(request_count)::bigint as request_count,
      sum(success_count)::bigint as success_count,
      sum(client_error_count)::bigint as client_error_count,
      sum(server_error_count)::bigint as server_error_count,
      sum(timeout_count)::bigint as timeout_count,
      sum(slow_count)::bigint as slow_count,
      sum(total_duration_ms)::bigint as total_duration_ms,
      max(max_duration_ms)::integer as max_duration_ms,
      max(updated_at) as updated_at
    from mapped
    group by area, bucket_start
  ),
  classified as (
    select
      grouped.*,
      case
        when request_count <= 0 then 'healthy'
        when
          timeout_count >= 2 or
          server_error_count >= 3 or
          ((server_error_count + timeout_count)::numeric / nullif(request_count, 0)) >= 0.2 or
          ((server_error_count + timeout_count) > 0 and success_count <= 0)
        then 'degraded'
        when
          (server_error_count + timeout_count) >= 2 or
          (slow_count::numeric / nullif(request_count, 0)) >= 0.3 or
          (client_error_count::numeric / nullif(request_count, 0)) >= 0.5 or
          ((total_duration_ms::numeric / nullif(request_count, 0))) >= 4000
        then 'watch'
        else 'healthy'
      end as status
    from grouped
  )
  select
    area,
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
  from classified
  where status <> 'healthy'
  order by bucket_start desc, updated_at desc, area asc
  offset (
    ((select page_value from params) - 1) *
    (select limit_value from params)
  )
  limit ((select limit_value from params) + 1);
$$;

grant execute on function public.list_system_health_issue_aggregates(integer, integer)
  to service_role;
