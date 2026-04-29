-- Remediate Supabase security advisor warnings exported on 2026-04-29.
-- Some warned functions exist in the live database but are not defined in this
-- repository, so function grant changes are guarded by catalog lookups.

create schema if not exists extensions;

grant usage on schema extensions to anon, authenticated, service_role;

do $$
begin
  if exists (
    select 1
    from pg_extension
    join pg_namespace
      on pg_namespace.oid = pg_extension.extnamespace
    where pg_extension.extname = 'citext'
      and pg_namespace.nspname = 'public'
  ) then
    alter extension citext set schema extensions;
  end if;

  if exists (
    select 1
    from pg_extension
    join pg_namespace
      on pg_namespace.oid = pg_extension.extnamespace
    where pg_extension.extname = 'btree_gist'
      and pg_namespace.nspname = 'public'
  ) then
    alter extension btree_gist set schema extensions;
  end if;
end;
$$;

alter function public.set_updated_at() set search_path = public;
alter function public.prevent_appointment_cancellation_request_event_mutation() set search_path = public;

do $$
declare
  service_function_name text;
  service_function_names text[] := array[
    'record_route_monitoring_event',
    'sync_auth_user_profile',
    'sync_doctor_patient_assignment_from_appointment',
    'sync_slot_status_from_appointment',
    'sync_user_directory_from_auth_user',
    'validate_appointment_slot'
  ];
  function_signature text;
begin
  perform set_config('search_path', 'public, extensions', true);

  foreach service_function_name in array service_function_names loop
    for function_signature in
      select format(
        '%I.%I(%s)',
        pg_namespace.nspname,
        pg_proc.proname,
        pg_get_function_identity_arguments(pg_proc.oid)
      )
      from pg_proc
      join pg_namespace
        on pg_namespace.oid = pg_proc.pronamespace
      where pg_namespace.nspname = 'public'
        and pg_proc.proname = service_function_name
    loop
      execute format('revoke execute on function %s from public', function_signature);
      execute format('revoke execute on function %s from anon', function_signature);
      execute format('revoke execute on function %s from authenticated', function_signature);
      execute format('grant execute on function %s to service_role', function_signature);
    end loop;
  end loop;
end;
$$;

do $$
declare
  rls_helper_function_name text;
  rls_helper_function_names text[] := array[
    'can_access_patient',
    'current_user_has_role',
    'current_user_is_admin'
  ];
  function_signature text;
begin
  perform set_config('search_path', 'public, extensions', true);

  foreach rls_helper_function_name in array rls_helper_function_names loop
    for function_signature in
      select format(
        '%I.%I(%s)',
        pg_namespace.nspname,
        pg_proc.proname,
        pg_get_function_identity_arguments(pg_proc.oid)
      )
      from pg_proc
      join pg_namespace
        on pg_namespace.oid = pg_proc.pronamespace
      where pg_namespace.nspname = 'public'
        and pg_proc.proname = rls_helper_function_name
    loop
      execute format('revoke execute on function %s from public', function_signature);
      execute format('revoke execute on function %s from anon', function_signature);
      execute format('grant execute on function %s to authenticated', function_signature);
      execute format('grant execute on function %s to service_role', function_signature);
    end loop;
  end loop;
end;
$$;
