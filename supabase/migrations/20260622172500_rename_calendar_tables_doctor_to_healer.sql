do $$
begin
  -- 1. Rename table doctor_google_calendar_connections to healer_google_calendar_connections
  if exists (
    select 1 from information_schema.tables 
    where table_schema = 'public' and table_name = 'doctor_google_calendar_connections'
  ) then
    alter table public.doctor_google_calendar_connections rename to healer_google_calendar_connections;
  end if;

  -- 2. Rename column doctor_user_id to healer_user_id in healer_google_calendar_connections
  if exists (
    select 1 from information_schema.columns 
    where table_schema = 'public' and table_name = 'healer_google_calendar_connections' and column_name = 'doctor_user_id'
  ) then
    alter table public.healer_google_calendar_connections rename column doctor_user_id to healer_user_id;
  end if;

  -- 3. Rename column doctor_user_id to healer_user_id in appointment_google_calendar_events
  if exists (
    select 1 from information_schema.columns 
    where table_schema = 'public' and table_name = 'appointment_google_calendar_events' and column_name = 'doctor_user_id'
  ) then
    alter table public.appointment_google_calendar_events rename column doctor_user_id to healer_user_id;
  end if;

  -- 4. Rename column doctor_user_id to healer_user_id in google_calendar_sync_jobs
  if exists (
    select 1 from information_schema.columns 
    where table_schema = 'public' and table_name = 'google_calendar_sync_jobs' and column_name = 'doctor_user_id'
  ) then
    alter table public.google_calendar_sync_jobs rename column doctor_user_id to healer_user_id;
  end if;
end $$;

-- 5. Rename indexes on healer_google_calendar_connections
alter index if exists public.doctor_google_calendar_connections_doctor_idx 
  rename to healer_google_calendar_connections_healer_idx;

alter index if exists public.doctor_google_calendar_connections_enabled_idx 
  rename to healer_google_calendar_connections_enabled_idx;

-- 6. Rename trigger on healer_google_calendar_connections
drop trigger if exists doctor_google_calendar_connections_set_updated_at 
  on public.healer_google_calendar_connections;

drop trigger if exists healer_google_calendar_connections_set_updated_at 
  on public.healer_google_calendar_connections;

create trigger healer_google_calendar_connections_set_updated_at
before update on public.healer_google_calendar_connections
for each row
execute function public.set_updated_at();

-- 7. Rename index on appointment_google_calendar_events
alter index if exists public.appointment_google_calendar_events_doctor_status_idx 
  rename to appointment_google_calendar_events_healer_status_idx;

-- 8. Rename index on google_calendar_sync_jobs
alter index if exists public.google_calendar_sync_jobs_doctor_appointment_idx 
  rename to google_calendar_sync_jobs_healer_appointment_idx;
