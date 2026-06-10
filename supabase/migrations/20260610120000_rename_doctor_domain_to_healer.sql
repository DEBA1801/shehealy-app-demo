do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_profiles'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_profiles'
  ) then
    execute 'alter table public.doctor_profiles rename to healer_profiles';
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_availability_slots'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_availability_slots'
  ) then
    execute 'alter table public.doctor_availability_slots rename to healer_availability_slots';
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_recurring_availability_rules'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_recurring_availability_rules'
  ) then
    execute 'alter table public.doctor_recurring_availability_rules rename to healer_recurring_availability_rules';
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_specialization_assignments'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_specialization_assignments'
  ) then
    execute 'alter table public.doctor_specialization_assignments rename to healer_specialization_assignments';
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_consultation_notes'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_consultation_notes'
  ) then
    execute 'alter table public.doctor_consultation_notes rename to healer_consultation_notes';
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_follow_up_tasks'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_follow_up_tasks'
  ) then
    execute 'alter table public.doctor_follow_up_tasks rename to healer_follow_up_tasks';
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_healie_care_statuses'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_healie_care_statuses'
  ) then
    execute 'alter table public.doctor_healie_care_statuses rename to healer_healie_care_statuses';
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_bank_accounts'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_bank_accounts'
  ) then
    execute 'alter table public.doctor_bank_accounts rename to healer_bank_accounts';
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_payout_batches'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_payout_batches'
  ) then
    execute 'alter table public.doctor_payout_batches rename to healer_payout_batches';
  end if;

  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'doctor_payout_batch_items'
  ) and not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'healer_payout_batch_items'
  ) then
    execute 'alter table public.doctor_payout_batch_items rename to healer_payout_batch_items';
  end if;
end $$;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointments'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.appointments rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointment_video_rooms'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.appointment_video_rooms rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointment_payments'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.appointment_payments rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointment_cancellation_requests'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.appointment_cancellation_requests rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_availability_slots'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.healer_availability_slots rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_recurring_availability_rules'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.healer_recurring_availability_rules rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_specialization_assignments'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.healer_specialization_assignments rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_consultation_notes'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.healer_consultation_notes rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_follow_up_tasks'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.healer_follow_up_tasks rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_healie_care_statuses'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.healer_healie_care_statuses rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_bank_accounts'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.healer_bank_accounts rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_payout_batches'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.healer_payout_batches rename column doctor_user_id to healer_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_payout_batch_items'
      and column_name = 'doctor_user_id'
  ) then
    execute 'alter table public.healer_payout_batch_items rename column doctor_user_id to healer_user_id';
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'appointments_doctor_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'appointments_healer_user_id_idx') then
    execute 'alter index public.appointments_doctor_user_id_idx rename to appointments_healer_user_id_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'appointments_doctor_patient_starts_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'appointments_healer_healie_starts_idx') then
    execute 'alter index public.appointments_doctor_patient_starts_idx rename to appointments_healer_healie_starts_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_profiles_admin_created_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_profiles_admin_created_idx') then
    execute 'alter index public.doctor_profiles_admin_created_idx rename to healer_profiles_admin_created_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_consultation_notes_doctor_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_consultation_notes_healer_user_id_idx') then
    execute 'alter index public.doctor_consultation_notes_doctor_user_id_idx rename to healer_consultation_notes_healer_user_id_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_consultation_notes_healie_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_consultation_notes_healie_user_id_idx') then
    execute 'alter index public.doctor_consultation_notes_healie_user_id_idx rename to healer_consultation_notes_healie_user_id_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_follow_up_tasks_doctor_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_follow_up_tasks_healer_user_id_idx') then
    execute 'alter index public.doctor_follow_up_tasks_doctor_user_id_idx rename to healer_follow_up_tasks_healer_user_id_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_follow_up_tasks_healie_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_follow_up_tasks_healie_user_id_idx') then
    execute 'alter index public.doctor_follow_up_tasks_healie_user_id_idx rename to healer_follow_up_tasks_healie_user_id_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_follow_up_tasks_due_at_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_follow_up_tasks_due_at_idx') then
    execute 'alter index public.doctor_follow_up_tasks_due_at_idx rename to healer_follow_up_tasks_due_at_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_follow_up_tasks_status_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_follow_up_tasks_status_idx') then
    execute 'alter index public.doctor_follow_up_tasks_status_idx rename to healer_follow_up_tasks_status_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_healie_care_statuses_doctor_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_healie_care_statuses_healer_user_id_idx') then
    execute 'alter index public.doctor_healie_care_statuses_doctor_user_id_idx rename to healer_healie_care_statuses_healer_user_id_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_healie_care_statuses_healie_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_healie_care_statuses_healie_user_id_idx') then
    execute 'alter index public.doctor_healie_care_statuses_healie_user_id_idx rename to healer_healie_care_statuses_healie_user_id_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_healie_care_statuses_care_status_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_healie_care_statuses_care_status_idx') then
    execute 'alter index public.doctor_healie_care_statuses_care_status_idx rename to healer_healie_care_statuses_care_status_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_healie_care_statuses_next_review_due_at_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_healie_care_statuses_next_review_due_at_idx') then
    execute 'alter index public.doctor_healie_care_statuses_next_review_due_at_idx rename to healer_healie_care_statuses_next_review_due_at_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_availability_slots_doctor_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_availability_slots_healer_user_id_idx') then
    execute 'alter index public.doctor_availability_slots_doctor_user_id_idx rename to healer_availability_slots_healer_user_id_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_recurring_availability_rules_doctor_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_recurring_availability_rules_healer_user_id_idx') then
    execute 'alter index public.doctor_recurring_availability_rules_doctor_user_id_idx rename to healer_recurring_availability_rules_healer_user_id_idx';
  end if;

  if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'doctor_specialization_assignments_doctor_user_id_idx')
    and not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'healer_specialization_assignments_healer_user_id_idx') then
    execute 'alter index public.doctor_specialization_assignments_doctor_user_id_idx rename to healer_specialization_assignments_healer_user_id_idx';
  end if;
