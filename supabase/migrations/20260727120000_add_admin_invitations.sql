create table if not exists public.admin_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text not null,
  token_hash text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'revoked', 'expired')),
  invited_by_admin_user_id uuid references auth.users(id) on delete set null,
  accepted_user_id uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  last_sent_at timestamptz not null default timezone('utc', now()),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (email = lower(trim(email))),
  check (char_length(trim(full_name)) between 2 and 120)
);

-- Move legacy admin authorization into server-controlled metadata. Profile metadata
-- remains available for directory display, but no longer grants admin access.
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin')
where raw_user_meta_data ->> 'role' = 'admin';

create unique index if not exists admin_invitations_pending_email_unique
  on public.admin_invitations (email)
  where status = 'pending';

create index if not exists admin_invitations_created_at_idx
  on public.admin_invitations (created_at desc);

create index if not exists admin_invitations_expires_at_idx
  on public.admin_invitations (expires_at)
  where status = 'pending';

revoke all on table public.admin_invitations from public, anon, authenticated;
grant select, insert, update, delete on table public.admin_invitations to service_role;
alter table public.admin_invitations enable row level security;

drop trigger if exists admin_invitations_set_updated_at
  on public.admin_invitations;

create trigger admin_invitations_set_updated_at
before update on public.admin_invitations
for each row
execute function public.set_updated_at();

alter table public.admin_action_logs
  drop constraint if exists admin_action_logs_entity_type_check;

alter table public.admin_action_logs
  add constraint admin_action_logs_entity_type_check
  check (
    entity_type in (
      'healer',
      'healie',
      'admin',
      'appointment',
      'payout',
      'donation',
      'admin_invitation'
    )
  );
