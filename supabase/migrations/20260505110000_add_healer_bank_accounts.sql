create extension if not exists pgcrypto;

create table if not exists public.healer_bank_accounts (
  healer_user_id uuid primary key references auth.users (id) on delete cascade,
  account_holder_name text not null,
  account_number_encrypted text not null,
  account_number_last4 text not null check (account_number_last4 ~ '^[0-9]{4}$'),
  ifsc_code text not null check (ifsc_code ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name text not null,
  account_type text not null check (account_type in ('savings', 'current')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists healer_bank_accounts_updated_at_idx
  on public.healer_bank_accounts (updated_at desc);

grant select, insert, update on table public.healer_bank_accounts to authenticated;
grant select, insert, update, delete on table public.healer_bank_accounts to service_role;

alter table public.healer_bank_accounts enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'healer_bank_accounts'
      and policyname = 'Healers can read their own bank account'
  ) then
    create policy "Healers can read their own bank account"
      on public.healer_bank_accounts
      for select
      to authenticated
      using (auth.uid() = healer_user_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'healer_bank_accounts'
      and policyname = 'Healers can insert their own bank account'
  ) then
    create policy "Healers can insert their own bank account"
      on public.healer_bank_accounts
      for insert
      to authenticated
      with check (auth.uid() = healer_user_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'healer_bank_accounts'
      and policyname = 'Healers can update their own bank account'
  ) then
    create policy "Healers can update their own bank account"
      on public.healer_bank_accounts
      for update
      to authenticated
      using (auth.uid() = healer_user_id)
      with check (auth.uid() = healer_user_id);
  end if;
end $$;

drop trigger if exists healer_bank_accounts_set_updated_at on public.healer_bank_accounts;

create trigger healer_bank_accounts_set_updated_at
before update on public.healer_bank_accounts
for each row
execute function public.set_updated_at();
