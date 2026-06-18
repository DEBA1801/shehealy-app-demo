create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default timezone('utc', now()),
  name text not null,
  email text not null,
  amount numeric not null,
  currency text not null default 'INR',
  frequency text not null default 'once' check (frequency in ('once', 'monthly')),
  is_anonymous boolean not null default false,
  message text,
  payment_method text not null check (payment_method in ('upi', 'card', 'bank')),
  status text not null default 'completed' check (status in ('pending', 'completed', 'failed'))
);

alter table public.donations enable row level security;

create policy "Allow public read access to completed donations"
  on public.donations
  for select
  using (status = 'completed');

create policy "Allow public insert to donations"
  on public.donations
  for insert
  with check (true);

grant select, insert on table public.donations to anon, authenticated;
grant select, insert, update, delete on table public.donations to service_role;

