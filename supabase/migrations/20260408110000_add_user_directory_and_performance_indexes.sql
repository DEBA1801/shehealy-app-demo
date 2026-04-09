create table if not exists public.user_directory (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists user_directory_email_idx
  on public.user_directory (email);

alter table public.user_directory enable row level security;

create or replace function public.sync_user_directory_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.user_directory (
    user_id,
    email,
    full_name,
    created_at,
    updated_at
  )
  values (
    new.id,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    coalesce(new.created_at, timezone('utc', now())),
    timezone('utc', now())
  )
  on conflict (user_id) do update
  set
    email = excluded.email,
    full_name = excluded.full_name,
    updated_at = timezone('utc', now());

  return new;
end;
$$;

drop trigger if exists sync_user_directory_from_auth_user on auth.users;

create trigger sync_user_directory_from_auth_user
after insert or update of email, raw_user_meta_data
on auth.users
for each row
execute function public.sync_user_directory_from_auth_user();

insert into public.user_directory (
  user_id,
  email,
  full_name,
  created_at,
  updated_at
)
select
  users.id,
  users.email,
  nullif(trim(coalesce(users.raw_user_meta_data ->> 'full_name', '')), ''),
  coalesce(users.created_at, timezone('utc', now())),
  timezone('utc', now())
from auth.users as users
on conflict (user_id) do update
set
  email = excluded.email,
  full_name = excluded.full_name,
  updated_at = timezone('utc', now());

create index if not exists appointments_patient_starts_idx
  on public.appointments (patient_user_id, starts_at desc);

create index if not exists appointments_patient_status_starts_idx
  on public.appointments (patient_user_id, status, starts_at desc);

create index if not exists appointments_doctor_starts_idx
  on public.appointments (doctor_user_id, starts_at desc);

create index if not exists appointments_doctor_patient_starts_idx
  on public.appointments (doctor_user_id, patient_user_id, starts_at desc);

create index if not exists assessment_answers_session_answered_idx
  on public.assessment_answers (assessment_session_id, answered_at);

create index if not exists assessment_sessions_patient_last_activity_idx
  on public.assessment_sessions (patient_user_id, last_activity_at desc);

create index if not exists assessment_sessions_patient_completed_idx
  on public.assessment_sessions (patient_user_id, completed_at);

create index if not exists ai_chat_sessions_patient_last_message_idx
  on public.ai_chat_sessions (patient_user_id, last_message_at desc);

create index if not exists ai_chat_sessions_patient_journey_created_idx
  on public.ai_chat_sessions (patient_user_id, journey_id, created_at desc);

create index if not exists ai_chat_messages_chat_session_created_idx
  on public.ai_chat_messages (chat_session_id, created_at desc);

create index if not exists doctor_follow_up_tasks_doctor_due_open_idx
  on public.doctor_follow_up_tasks (doctor_user_id, due_at)
  where status = 'open';
