with ranked_notifications as (
  select
    id,
    row_number() over (
      partition by recipient_user_id, notification_key
      order by event_timestamp desc, created_at desc, id desc
    ) as duplicate_rank
  from public.user_notifications
)
delete from public.user_notifications as notifications
using ranked_notifications
where notifications.id = ranked_notifications.id
  and ranked_notifications.duplicate_rank > 1;

do $$
declare
  recipient_user_id_attnum smallint;
  notification_key_attnum smallint;
begin
  select attnum
    into recipient_user_id_attnum
  from pg_attribute
  where attrelid = 'public.user_notifications'::regclass
    and attname = 'recipient_user_id'
    and not attisdropped;

  select attnum
    into notification_key_attnum
  from pg_attribute
  where attrelid = 'public.user_notifications'::regclass
    and attname = 'notification_key'
    and not attisdropped;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.user_notifications'::regclass
      and contype = 'u'
      and conkey = array[recipient_user_id_attnum, notification_key_attnum]
  ) and not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'user_notifications'
      and indexdef ilike 'create unique index % on public.user_notifications%recipient_user_id, notification_key%'
  ) then
    create unique index user_notifications_recipient_notification_key_idx
      on public.user_notifications (recipient_user_id, notification_key);
  end if;
end $$;
