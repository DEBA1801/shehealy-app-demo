create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  question_id text not null,
  answer_value text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint answers_session_question_unique unique (session_id, question_id)
);

alter table public.answers enable row level security;

revoke all on table public.answers from anon, authenticated;
grant select, insert, update, delete on table public.answers to service_role;

drop trigger if exists answers_set_updated_at on public.answers;

create trigger answers_set_updated_at
before update on public.answers
for each row
execute function public.set_updated_at();
