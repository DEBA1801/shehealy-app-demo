-- Migration: Add education column to healer_profiles table

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'healer_profiles'
      and column_name = 'education'
  ) then
    alter table public.healer_profiles
      add column education text[] not null default '{}';
  end if;
end $$;
