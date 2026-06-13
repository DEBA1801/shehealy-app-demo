create extension if not exists pgcrypto;

create table if not exists public.healer_consultation_notes (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  healer_user_id uuid not null references auth.users (id) on delete cascade,
  healie_user_id uuid not null references auth.users (id) on delete cascade,
  note_text text,
  prescription_text text,
  follow_up_plan text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists healer_consultation_notes_healer_user_id_idx
  on public.healer_consultation_notes (healer_user_id);

create index if not exists healer_consultation_notes_healie_user_id_idx
  on public.healer_consultation_notes (healie_user_id);

grant select, insert, update, delete on table public.healer_consultation_notes to authenticated;
grant select, insert, update, delete on table public.healer_consultation_notes to service_role;

alter table public.healer_consultation_notes enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'healer_consultation_notes'
      and policyname = 'Healers can manage their consultation notes'
  ) then
    create policy "Healers can manage their consultation notes"
      on public.healer_consultation_notes
      for all
      to authenticated
      using (auth.uid() = healer_user_id)
      with check (auth.uid() = healer_user_id);
  end if;
end $$;

drop trigger if exists healer_consultation_notes_set_updated_at on public.healer_consultation_notes;

create trigger healer_consultation_notes_set_updated_at
before update on public.healer_consultation_notes
for each row
execute function public.set_updated_at();
