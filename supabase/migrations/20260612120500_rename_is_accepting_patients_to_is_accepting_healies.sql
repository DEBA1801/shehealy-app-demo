-- Migration: Rename is_accepting_patients column to is_accepting_healies in healer_profiles table

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_profiles'
      and column_name = 'is_accepting_patients'
  ) then
    alter table public.healer_profiles rename column is_accepting_patients to is_accepting_healies;
  end if;
end $$;
