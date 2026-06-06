alter table if exists public.patient_profiles rename to healie_profiles;
alter table if exists public.patient_admin_controls rename to healie_admin_controls;
alter table if exists public.doctor_patient_care_statuses rename to doctor_healie_care_statuses;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healie_admin_controls'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.healie_admin_controls rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointments'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.appointments rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointments'
      and column_name = 'patient_cancellation_requested_at'
  ) then
    execute 'alter table public.appointments rename column patient_cancellation_requested_at to healie_cancellation_requested_at';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointment_video_rooms'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.appointment_video_rooms rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointment_payments'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.appointment_payments rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointment_cancellation_requests'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.appointment_cancellation_requests rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'doctor_consultation_notes'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.doctor_consultation_notes rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'doctor_follow_up_tasks'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.doctor_follow_up_tasks rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'doctor_healie_care_statuses'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.doctor_healie_care_statuses rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'discount_coupon_redemptions'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.discount_coupon_redemptions rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'assessment_sessions'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.assessment_sessions rename column patient_user_id to healie_user_id';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'ai_chat_sessions'
      and column_name = 'patient_user_id'
  ) then
    execute 'alter table public.ai_chat_sessions rename column patient_user_id to healie_user_id';
  end if;
end $$;

alter table if exists public.appointments
  alter column cancelled_by_role set default 'healie';

do $$
begin
  alter table public.appointments
    drop constraint if exists appointments_cancelled_by_role_check;

  update public.appointments
  set cancelled_by_role = 'healie'
  where cancelled_by_role = 'patient';

  alter table public.appointments
    add constraint appointments_cancelled_by_role_check
    check (cancelled_by_role in ('healie', 'doctor', 'admin'));
end $$;

do $$
begin
  alter table public.appointment_cancellation_requests
    drop constraint if exists appointment_cancellation_requests_requested_by_role_check;

  update public.appointment_cancellation_requests
  set requested_by_role = 'healie'
  where requested_by_role = 'patient';

  alter table public.appointment_cancellation_requests
    alter column requested_by_role set default 'healie';

  alter table public.appointment_cancellation_requests
    add constraint appointment_cancellation_requests_requested_by_role_check
    check (requested_by_role in ('healie', 'doctor', 'admin'));
end $$;

do $$
begin
  alter table public.appointment_cancellation_request_events
    drop constraint if exists appointment_cancellation_request_events_actor_role_check;

  if exists (
    select 1
    from pg_trigger
    where tgname = 'appointment_cancellation_request_events_no_update'
      and tgrelid = 'public.appointment_cancellation_request_events'::regclass
  ) then
    alter table public.appointment_cancellation_request_events
      disable trigger appointment_cancellation_request_events_no_update;
  end if;

  update public.appointment_cancellation_request_events
  set actor_role = 'healie'
  where actor_role = 'patient';

  if exists (
    select 1
    from pg_trigger
    where tgname = 'appointment_cancellation_request_events_no_update'
      and tgrelid = 'public.appointment_cancellation_request_events'::regclass
  ) then
    alter table public.appointment_cancellation_request_events
      enable trigger appointment_cancellation_request_events_no_update;
  end if;

  alter table public.appointment_cancellation_request_events
    add constraint appointment_cancellation_request_events_actor_role_check
    check (actor_role in ('healie', 'doctor', 'admin', 'system'));
end $$;

