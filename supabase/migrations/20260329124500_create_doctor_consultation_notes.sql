create extension if not exists pgcrypto;

create table if not exists public.doctor_consultation_notes (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  doctor_user_id uuid not null references auth.users (id) on delete cascade,
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  note_text text,
  prescription_text text,
  follow_up_plan text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists doctor_consultation_notes_doctor_user_id_idx
  on public.doctor_consultation_notes (doctor_user_id);

create index if not exists doctor_consultation_notes_patient_user_id_idx
  on public.doctor_consultation_notes (patient_user_id);

grant select, insert, update, delete on table public.doctor_consultation_notes to authenticated;
grant select, insert, update, delete on table public.doctor_consultation_notes to service_role;

alter table public.doctor_consultation_notes enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'doctor_consultation_notes'
      and policyname = 'Doctors can manage their consultation notes'
  ) then
    create policy "Doctors can manage their consultation notes"
      on public.doctor_consultation_notes
      for all
      to authenticated
      using (auth.uid() = doctor_user_id)
      with check (auth.uid() = doctor_user_id);
  end if;
end $$;

drop trigger if exists doctor_consultation_notes_set_updated_at on public.doctor_consultation_notes;

create trigger doctor_consultation_notes_set_updated_at
before update on public.doctor_consultation_notes
for each row
execute function public.set_updated_at();