end $$;

do $$
begin
  alter table public.user_notifications
    drop constraint if exists user_notifications_recipient_role_check;

  update public.user_notifications
  set recipient_role = 'healie'
  where recipient_role = 'patient';

  alter table public.user_notifications
    add constraint user_notifications_recipient_role_check
    check (recipient_role in ('healie', 'doctor', 'admin'));
end $$;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'healer-profile-photos',
  'healer-profile-photos',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Healers can upload their own profile photos'
  ) then
    create policy "Healers can upload their own profile photos"
      on storage.objects
      for insert
      to authenticated
      with check (
        bucket_id = 'healer-profile-photos'
        and (storage.foldername(name))[1] = 'healer'
        and (storage.foldername(name))[2] = auth.uid()::text
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Healers can update their own profile photos'
  ) then
    create policy "Healers can update their own profile photos"
      on storage.objects
      for update
      to authenticated
      using (
        bucket_id = 'healer-profile-photos'
        and (storage.foldername(name))[1] = 'healer'
        and (storage.foldername(name))[2] = auth.uid()::text
      )
      with check (
        bucket_id = 'healer-profile-photos'
        and (storage.foldername(name))[1] = 'healer'
        and (storage.foldername(name))[2] = auth.uid()::text
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Healers can delete their own profile photos'
  ) then
    create policy "Healers can delete their own profile photos"
      on storage.objects
      for delete
      to authenticated
      using (
        bucket_id = 'healer-profile-photos'
        and (storage.foldername(name))[1] = 'healer'
        and (storage.foldername(name))[2] = auth.uid()::text
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Healers can view their own profile photos'
  ) then
    create policy "Healers can view their own profile photos"
      on storage.objects
      for select
      to authenticated
      using (
        bucket_id = 'healer-profile-photos'
        and (storage.foldername(name))[1] = 'healer'
        and (storage.foldername(name))[2] = auth.uid()::text
      );
  end if;
end $$;

create or replace view public.doctor_profiles as
select * from public.healer_profiles;

create or replace view public.doctor_availability_slots as
select
  id,
  healer_user_id as doctor_user_id,
  starts_at,
  ends_at,
  mode,
  status,
  location_label,
  meeting_provider,
  recurring_rule_id,
  metadata,
  created_at,
  updated_at
from public.healer_availability_slots;

create or replace view public.doctor_recurring_availability_rules as
select
  id,
  healer_user_id as doctor_user_id,
  weekdays,
  start_time,
  end_time,
  slot_duration_minutes,
  mode,
  location_label,
  meeting_provider,
  timezone,
  is_active,
  generated_until,
  created_at,
  updated_at
from public.healer_recurring_availability_rules;

create or replace view public.doctor_specialization_assignments as
select
  healer_user_id as doctor_user_id,
  specialization_id,
  is_primary
from public.healer_specialization_assignments;

create or replace view public.doctor_consultation_notes as
select
  id,
  appointment_id,
  healer_user_id as doctor_user_id,
  healie_user_id,
  note_text,
  prescription_text,
  follow_up_plan,
  presenting_concern,
  clinical_observations,
  care_plan,
  follow_up_at,
  appointment_outcome,
  created_at,
  updated_at
from public.healer_consultation_notes;

create or replace view public.doctor_follow_up_tasks as
select
  id,
  healer_user_id as doctor_user_id,
  healie_user_id,
  appointment_id,
  task_type,
  title,
  notes,
  due_at,
  status,
  completed_at,
  created_at,
  updated_at
from public.healer_follow_up_tasks;

create or replace view public.doctor_healie_care_statuses as
select
  id,
  healer_user_id as doctor_user_id,
  healie_user_id,
  latest_appointment_id,
  care_status,
  notes,
  last_reviewed_at,
  next_review_due_at,
  created_at,
  updated_at
from public.healer_healie_care_statuses;

create or replace view public.doctor_bank_accounts as
select * from public.healer_bank_accounts;

create or replace view public.doctor_payout_batches as
select * from public.healer_payout_batches;

create or replace view public.doctor_payout_batch_items as
select * from public.healer_payout_batch_items;

grant select on table public.doctor_profiles to authenticated, service_role;
grant select on table public.doctor_availability_slots to authenticated, service_role;
grant select on table public.doctor_recurring_availability_rules to authenticated, service_role;
grant select on table public.doctor_specialization_assignments to authenticated, service_role;
grant select on table public.doctor_consultation_notes to authenticated, service_role;
grant select on table public.doctor_follow_up_tasks to authenticated, service_role;
grant select on table public.doctor_healie_care_statuses to authenticated, service_role;
grant select on table public.doctor_bank_accounts to authenticated, service_role;
grant select on table public.doctor_payout_batches to authenticated, service_role;
grant select on table public.doctor_payout_batch_items to authenticated, service_role;
grant select, insert, update, delete on table public.healer_recurring_availability_rules to authenticated, service_role;
grant select, insert, update, delete on table public.healer_availability_slots to authenticated, service_role;
