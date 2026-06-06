alter table public.user_directory
  drop constraint if exists user_directory_account_type_check;

update auth.users as users
set raw_user_meta_data =
  coalesce(users.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'healie')
where nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '') in ('patient', 'healie')
  or (
    nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '') is null
    and exists (
      select 1
      from public.healie_profiles as healie_profiles
      where healie_profiles.user_id = users.id
    )
    and not exists (
      select 1
      from public.doctor_profiles as doctor_profiles
      where doctor_profiles.user_id = users.id
    )
  );

update public.user_directory
set
  role = case
    when role = 'patient' then 'healie'
    else role
  end,
  account_type = case
    when account_type = 'patient' then 'healie'
    else account_type
  end
where role = 'patient'
   or account_type = 'patient';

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
    when metadata_role = 'patient' then 'healie'
    when metadata_role in ('healie', 'doctor', 'admin') then metadata_role
    else null
  end;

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
    case
      when metadata_role = 'patient' then 'healie'
      when metadata_role in ('healie', 'doctor', 'admin') then metadata_role
      else metadata_role
    end,
    normalized_account_type,
    public.normalize_auth_phone(new.phone),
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
  case
    when nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '') = 'patient' then 'healie'
    when nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '') in ('healie', 'doctor', 'admin')
      then nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '')
    else nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '')
  end,
  case
    when nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '') = 'patient' then 'healie'
    when nullif(trim(coalesce(users.raw_user_meta_data ->> 'role', '')), '') in ('healie', 'doctor', 'admin')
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

alter table public.user_directory
  add constraint user_directory_account_type_check
    check (account_type is null or account_type in ('healie', 'doctor', 'admin'));
