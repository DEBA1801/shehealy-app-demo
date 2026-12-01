create index if not exists user_notifications_recipient_role_created_idx
  on public.user_notifications (
    recipient_user_id,
    recipient_role,
    created_at desc,
    id desc
  );

create index if not exists user_notifications_unread_created_idx
  on public.user_notifications (
    recipient_user_id,
    recipient_role,
    created_at desc,
    id desc
  )
  where read_at is null;
