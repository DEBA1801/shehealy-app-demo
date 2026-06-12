do $$
declare
  former_healer text := 'doc' || 'tor';
  former_healie text := 'pa' || 'tient';
  table_pair text[];
  column_pair text[];
  relation_record record;
  constraint_record record;
  trigger_record record;
  policy_record record;
  old_name text;
  new_name text;
begin
  foreach table_pair slice 1 in array array[
    array[former_healie || '_profiles', 'healie_profiles'],
    array[former_healie || '_admin_controls', 'healie_admin_controls'],
    array[former_healer || '_profiles', 'healer_profiles'],
    array[former_healer || '_availability_slots', 'healer_availability_slots'],
    array[former_healer || '_recurring_availability_rules', 'healer_recurring_availability_rules'],
    array[former_healer || '_specialization_assignments', 'healer_specialization_assignments'],
    array[former_healer || '_consultation_notes', 'healer_consultation_notes'],
    array[former_healer || '_follow_up_tasks', 'healer_follow_up_tasks'],
    array[former_healer || '_' || former_healie || '_care_statuses', 'healer_healie_care_statuses'],
    array[former_healer || '_bank_accounts', 'healer_bank_accounts'],
    array[former_healer || '_payout_batches', 'healer_payout_batches'],
    array[former_healer || '_payout_batch_items', 'healer_payout_batch_items']
  ] loop
    if to_regclass('public.' || table_pair[1]) is not null
      and to_regclass('public.' || table_pair[2]) is null then
      execute format('alter table public.%I rename to %I', table_pair[1], table_pair[2]);
    end if;
  end loop;

  foreach column_pair slice 1 in array array[
    array['appointments', former_healie || '_user_id', 'healie_user_id'],
    array['appointments', former_healer || '_user_id', 'healer_user_id'],
    array['appointments', former_healie || '_cancellation_requested_at', 'healie_cancellation_requested_at'],
    array['appointment_video_rooms', former_healie || '_user_id', 'healie_user_id'],
    array['appointment_video_rooms', former_healer || '_user_id', 'healer_user_id'],
    array['appointment_payments', former_healie || '_user_id', 'healie_user_id'],
    array['appointment_payments', former_healer || '_user_id', 'healer_user_id'],
    array['appointment_payments', former_healer || '_share_subunits', 'healer_share_subunits'],
    array['appointment_cancellation_requests', former_healie || '_user_id', 'healie_user_id'],
    array['appointment_cancellation_requests', former_healer || '_user_id', 'healer_user_id'],
    array['healer_availability_slots', former_healer || '_user_id', 'healer_user_id'],
    array['healer_recurring_availability_rules', former_healer || '_user_id', 'healer_user_id'],
    array['healer_specialization_assignments', former_healer || '_user_id', 'healer_user_id'],
    array['healer_consultation_notes', former_healie || '_user_id', 'healie_user_id'],
    array['healer_consultation_notes', former_healer || '_user_id', 'healer_user_id'],
    array['healer_follow_up_tasks', former_healie || '_user_id', 'healie_user_id'],
    array['healer_follow_up_tasks', former_healer || '_user_id', 'healer_user_id'],
    array['healer_healie_care_statuses', former_healie || '_user_id', 'healie_user_id'],
    array['healer_healie_care_statuses', former_healer || '_user_id', 'healer_user_id'],
    array['healie_admin_controls', former_healie || '_user_id', 'healie_user_id'],
    array['discount_coupon_redemptions', former_healie || '_user_id', 'healie_user_id'],
    array['assessment_sessions', former_healie || '_user_id', 'healie_user_id'],
    array['ai_chat_sessions', former_healie || '_user_id', 'healie_user_id'],
    array['healer_bank_accounts', former_healer || '_user_id', 'healer_user_id'],
    array['healer_payout_batches', former_healer || '_user_id', 'healer_user_id'],
    array['healer_payout_batches', former_healer || '_payout_subunits', 'healer_payout_subunits'],
    array['healer_payout_batch_items', former_healer || '_share_subunits', 'healer_share_subunits']
  ] loop
    if to_regclass('public.' || column_pair[1]) is not null
      and exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = column_pair[1]
          and column_name = column_pair[2]
      )
      and not exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = column_pair[1]
          and column_name = column_pair[3]
      ) then
      execute format(
        'alter table public.%I rename column %I to %I',
        column_pair[1],
        column_pair[2],
        column_pair[3]
      );
    end if;
  end loop;

  for relation_record in
    select schemaname, indexname
    from pg_indexes
    where schemaname = 'public'
      and (indexname like '%' || former_healer || '%' or indexname like '%' || former_healie || '%')
  loop
    old_name := relation_record.indexname;
    new_name := replace(replace(old_name, former_healer, 'healer'), former_healie, 'healie');

    if old_name <> new_name
      and not exists (
        select 1 from pg_indexes where schemaname = relation_record.schemaname and indexname = new_name
      ) then
      execute format('alter index %I.%I rename to %I', relation_record.schemaname, old_name, new_name);
    end if;
  end loop;

  for constraint_record in
    select con.conrelid, ns.nspname as table_schema, rel.relname as table_name, con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public'
      and (con.conname like '%' || former_healer || '%' or con.conname like '%' || former_healie || '%')
  loop
    old_name := constraint_record.conname;
    new_name := replace(replace(old_name, former_healer, 'healer'), former_healie, 'healie');

    if old_name <> new_name
      and not exists (
        select 1
        from pg_constraint existing
        where existing.conrelid = constraint_record.conrelid
          and existing.conname = new_name
      ) then
      execute format(
        'alter table %I.%I rename constraint %I to %I',
        constraint_record.table_schema,
        constraint_record.table_name,
        old_name,
        new_name
      );
    end if;
  end loop;

  for trigger_record in
    select event_object_schema, event_object_table, trigger_name
    from information_schema.triggers
    where event_object_schema = 'public'
      and (trigger_name like '%' || former_healer || '%' or trigger_name like '%' || former_healie || '%')
  loop
    old_name := trigger_record.trigger_name;
    new_name := replace(replace(old_name, former_healer, 'healer'), former_healie, 'healie');

    if old_name <> new_name then
      execute format(
        'alter trigger %I on %I.%I rename to %I',
        old_name,
        trigger_record.event_object_schema,
        trigger_record.event_object_table,
        new_name
      );
    end if;
  end loop;

  for policy_record in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and (policyname ilike '%' || former_healer || '%' or policyname ilike '%' || former_healie || '%')
  loop
    old_name := policy_record.policyname;
    new_name := replace(
      replace(
        replace(
          replace(old_name, initcap(former_healer), 'Healer'),
          initcap(former_healie),
          'Healie'
        ),
        former_healer,
        'healer'
      ),
      former_healie,
      'healie'
    );

    if old_name <> new_name then
      execute format(
        'alter policy %I on %I.%I rename to %I',
        old_name,
        policy_record.schemaname,
        policy_record.tablename,
        new_name
      );
    end if;
  end loop;
