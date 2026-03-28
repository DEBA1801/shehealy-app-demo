create extension if not exists pgcrypto;

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'active' check (status in ('active', 'completed', 'abandoned')),
  started_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.sessions enable row level security;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists sessions_set_updated_at on public.sessions;

create trigger sessions_set_updated_at
before update on public.sessions
for each row
execute function public.set_updated_at();

create policy "Users can view their own sessions"
on public.sessions
for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can create their own sessions"
on public.sessions
for insert
to authenticated
with check (auth.uid() = user_id or user_id is null);

create policy "Users can update their own sessions"
on public.sessions
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
