create or replace function public.normalize_auth_phone(value text)
returns text
language plpgsql
immutable
as $$
declare
  trimmed_value text;
  digits_only text;
begin
  trimmed_value := nullif(trim(coalesce(value, '')), '');

  if trimmed_value is null then
    return null;
  end if;

  digits_only := regexp_replace(trimmed_value, '[^0-9]', '', 'g');

  if digits_only = '' then
    return null;
  end if;

  if left(trimmed_value, 1) = '+' then
    return '+' || digits_only;
  end if;

  if length(digits_only) = 10 then
    return '+91' || digits_only;
  end if;

  return '+' || digits_only;
end;
$$;

alter table public.doctor_profiles
  add column if not exists phone_number text;

alter table public.user_directory
  add column if not exists phone_number text;

update public.patient_profiles
set phone_number = public.normalize_auth_phone(phone_number)
where phone_number is not null;

update public.doctor_profiles
set phone_number = public.normalize_auth_phone(phone_number)
where phone_number is not null;

update auth.users as users
set phone = public.normalize_auth_phone(patient_profiles.phone_number)
from public.patient_profiles as patient_profiles
where patient_profiles.user_id = users.id
  and public.normalize_auth_phone(patient_profiles.phone_number) is not null
  and coalesce(nullif(trim(users.phone), ''), '') = '';

update auth.users as users
set phone = public.normalize_auth_phone(doctor_profiles.phone_number)
from public.doctor_profiles as doctor_profiles
where doctor_profiles.user_id = users.id
  and public.normalize_auth_phone(doctor_profiles.phone_number) is not null
  and coalesce(nullif(trim(users.phone), ''), '') = '';

create or replace function public.sync_user_directory_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  metadata_role text;
  normalized_account_type text;
  normalized_phone text;
begin
  metadata_role := nullif(trim(coalesce(new.raw_user_meta_data ->> 'role', '')), '');
  normalized_account_type := case
    when metadata_role in ('patient', 'doctor', 'admin') then metadata_role
    else null
  end;
  normalized_phone := public.normalize_auth_phone(new.phone);

  insert into public.user_directory (
    user_id,
    email,
    full_name,
    role,
    account_type,
    phone_number,
    created_at,
    updated_at
  )
  values (
    new.id,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    metadata_role,
    normalized_account_type,
    normalized_phone,
    coalesce(new.created_at, timezone('utc', now())),
    timezone('utc', now())
  )
  on conflict (user_id) do update
  set
    email = excluded.email,
    full_name = excluded.full_name,
    role = excluded.role,
    account_type = excluded.account_type,
    phone_number = excluded.phone_number,
    updated_at = timezone('utc', now());

  return new;
end;
$$;

insert into public.user_directory (
  user_id,
  email,
  full_name,
  role,
  account_type,
  phone_number,
  created_at,
  updated_at
)
select
  users.id,
  users.email,
  nullif(trim(coalesce(users.raw_user_meta_data ->> 'full_name', '')), ''),
  nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), ''),
  case
    when nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '') in ('patient', 'doctor', 'admin')
      then nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '')
    else null
  end,
  public.normalize_auth_phone(users.phone),
  coalesce(users.created_at, timezone('utc', now())),
  timezone('utc', now())
from auth.users as users
on conflict (user_id) do update
set
  email = excluded.email,
  full_name = excluded.full_name,
  role = excluded.role,
  account_type = excluded.account_type,
  phone_number = excluded.phone_number,
  updated_at = timezone('utc', now());