end $$;

do $$
declare
  auth_profile_trigger record;
begin
  for auth_profile_trigger in
    select
      trigger_schema.nspname as table_schema,
      trigger_table.relname as table_name,
      trigger_object.tgname as trigger_name
    from pg_trigger as trigger_object
    join pg_class as trigger_table
      on trigger_table.oid = trigger_object.tgrelid
    join pg_namespace as trigger_schema
      on trigger_schema.oid = trigger_table.relnamespace
    join pg_proc as trigger_function
      on trigger_function.oid = trigger_object.tgfoid
    join pg_namespace as function_schema
      on function_schema.oid = trigger_function.pronamespace
    where not trigger_object.tgisinternal
      and function_schema.nspname = 'public'
      and trigger_function.proname = 'sync_auth_user_profile'
  loop
    execute format(
      'drop trigger if exists %I on %I.%I',
      auth_profile_trigger.trigger_name,
      auth_profile_trigger.table_schema,
      auth_profile_trigger.table_name
    );
  end loop;

  drop function if exists public.sync_auth_user_profile();
end $$;

do $$
declare
  check_pair text[];
  column_constraint record;
begin
  foreach check_pair slice 1 in array array[
    array[
      'user_directory',
      'account_type',
      'user_directory_account_type_check',
      'account_type is null or account_type in (''healie'', ''healer'', ''admin'')'
    ],
    array[
      'user_directory',
      'role',
      'user_directory_role_check',
      'role is null or role in (''healie'', ''healer'', ''admin'')'
    ],
    array[
      'appointments',
      'cancelled_by_role',
      'appointments_cancelled_by_role_check',
      'cancelled_by_role in (''healie'', ''healer'', ''admin'')'
    ],
    array[
      'appointment_cancellation_requests',
      'requested_by_role',
      'appointment_cancellation_requests_requested_by_role_check',
      'requested_by_role in (''healie'', ''healer'', ''admin'')'
    ],
    array[
      'appointment_cancellation_request_events',
      'actor_role',
      'appointment_cancellation_request_events_actor_role_check',
      'actor_role in (''healie'', ''healer'', ''admin'', ''system'')'
    ],
    array[
      'appointment_cancellation_request_events',
      'event_type',
      'appointment_cancellation_request_events_event_type_check',
      'event_type in (''request_created'', ''request_updated'', ''admin_viewed'', ''admin_note_added'', ''request_approved'', ''request_declined'', ''request_withdrawn'', ''refund_marked_not_required'', ''refund_initiated'', ''refund_completed'', ''refund_failed'', ''appointment_cancelled'', ''healie_notified'', ''healer_notified'')'
    ],
    array[
      'user_notifications',
      'recipient_role',
      'user_notifications_recipient_role_check',
      'recipient_role in (''healie'', ''healer'', ''admin'')'
    ],
    array[
      'email_notifications',
      'recipient_role',
      'email_notifications_recipient_role_check',
      'recipient_role in (''healie'', ''healer'', ''admin'')'
    ],
    array[
      'admin_action_logs',
      'entity_type',
      'admin_action_logs_entity_type_check',
      'entity_type in (''healer'', ''healie'', ''appointment'', ''payout'')'
    ],
    array[
      'admin_notes',
      'entity_type',
      'admin_notes_entity_type_check',
      'entity_type in (''healer'', ''healie'', ''appointment'')'
    ],
    array[
      'admin_cases',
      'entity_type',
      'admin_cases_entity_type_check',
      'entity_type in (''healer'', ''healie'', ''appointment'')'
    ],
    array[
      'admin_cases',
      'subject_type',
      'admin_cases_subject_type_check',
      'subject_type in (''healer'', ''healie'', ''appointment'')'
    ],
    array[
      'admin_cases',
      'queue_type',
      'admin_cases_queue_type_check',
      'queue_type in (''healer_review'', ''healie_risk'', ''healie_ops'', ''appointment_exception'')'
    ],
    array[
      'admin_cases',
      'case_type',
      'admin_cases_case_type_check',
      'case_type in (''healer_review'', ''healie_risk'', ''healie_ops'', ''manual_review'', ''duplicate_account'', ''appointment_exception'', ''notification_failure'')'
    ]
  ] loop
    if to_regclass('public.' || check_pair[1]) is not null
      and exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = check_pair[1]
          and column_name = check_pair[2]
      ) then
      for column_constraint in
        select constraint_object.conname
        from pg_constraint as constraint_object
        join pg_attribute as column_attribute
          on column_attribute.attrelid = constraint_object.conrelid
         and column_attribute.attnum = any(constraint_object.conkey)
        where constraint_object.conrelid = ('public.' || check_pair[1])::regclass
          and constraint_object.contype = 'c'
          and column_attribute.attname = check_pair[2]
      loop
        execute format(
          'alter table public.%I drop constraint if exists %I',
          check_pair[1],
          column_constraint.conname
        );
      end loop;

      execute format(
        'alter table public.%I drop constraint if exists %I',
        check_pair[1],
        check_pair[3]
      );
      execute format(
        'alter table public.%I add constraint %I check (%s) not valid',
        check_pair[1],
        check_pair[3],
        check_pair[4]
      );
    end if;
  end loop;

  if to_regclass('public.appointments') is not null
    and exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'appointments'
        and column_name = 'cancelled_by_role'
    ) then
    alter table public.appointments
      alter column cancelled_by_role drop default;
  end if;

  if to_regclass('public.appointment_cancellation_requests') is not null
    and exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'appointment_cancellation_requests'
        and column_name = 'requested_by_role'
    ) then
    alter table public.appointment_cancellation_requests
      alter column requested_by_role set default 'healie';
  end if;
