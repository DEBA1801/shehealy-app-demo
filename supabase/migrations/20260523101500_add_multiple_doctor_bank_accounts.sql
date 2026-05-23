alter table if exists public.doctor_bank_accounts
  add column if not exists id uuid default gen_random_uuid();

update public.doctor_bank_accounts
set id = gen_random_uuid()
where id is null;

alter table if exists public.doctor_bank_accounts
  alter column id set not null;

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conrelid = 'public.doctor_bank_accounts'::regclass
      and conname = 'doctor_bank_accounts_pkey'
  ) then
    alter table public.doctor_bank_accounts
      drop constraint doctor_bank_accounts_pkey;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.doctor_bank_accounts'::regclass
      and conname = 'doctor_bank_accounts_pkey'
  ) then
    alter table public.doctor_bank_accounts
      add constraint doctor_bank_accounts_pkey primary key (id);
  end if;
end $$;

alter table if exists public.doctor_bank_accounts
  add column if not exists is_primary boolean not null default false;

create index if not exists doctor_bank_accounts_doctor_user_id_idx
  on public.doctor_bank_accounts (doctor_user_id);

create unique index if not exists doctor_bank_accounts_primary_uidx
  on public.doctor_bank_accounts (doctor_user_id)
  where is_primary is true;

with ranked_accounts as (
  select
    id,
    row_number() over (
      partition by doctor_user_id
      order by is_primary desc, updated_at desc, created_at desc, id desc
    ) as row_number_for_doctor
  from public.doctor_bank_accounts
)
update public.doctor_bank_accounts as accounts
set is_primary = ranked_accounts.row_number_for_doctor = 1
from ranked_accounts
where ranked_accounts.id = accounts.id;

grant select, insert, update, delete on table public.doctor_bank_accounts to authenticated;
grant select, insert, update, delete on table public.doctor_bank_accounts to service_role;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'doctor_bank_accounts'
      and policyname = 'Doctors can delete their own bank account'
  ) then
    create policy "Doctors can delete their own bank account"
      on public.doctor_bank_accounts
      for delete
      to authenticated
      using (auth.uid() = doctor_user_id);
  end if;
end $$;
