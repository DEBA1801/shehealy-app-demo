create extension if not exists pgcrypto;

create table if not exists public.doctor_recurring_availability_rules (
  id uuid primary key default gen_random_uuid(),
  doctor_user_id uuid not null references auth.users (id) on delete cascade,
  weekdays integer[] not null
    check (
      cardinality(weekdays) between 1 and 7
      and weekdays <@ array[0, 1, 2, 3, 4, 5, 6]
    ),
  start_time time not null,
  end_time time not null,
  slot_duration_minutes integer not null default 60
    check (slot_duration_minutes between 15 and 240),
  mode text not null default 'video'
    check (mode in ('chat', 'voice', 'video', 'in_person')),
  location_label text,
  meeting_provider text,
  timezone text not null default 'Asia/Kolkata',
  is_active boolean not null default true,
  generated_until timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint doctor_recurring_availability_rules_doctor_unique
    unique (doctor_user_id),
  constraint doctor_recurring_availability_rules_time_window
    check (end_time > start_time)
);

create index if not exists doctor_recurring_availability_rules_active_idx
  on public.doctor_recurring_availability_rules (doctor_user_id)
  where is_active;

grant select, insert, update, delete
  on table public.doctor_recurring_availability_rules
  to authenticated;

grant select, insert, update, delete
  on table public.doctor_recurring_availability_rules
  to service_role;

alter table public.doctor_recurring_availability_rules enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'doctor_recurring_availability_rules'
      and policyname = 'Doctors can manage their own recurring availability'
  ) then
    create policy "Doctors can manage their own recurring availability"
      on public.doctor_recurring_availability_rules
      for all
      to authenticated
      using (auth.uid() = doctor_user_id)
      with check (auth.uid() = doctor_user_id);
  end if;
end $$;

drop trigger if exists doctor_recurring_availability_rules_set_updated_at
  on public.doctor_recurring_availability_rules;

create trigger doctor_recurring_availability_rules_set_updated_at
before update on public.doctor_recurring_availability_rules
for each row
execute function public.set_updated_at();

alter table public.doctor_availability_slots
  add column if not exists recurring_rule_id uuid
    references public.doctor_recurring_availability_rules (id)
    on delete set null;

create index if not exists doctor_availability_slots_recurring_rule_idx
  on public.doctor_availability_slots (recurring_rule_id);

create index if not exists doctor_availability_slots_doctor_rule_starts_idx
  on public.doctor_availability_slots (doctor_user_id, recurring_rule_id, starts_at)
  where status = 'available';
