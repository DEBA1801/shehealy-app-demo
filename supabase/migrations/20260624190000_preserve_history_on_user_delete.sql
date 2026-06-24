create or replace function pg_temp.drop_fk_for_column(
  p_table regclass,
  p_column text
)
returns void
language plpgsql
as $$
declare
  constraint_record record;
begin
  if p_table is null then
    return;
  end if;

  if not exists (
    select 1
    from pg_attribute
    where attrelid = p_table
      and attname = p_column
      and not attisdropped
  ) then
    return;
  end if;

  for constraint_record in
    select distinct constraint_info.conname
    from pg_constraint as constraint_info
    join unnest(constraint_info.conkey) as constraint_key(attnum)
      on true
    join pg_attribute as attribute_info
      on attribute_info.attrelid = constraint_info.conrelid
      and attribute_info.attnum = constraint_key.attnum
    where constraint_info.conrelid = p_table
      and constraint_info.contype = 'f'
      and attribute_info.attname = p_column
  loop
    execute format(
      'alter table %s drop constraint if exists %I',
      p_table,
      constraint_record.conname
    );
  end loop;
end;
$$;

create or replace function pg_temp.replace_fk_for_column(
  p_table regclass,
  p_column text,
  p_constraint_name text,
  p_referenced_table regclass,
  p_referenced_column text,
  p_on_delete text
)
returns void
language plpgsql
as $$
begin
  if p_table is null or p_referenced_table is null then
    return;
  end if;

  perform pg_temp.drop_fk_for_column(p_table, p_column);

  execute format(
    'alter table %s add constraint %I foreign key (%I) references %s (%I) on delete %s not valid',
    p_table,
    p_constraint_name,
    p_column,
    p_referenced_table,
    p_referenced_column,
    p_on_delete
  );
end;
$$;

create or replace function pg_temp.drop_constraint_if_table_exists(
  p_table regclass,
  p_constraint_name text
)
returns void
language plpgsql
as $$
begin
  if p_table is null then
    return;
  end if;

  execute format(
    'alter table %s drop constraint if exists %I',
    p_table,
    p_constraint_name
  );
end;
$$;

-- Preserve historical UUIDs while allowing auth/profile identity rows to be removed.
-- These tables should not cascade-delete business history when an account is deleted.
select pg_temp.drop_fk_for_column(to_regclass('public.appointments'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.appointments'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.appointment_payments'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.appointment_payments'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.appointment_video_rooms'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.appointment_video_rooms'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.appointment_cancellation_requests'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.appointment_cancellation_requests'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.healer_consultation_notes'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.healer_consultation_notes'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.healer_follow_up_tasks'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.healer_follow_up_tasks'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.healer_healie_care_statuses'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.healer_healie_care_statuses'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.discount_coupon_redemptions'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.healer_payout_batches'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.healer_payout_batch_items'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.consultation_records'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.consultation_records'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.prescriptions'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.prescriptions'), 'healie_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.doctor_payout_adjustments'), 'healer_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.doctor_payout_adjustments'), 'created_by_admin_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.admin_action_logs'), 'admin_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.admin_notes'), 'admin_user_id');
select pg_temp.drop_fk_for_column(to_regclass('public.appointment_cancellation_request_events'), 'actor_user_id');

select pg_temp.drop_constraint_if_table_exists(
  to_regclass('public.consultation_records'),
  'consultation_records_healer_user_id_fkey'
);
select pg_temp.drop_constraint_if_table_exists(
  to_regclass('public.consultation_records'),
  'consultation_records_healie_user_id_fkey'
);
select pg_temp.drop_constraint_if_table_exists(
  to_regclass('public.prescriptions'),
  'prescriptions_healer_user_id_fkey'
);
select pg_temp.drop_constraint_if_table_exists(
  to_regclass('public.prescriptions'),
  'prescriptions_healie_user_id_fkey'
);
select pg_temp.drop_constraint_if_table_exists(
  to_regclass('public.doctor_payout_adjustments'),
  'healer_payout_adjustments_healer_user_id_fkey'
);
select pg_temp.drop_constraint_if_table_exists(
  to_regclass('public.appointment_cancellation_request_events'),
  'appointment_cancellation_request_events_actor_user_id_fkey'
);

-- Cancellation event rows are append-only, so parent deletes should be blocked
-- instead of cascading into the no-update/no-delete trigger.
select pg_temp.replace_fk_for_column(
  to_regclass('public.appointment_cancellation_request_events'),
  'request_id',
  'appointment_cancellation_request_events_request_id_fkey',
  to_regclass('public.appointment_cancellation_requests'),
  'id',
  'restrict'
);

select pg_temp.replace_fk_for_column(
  to_regclass('public.appointment_cancellation_request_events'),
  'appointment_id',
  'appointment_cancellation_request_events_appointment_id_fkey',
  to_regclass('public.appointments'),
  'id',
  'restrict'
);
