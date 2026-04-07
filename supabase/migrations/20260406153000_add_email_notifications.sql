create table if not exists public.email_notifications (
  id uuid primary key default gen_random_uuid(),
  template_key text not null,
  recipient_role text not null
    check (recipient_role in ('doctor', 'patient', 'admin')),
  recipient_user_id uuid references auth.users (id) on delete set null,
  to_email text not null,
  subject text,
  payload jsonb not null,
  idempotency_key text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  scheduled_for timestamptz not null default timezone('utc', now()),
  processing_started_at timestamptz,
  sent_at timestamptz,
  last_attempted_at timestamptz,
  retry_count integer not null default 0,
  provider_message_id text,
  provider_name text not null default 'resend',
  last_error text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists email_notifications_status_schedule_idx
  on public.email_notifications (status, scheduled_for, created_at);

create index if not exists email_notifications_recipient_user_idx
  on public.email_notifications (recipient_user_id, created_at desc);

grant select, insert, update, delete on table public.email_notifications to service_role;

alter table public.email_notifications enable row level security;

drop trigger if exists email_notifications_set_updated_at on public.email_notifications;

create trigger email_notifications_set_updated_at
before update on public.email_notifications
for each row
execute function public.set_updated_at();
