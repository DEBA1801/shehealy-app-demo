alter table if exists public.patient_profiles
  add column if not exists date_of_birth date,
  add column if not exists gender text,
  add column if not exists gender_self_describe text,
  add column if not exists phone_number text,
  add column if not exists updated_at timestamptz not null default timezone('utc', now());
