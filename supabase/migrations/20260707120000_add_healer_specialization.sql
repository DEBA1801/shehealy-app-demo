-- Store the healer's public role specialization separately from expertise tags.
alter table public.healer_profiles
  add column if not exists specialization text;

alter table public.healer_profiles
  drop constraint if exists healer_profiles_specialization_check;

alter table public.healer_profiles
  add constraint healer_profiles_specialization_check
  check (
    specialization is null
    or specialization in (
      'Psychiatrist',
      'Psychologist',
      'Emotional Support Listener'
    )
  );