do $$
begin
  if exists (
    select 1
    from pg_trigger
    where tgname = 'patient_admin_controls_set_updated_at'
      and tgrelid = 'public.healie_admin_controls'::regclass
  ) then
    execute 'alter trigger patient_admin_controls_set_updated_at on public.healie_admin_controls rename to healie_admin_controls_set_updated_at';
  end if;

  if exists (
    select 1
    from pg_trigger
    where tgname = 'doctor_patient_care_statuses_set_updated_at'
      and tgrelid = 'public.doctor_healie_care_statuses'::regclass
  ) then
    execute 'alter trigger doctor_patient_care_statuses_set_updated_at on public.doctor_healie_care_statuses rename to doctor_healie_care_statuses_set_updated_at';
  end if;

  if exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'doctor_healie_care_statuses'
      and policyname = 'Doctors can manage their own patient care statuses'
  ) then
    execute 'alter policy "Doctors can manage their own patient care statuses" on public.doctor_healie_care_statuses rename to "Doctors can manage their own healie care statuses"';
  end if;
end $$;

do $$
begin
  if to_regclass('public.healie_admin_controls') is not null then
    if exists (
      select 1
      from pg_constraint
      where conrelid = to_regclass('public.healie_admin_controls')
        and conname = 'patient_admin_controls_pkey'
    ) then
      execute 'alter table public.healie_admin_controls rename constraint patient_admin_controls_pkey to healie_admin_controls_pkey';
    end if;
  end if;
end $$;

alter index if exists patient_profiles_admin_created_idx rename to healie_profiles_admin_created_idx;
alter index if exists patient_admin_controls_pkey rename to healie_admin_controls_pkey;
alter index if exists patient_admin_controls_access_status_idx rename to healie_admin_controls_access_status_idx;
alter index if exists patient_admin_controls_manual_review_idx rename to healie_admin_controls_manual_review_idx;
alter index if exists patient_admin_controls_risk_status_idx rename to healie_admin_controls_risk_status_idx;

alter index if exists doctor_consultation_notes_patient_user_id_idx rename to doctor_consultation_notes_healie_user_id_idx;
alter index if exists doctor_follow_up_tasks_patient_user_id_idx rename to doctor_follow_up_tasks_healie_user_id_idx;
alter index if exists doctor_patient_care_statuses_patient_user_id_idx rename to doctor_healie_care_statuses_healie_user_id_idx;
alter index if exists doctor_patient_care_statuses_doctor_patient_unique rename to doctor_healie_care_statuses_doctor_healie_unique;
alter index if exists doctor_patient_care_statuses_doctor_user_id_idx rename to doctor_healie_care_statuses_doctor_user_id_idx;
alter index if exists doctor_patient_care_statuses_care_status_idx rename to doctor_healie_care_statuses_care_status_idx;
alter index if exists doctor_patient_care_statuses_next_review_due_at_idx rename to doctor_healie_care_statuses_next_review_due_at_idx;

alter index if exists appointments_patient_updated_cover_idx rename to appointments_healie_updated_cover_idx;
alter index if exists appointments_patient_starts_idx rename to appointments_healie_starts_idx;
alter index if exists appointments_patient_status_starts_idx rename to appointments_healie_status_starts_idx;
alter index if exists appointments_doctor_patient_starts_idx rename to appointments_doctor_healie_starts_idx;
alter index if exists assessment_sessions_patient_last_activity_idx rename to assessment_sessions_healie_last_activity_idx;
alter index if exists assessment_sessions_patient_completed_idx rename to assessment_sessions_healie_completed_idx;
alter index if exists ai_chat_sessions_patient_last_message_idx rename to ai_chat_sessions_healie_last_message_idx;
alter index if exists ai_chat_sessions_patient_journey_created_idx rename to ai_chat_sessions_healie_journey_created_idx;
alter index if exists appointment_video_rooms_patient_created_idx rename to appointment_video_rooms_healie_created_idx;
alter index if exists appointment_payments_patient_status_idx rename to appointment_payments_healie_status_idx;
alter index if exists appointment_cancellation_requests_patient_idx rename to appointment_cancellation_requests_healie_idx;
alter index if exists discount_coupon_redemptions_coupon_patient_unique rename to discount_coupon_redemptions_coupon_healie_unique;
alter index if exists appointments_patient_cancellation_requested_at_idx rename to appointments_healie_cancellation_requested_at_idx;
