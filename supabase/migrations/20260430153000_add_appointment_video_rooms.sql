create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.appointment_video_rooms (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  doctor_user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'twilio' check (provider in ('twilio')),
  room_name text not null unique,
  room_sid text unique,
  room_status text not null default 'pending'
    check (room_status in ('pending', 'created', 'failed', 'closed')),
  created_for_status text not null,
  last_error text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists appointment_video_rooms_patient_created_idx
  on public.appointment_video_rooms (patient_user_id, created_at desc);

create index if not exists appointment_video_rooms_doctor_created_idx
  on public.appointment_video_rooms (doctor_user_id, created_at desc);

grant select on table public.appointment_video_rooms to authenticated;
grant select, insert, update, delete on table public.appointment_video_rooms to service_role;

alter table public.appointment_video_rooms enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'appointment_video_rooms'
      and policyname = 'Patients can view their own appointment video rooms'
  ) then
    create policy "Patients can view their own appointment video rooms"
      on public.appointment_video_rooms
      for select
      to authenticated
      using (auth.uid() = patient_user_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'appointment_video_rooms'
      and policyname = 'Doctors can view their own appointment video rooms'
  ) then
    create policy "Doctors can view their own appointment video rooms"
      on public.appointment_video_rooms
      for select
      to authenticated
      using (auth.uid() = doctor_user_id);
  end if;
end $$;

drop trigger if exists appointment_video_rooms_set_updated_at
  on public.appointment_video_rooms;

create trigger appointment_video_rooms_set_updated_at
before update on public.appointment_video_rooms
for each row
execute function public.set_updated_at();
