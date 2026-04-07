alter table if exists public.email_notifications
  add column if not exists template_version integer not null default 1,
  add column if not exists queue_status text
    check (queue_status in ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  add column if not exists delivery_status text
    check (delivery_status in ('queued', 'sent', 'delivered', 'bounced', 'complained', 'suppressed', 'unknown')),
  add column if not exists provider_last_event_type text,
  add column if not exists provider_last_event_at timestamptz,
  add column if not exists html_snapshot text,
  add column if not exists text_snapshot text,
  add column if not exists replayed_from_notification_id uuid references public.email_notifications (id) on delete set null,
  add column if not exists replayed_by_admin_user_id uuid references auth.users (id) on delete set null,
  add column if not exists replayed_at timestamptz;

update public.email_notifications
set
  queue_status = coalesce(
    queue_status,
    case status
      when 'pending' then 'pending'
      when 'processing' then 'processing'
      when 'sent' then 'sent'
      when 'failed' then 'failed'
      when 'cancelled' then 'cancelled'
      else 'pending'
    end
  ),
  delivery_status = coalesce(
    delivery_status,
    case status
      when 'sent' then 'sent'
      when 'cancelled' then 'unknown'
      when 'failed' then 'unknown'
      else 'queued'
    end
  ),
  template_version = coalesce(template_version, 1)
where queue_status is null
   or delivery_status is null
   or template_version is null;

create index if not exists email_notifications_queue_status_schedule_idx
  on public.email_notifications (queue_status, scheduled_for, created_at);

create index if not exists email_notifications_delivery_status_idx
  on public.email_notifications (delivery_status, created_at desc);

create index if not exists email_notifications_provider_message_idx
  on public.email_notifications (provider_message_id);

create index if not exists email_notifications_replay_parent_idx
  on public.email_notifications (replayed_from_notification_id, created_at);

create table if not exists public.email_notification_events (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid references public.email_notifications (id) on delete cascade,
  provider_name text not null default 'resend',
  provider_event_id text,
  provider_message_id text,
  event_type text not null,
  event_at timestamptz not null,
  recipient_email text,
  payload jsonb not null,
  created_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists email_notification_events_provider_event_id_idx
  on public.email_notification_events (provider_name, provider_event_id)
  where provider_event_id is not null;

create index if not exists email_notification_events_notification_idx
  on public.email_notification_events (notification_id, event_at desc);

create index if not exists email_notification_events_provider_message_idx
  on public.email_notification_events (provider_message_id, event_at desc);

grant select, insert, update, delete on table public.email_notification_events to service_role;

alter table public.email_notification_events enable row level security;

create table if not exists public.email_recipient_suppressions (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  reason text,
  source text not null,
  provider_name text not null default 'resend',
  suppressed_at timestamptz not null,
  cleared_at timestamptz,
  cleared_by_admin_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists email_recipient_suppressions_active_idx
  on public.email_recipient_suppressions (email, suppressed_at desc)
  where cleared_at is null;

grant select, insert, update, delete on table public.email_recipient_suppressions to service_role;

alter table public.email_recipient_suppressions enable row level security;

drop trigger if exists email_recipient_suppressions_set_updated_at on public.email_recipient_suppressions;

create trigger email_recipient_suppressions_set_updated_at
before update on public.email_recipient_suppressions
for each row
execute function public.set_updated_at();
