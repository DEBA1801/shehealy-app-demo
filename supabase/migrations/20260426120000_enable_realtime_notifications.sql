do $$
declare
  realtime_table text;
  realtime_tables text[] := array[
    'user_notifications',
    'appointments',
    'doctor_consultation_notes',
    'doctor_follow_up_tasks',
    'doctor_patient_care_statuses'
  ];
begin
  if to_regclass('public.appointments') is not null then
    grant select on table public.appointments to authenticated;
    alter table public.appointments enable row level security;

    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = 'appointments'
        and policyname = 'Patients can view their own realtime appointment updates'
    ) then
      create policy "Patients can view their own realtime appointment updates"
        on public.appointments
        for select
        to authenticated
        using (auth.uid() = patient_user_id);
    end if;

    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = 'appointments'
        and policyname = 'Doctors can view their own realtime appointment updates'
    ) then
      create policy "Doctors can view their own realtime appointment updates"
        on public.appointments
        for select
        to authenticated
        using (auth.uid() = doctor_user_id);
    end if;
  end if;

  if not exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) then
    return;
  end if;

  foreach realtime_table in array realtime_tables loop
    if to_regclass(format('public.%I', realtime_table)) is not null
      and not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = realtime_table
      )
    then
      execute format(
        'alter publication supabase_realtime add table public.%I',
        realtime_table
      );
    end if;
  end loop;
end $$;
