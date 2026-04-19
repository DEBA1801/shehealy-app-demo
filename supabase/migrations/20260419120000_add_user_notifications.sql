create extension if not exists pgcrypto;

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users (id) on delete cascade,
  recipient_role text not null check (recipient_role in ('patient', 'doctor')),
  notification_key text not null,
  kind text not null,
  title text not null,
  message text not null,
  href text not null,
  event_timestamp timestamptz not null,
  read_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (recipient_user_id, notification_key)
);

create index if not exists user_notifications_recipient_role_event_idx
  on public.user_notifications (recipient_user_id, recipient_role, event_timestamp desc);

create index if not exists user_notifications_unread_idx
  on public.user_notifications (recipient_user_id, recipient_role, event_timestamp desc)
  where read_at is null;

grant select, update on table public.user_notifications to authenticated;
grant select, insert, update, delete on table public.user_notifications to service_role;

alter table public.user_notifications enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'user_notifications'
      and policyname = 'Users can view their own notifications'
  ) then
    create policy "Users can view their own notifications"
      on public.user_notifications
      for select
      to authenticated
      using (auth.uid() = recipient_user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'user_notifications'
      and policyname = 'Users can update their own notifications'
  ) then
    create policy "Users can update their own notifications"
      on public.user_notifications
      for update
      to authenticated
      using (auth.uid() = recipient_user_id)
      with check (auth.uid() = recipient_user_id);
  end if;
end $$;

drop trigger if exists user_notifications_set_updated_at on public.user_notifications;

create trigger user_notifications_set_updated_at
before update on public.user_notifications
for each row
execute function public.set_updated_at();
