alter table public.user_directory
  add column if not exists role text,
  add column if not exists account_type text
    check (account_type is null or account_type in ('patient', 'doctor', 'admin'));

create index if not exists user_directory_account_type_created_idx
  on public.user_directory (account_type, created_at desc);

create or replace function public.sync_user_directory_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  metadata_role text;
  normalized_account_type text;
begin
  metadata_role := nullif(trim(coalesce(new.raw_user_meta_data ->> 'role', '')), '');
  normalized_account_type := case
    when metadata_role in ('patient', 'doctor', 'admin') then metadata_role
    else null
  end;

  insert into public.user_directory (
    user_id,
    email,
    full_name,
    role,
    account_type,
    created_at,
    updated_at
  )
  values (
    new.id,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    metadata_role,
    normalized_account_type,
    coalesce(new.created_at, timezone('utc', now())),
    timezone('utc', now())
  )
  on conflict (user_id) do update
  set
    email = excluded.email,
    full_name = excluded.full_name,
    role = excluded.role,
    account_type = excluded.account_type,
    updated_at = timezone('utc', now());

  return new;
end;
$$;

update auth.users as users
set raw_user_meta_data =
  coalesce(users.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'patient')
where nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '') is null
  and exists (
    select 1
    from public.patient_profiles as patient_profiles
    where patient_profiles.user_id = users.id
  )
  and not exists (
    select 1
    from public.doctor_profiles as doctor_profiles
    where doctor_profiles.user_id = users.id
  );

update auth.users as users
set raw_user_meta_data =
  coalesce(users.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'doctor')
where nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '') is null
  and exists (
    select 1
    from public.doctor_profiles as doctor_profiles
    where doctor_profiles.user_id = users.id
  )
  and not exists (
    select 1
    from public.patient_profiles as patient_profiles
    where patient_profiles.user_id = users.id
  );

insert into public.user_directory (
  user_id,
  email,
  full_name,
  role,
  account_type,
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
  coalesce(users.created_at, timezone('utc', now())),
  timezone('utc', now())
from auth.users as users
on conflict (user_id) do update
set
  email = excluded.email,
  full_name = excluded.full_name,
  role = excluded.role,
  account_type = excluded.account_type,
  updated_at = timezone('utc', now());
