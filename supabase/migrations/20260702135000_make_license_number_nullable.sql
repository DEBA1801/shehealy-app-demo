-- Make license_number nullable in healer_profiles
alter table public.healer_profiles alter column license_number drop not null;

-- Convert empty license number placeholders to NULL to avoid unique constraint collisions
update public.healer_profiles set license_number = null where license_number = '';
