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

alter table public.healer_consultation_notes
  add column if not exists presenting_concern text,
  add column if not exists clinical_observations text,
  add column if not exists care_plan text,
  add column if not exists follow_up_at timestamptz,
  add column if not exists appointment_outcome text
    check (
      appointment_outcome in (
        'routine_follow_up',
        'requires_follow_up',
        'referred_out',
        'self_help_plan_given',
        'urgent_review_needed'
      )
    );

create index if not exists healer_consultation_notes_follow_up_at_idx
  on public.healer_consultation_notes (follow_up_at);

create table if not exists public.healer_follow_up_tasks (
  id uuid primary key default gen_random_uuid(),
  healer_user_id uuid not null references auth.users (id) on delete cascade,
  healie_user_id uuid not null references auth.users (id) on delete cascade,
  appointment_id uuid references public.appointments (id) on delete set null,
  task_type text not null
    check (
      task_type in (
        'check_in',
        'medication_review',
        'reassess_sleep',
        'follow_up_visit',
        'care_plan_review',
        'custom'
      )
    ),
  title text not null,
  notes text,
  due_at timestamptz not null,
  status text not null default 'open'
    check (status in ('open', 'completed', 'cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists healer_follow_up_tasks_healer_user_id_idx
  on public.healer_follow_up_tasks (healer_user_id);

create index if not exists healer_follow_up_tasks_healie_user_id_idx
  on public.healer_follow_up_tasks (healie_user_id);

create index if not exists healer_follow_up_tasks_due_at_idx
  on public.healer_follow_up_tasks (due_at);

create index if not exists healer_follow_up_tasks_status_idx
  on public.healer_follow_up_tasks (status);

grant select, insert, update, delete on table public.healer_follow_up_tasks to authenticated;
grant select, insert, update, delete on table public.healer_follow_up_tasks to service_role;

alter table public.healer_follow_up_tasks enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'healer_follow_up_tasks'
      and policyname = 'Healers can manage their own follow-up tasks'
  ) then
    create policy "Healers can manage their own follow-up tasks"
      on public.healer_follow_up_tasks
      for all
      to authenticated
      using (auth.uid() = healer_user_id)
      with check (auth.uid() = healer_user_id);
  end if;
end $$;

drop trigger if exists healer_follow_up_tasks_set_updated_at on public.healer_follow_up_tasks;

create trigger healer_follow_up_tasks_set_updated_at
before update on public.healer_follow_up_tasks
for each row
execute function public.set_updated_at();

create table if not exists public.healer_healie_care_statuses (
  id uuid primary key default gen_random_uuid(),
  healer_user_id uuid not null references auth.users (id) on delete cascade,
  healie_user_id uuid not null references auth.users (id) on delete cascade,
  latest_appointment_id uuid references public.appointments (id) on delete set null,
  care_status text not null default 'new_healie'
    check (
      care_status in (
        'new_healie',
        'ongoing_care',
        'high_attention',
        'awaiting_response',
        'completed_care'
      )
    ),
  notes text,
  last_reviewed_at timestamptz,
  next_review_due_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint healer_healie_care_statuses_healer_healie_unique
    unique (healer_user_id, healie_user_id)
);

create index if not exists healer_healie_care_statuses_healer_user_id_idx
  on public.healer_healie_care_statuses (healer_user_id);

create index if not exists healer_healie_care_statuses_healie_user_id_idx
  on public.healer_healie_care_statuses (healie_user_id);

create index if not exists healer_healie_care_statuses_care_status_idx
  on public.healer_healie_care_statuses (care_status);

create index if not exists healer_healie_care_statuses_next_review_due_at_idx
  on public.healer_healie_care_statuses (next_review_due_at);

grant select, insert, update, delete on table public.healer_healie_care_statuses to authenticated;
grant select, insert, update, delete on table public.healer_healie_care_statuses to service_role;

alter table public.healer_healie_care_statuses enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'healer_healie_care_statuses'
      and policyname = 'Healers can manage their own healie care statuses'
  ) then
    create policy "Healers can manage their own healie care statuses"
      on public.healer_healie_care_statuses
      for all
      to authenticated
      using (auth.uid() = healer_user_id)
      with check (auth.uid() = healer_user_id);
  end if;
end $$;

drop trigger if exists healer_healie_care_statuses_set_updated_at on public.healer_healie_care_statuses;

create trigger healer_healie_care_statuses_set_updated_at
before update on public.healer_healie_care_statuses
for each row
execute function public.set_updated_at();
