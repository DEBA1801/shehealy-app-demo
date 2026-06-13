alter table if exists public.healer_bank_accounts
  add column if not exists id uuid default gen_random_uuid();

update public.healer_bank_accounts
set id = gen_random_uuid()
where id is null;

alter table if exists public.healer_bank_accounts
  alter column id set not null;

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conrelid = 'public.healer_bank_accounts'::regclass
      and conname = 'healer_bank_accounts_pkey'
  ) then
    alter table public.healer_bank_accounts
      drop constraint healer_bank_accounts_pkey;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.healer_bank_accounts'::regclass
      and conname = 'healer_bank_accounts_pkey'
  ) then
    alter table public.healer_bank_accounts
      add constraint healer_bank_accounts_pkey primary key (id);
  end if;
end $$;

alter table if exists public.healer_bank_accounts
  add column if not exists is_primary boolean not null default false;

create index if not exists healer_bank_accounts_healer_user_id_idx
  on public.healer_bank_accounts (healer_user_id);

create unique index if not exists healer_bank_accounts_primary_uidx
  on public.healer_bank_accounts (healer_user_id)
  where is_primary is true;

with ranked_accounts as (
  select
    id,
    row_number() over (
      partition by healer_user_id
      order by is_primary desc, updated_at desc, created_at desc, id desc
    ) as row_number_for_healer
  from public.healer_bank_accounts
)
update public.healer_bank_accounts as accounts
set is_primary = ranked_accounts.row_number_for_healer = 1
from ranked_accounts
where ranked_accounts.id = accounts.id;

grant select, insert, update, delete on table public.healer_bank_accounts to authenticated;
grant select, insert, update, delete on table public.healer_bank_accounts to service_role;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'healer_bank_accounts'
      and policyname = 'Healers can delete their own bank account'
  ) then
    create policy "Healers can delete their own bank account"
      on public.healer_bank_accounts
      for delete
      to authenticated
      using (auth.uid() = healer_user_id);
  end if;
end $$;
