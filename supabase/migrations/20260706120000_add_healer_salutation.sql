-- Store the public salutation selected by a healer.
alter table public.healer_profiles
  add column if not exists salutation text not null default 'Dr';

alter table public.healer_profiles
  alter column salutation set default 'Dr';

update public.healer_profiles
set salutation = 'Dr'
where salutation is null or trim(salutation) = '';

alter table public.healer_profiles
  alter column salutation set not null;

alter table public.healer_profiles
  drop constraint if exists healer_profiles_salutation_check;

alter table public.healer_profiles
  add constraint healer_profiles_salutation_check
  check (salutation in ('Mr', 'Ms', 'Mrs', 'Dr'));
