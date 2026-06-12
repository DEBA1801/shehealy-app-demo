alter table public.user_notifications
  drop constraint if exists user_notifications_recipient_role_check;

alter table public.user_notifications
  add constraint user_notifications_recipient_role_check
  check (recipient_role in ('healie', 'healer', 'admin'));