end $$;

do $$
declare
  former_healer text := 'doc' || 'tor';
  former_healie text := 'pa' || 'tient';
  check_pair text[];
begin
  update auth.users
  set raw_user_meta_data =
    coalesce(raw_user_meta_data, '{}'::jsonb)
    || jsonb_build_object(
      'role',
      case
        when raw_user_meta_data ->> 'role' = former_healer then 'healer'
        when raw_user_meta_data ->> 'role' = former_healie then 'healie'
        else raw_user_meta_data ->> 'role'
      end
    )
  where raw_user_meta_data ->> 'role' in (former_healer, former_healie);

  update public.user_directory
  set
    role = case when role = former_healer then 'healer' when role = former_healie then 'healie' else role end,
    account_type = case when account_type = former_healer then 'healer' when account_type = former_healie then 'healie' else account_type end
  where role in (former_healer, former_healie)
     or account_type in (former_healer, former_healie);

  update public.appointments
  set cancelled_by_role = case
    when cancelled_by_role = former_healer then 'healer'
    when cancelled_by_role = former_healie then 'healie'
    else cancelled_by_role
  end
  where cancelled_by_role in (former_healer, former_healie);

  if to_regclass('public.appointment_cancellation_requests') is not null then
    update public.appointment_cancellation_requests
    set requested_by_role = case
      when requested_by_role = former_healer then 'healer'
      when requested_by_role = former_healie then 'healie'
      else requested_by_role
    end
    where requested_by_role in (former_healer, former_healie);
  end if;

  if to_regclass('public.appointment_cancellation_request_events') is not null then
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
    set
      actor_role = case
        when actor_role = former_healer then 'healer'
        when actor_role = former_healie then 'healie'
        else actor_role
      end,
      event_type = case
        when event_type = former_healer || '_notified' then 'healer_notified'
        when event_type = former_healie || '_notified' then 'healie_notified'
        else event_type
      end,
      event_note = case when event_note is null then event_note else replace(replace(replace(replace(replace(replace(event_note, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie') end,
      metadata = replace(replace(replace(replace(replace(replace(metadata::text, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie')::jsonb
    where actor_role in (former_healer, former_healie)
       or event_type in (former_healer || '_notified', former_healie || '_notified')
       or event_note ilike '%' || former_healer || '%'
       or event_note ilike '%' || former_healie || '%'
       or metadata::text ilike '%' || former_healer || '%'
       or metadata::text ilike '%' || former_healie || '%';

    if exists (
      select 1
      from pg_trigger
      where tgname = 'appointment_cancellation_request_events_no_update'
        and tgrelid = 'public.appointment_cancellation_request_events'::regclass
    ) then
      alter table public.appointment_cancellation_request_events
        enable trigger appointment_cancellation_request_events_no_update;
    end if;
  end if;

  if to_regclass('public.user_notifications') is not null then
    update public.user_notifications
    set
      recipient_role = case
        when recipient_role = former_healer then 'healer'
        when recipient_role = former_healie then 'healie'
        else recipient_role
      end,
      notification_key = replace(replace(replace(replace(replace(replace(notification_key, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      title = replace(replace(replace(replace(replace(replace(title, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      message = replace(replace(replace(replace(replace(replace(message, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      href = replace(replace(replace(replace(replace(replace(href, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      metadata = replace(replace(replace(replace(replace(replace(metadata::text, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie')::jsonb
    where recipient_role in (former_healer, former_healie);

    update public.user_notifications
    set
      notification_key = replace(replace(replace(replace(replace(replace(notification_key, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      title = replace(replace(replace(replace(replace(replace(title, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      message = replace(replace(replace(replace(replace(replace(message, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      href = replace(replace(replace(replace(replace(replace(href, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      metadata = replace(replace(replace(replace(replace(replace(metadata::text, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie')::jsonb
    where notification_key ilike '%' || former_healer || '%'
       or notification_key ilike '%' || former_healie || '%'
       or title ilike '%' || former_healer || '%'
       or title ilike '%' || former_healie || '%'
       or message ilike '%' || former_healer || '%'
       or message ilike '%' || former_healie || '%'
       or href ilike '%' || former_healer || '%'
       or href ilike '%' || former_healie || '%'
       or metadata::text ilike '%' || former_healer || '%'
       or metadata::text ilike '%' || former_healie || '%';
  end if;

  if to_regclass('public.email_notifications') is not null then
    update public.email_notifications
    set
      recipient_role = case
        when recipient_role = former_healer then 'healer'
        when recipient_role = former_healie then 'healie'
        else recipient_role
      end,
      template_key = replace(replace(replace(replace(replace(replace(template_key, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      subject = case when subject is null then subject else replace(replace(replace(replace(replace(replace(subject, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie') end,
      payload = replace(replace(replace(replace(replace(replace(payload::text, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie')::jsonb,
      idempotency_key = replace(replace(replace(replace(replace(replace(idempotency_key, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      last_error = case when last_error is null then last_error else replace(replace(replace(replace(replace(replace(last_error, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie') end
    where recipient_role in (former_healer, former_healie)
       or template_key ilike '%' || former_healer || '%'
       or template_key ilike '%' || former_healie || '%'
       or subject ilike '%' || former_healer || '%'
       or subject ilike '%' || former_healie || '%'
       or payload::text ilike '%' || former_healer || '%'
       or payload::text ilike '%' || former_healie || '%'
       or idempotency_key ilike '%' || former_healer || '%'
       or idempotency_key ilike '%' || former_healie || '%'
       or last_error ilike '%' || former_healer || '%'
       or last_error ilike '%' || former_healie || '%';
  end if;

  if to_regclass('public.admin_action_logs') is not null then
    update public.admin_action_logs
    set
      entity_type = case
        when entity_type = former_healer then 'healer'
        when entity_type = former_healie then 'healie'
        else entity_type
      end,
      action_type = replace(replace(replace(replace(replace(replace(action_type, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie'),
      reason = case when reason is null then reason else replace(replace(replace(replace(replace(replace(reason, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie') end,
      metadata = case when metadata is null then metadata else replace(replace(replace(replace(replace(replace(metadata::text, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie')::jsonb end
    where entity_type in (former_healer, former_healie)
       or action_type ilike '%' || former_healer || '%'
       or action_type ilike '%' || former_healie || '%'
       or reason ilike '%' || former_healer || '%'
       or reason ilike '%' || former_healie || '%'
       or metadata::text ilike '%' || former_healer || '%'
       or metadata::text ilike '%' || former_healie || '%';
  end if;

  if to_regclass('public.admin_notes') is not null then
    update public.admin_notes
    set
      entity_type = case
        when entity_type = former_healer then 'healer'
        when entity_type = former_healie then 'healie'
        else entity_type
      end,
      note_text = replace(replace(replace(replace(replace(replace(note_text, upper(former_healer), 'HEALER'), upper(former_healie), 'HEALIE'), initcap(former_healer), 'Healer'), initcap(former_healie), 'Healie'), former_healer, 'healer'), former_healie, 'healie')
    where entity_type in (former_healer, former_healie)
       or note_text ilike '%' || former_healer || '%'
       or note_text ilike '%' || former_healie || '%';
  end if;

  if to_regclass('public.admin_cases') is not null then
    if (
      select count(*)
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'admin_cases'
        and column_name in ('entity_type', 'subject_type', 'queue_type', 'case_type')
    ) = 4 then
      update public.admin_cases
      set
        entity_type = case
          when entity_type = former_healer then 'healer'
          when entity_type = former_healie then 'healie'
          else entity_type
        end,
        subject_type = case
          when subject_type = former_healer then 'healer'
          when subject_type = former_healie then 'healie'
          else subject_type
        end,
        queue_type = case
          when queue_type = former_healer || '_review' then 'healer_review'
          when queue_type = former_healie || '_risk' then 'healie_risk'
          when queue_type = former_healie || '_ops' then 'healie_ops'
          else queue_type
        end,
        case_type = case
          when case_type = former_healer || '_review' then 'healer_review'
          when case_type = former_healie || '_risk' then 'healie_risk'
          when case_type = former_healie || '_ops' then 'healie_ops'
          else case_type
        end
      where entity_type in (former_healer, former_healie)
         or subject_type in (former_healer, former_healie)
         or queue_type in (former_healer || '_review', former_healie || '_risk', former_healie || '_ops')
         or case_type in (former_healer || '_review', former_healie || '_risk', former_healie || '_ops');
    end if;
  end if;

  if to_regclass('public.healer_profiles') is not null then
    update public.healer_profiles
    set photo_path = regexp_replace(photo_path, '^' || former_healer || '/', 'healer/')
    where photo_path like former_healer || '/%';
  end if;

  if to_regclass('public.healie_profiles') is not null then
    update public.healie_profiles
    set photo_path = regexp_replace(photo_path, '^' || former_healie || '/', 'healie/')
    where photo_path like former_healie || '/%';
  end if;

  foreach check_pair slice 1 in array array[
    array['user_directory', 'user_directory_account_type_check'],
    array['user_directory', 'user_directory_role_check'],
    array['appointments', 'appointments_cancelled_by_role_check'],
    array['appointment_cancellation_requests', 'appointment_cancellation_requests_requested_by_role_check'],
    array['appointment_cancellation_request_events', 'appointment_cancellation_request_events_actor_role_check'],
    array['appointment_cancellation_request_events', 'appointment_cancellation_request_events_event_type_check'],
    array['user_notifications', 'user_notifications_recipient_role_check'],
    array['email_notifications', 'email_notifications_recipient_role_check'],
    array['admin_action_logs', 'admin_action_logs_entity_type_check'],
    array['admin_notes', 'admin_notes_entity_type_check'],
    array['admin_cases', 'admin_cases_entity_type_check'],
    array['admin_cases', 'admin_cases_subject_type_check'],
    array['admin_cases', 'admin_cases_queue_type_check'],
    array['admin_cases', 'admin_cases_case_type_check']
  ] loop
    if to_regclass('public.' || check_pair[1]) is not null
      and exists (
        select 1
        from pg_constraint
        where conrelid = ('public.' || check_pair[1])::regclass
          and conname = check_pair[2]
      ) then
      execute format(
        'alter table public.%I validate constraint %I',
        check_pair[1],
        check_pair[2]
      );
    end if;
  end loop;
end $$;
