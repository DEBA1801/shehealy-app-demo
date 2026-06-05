alter table public.admin_cases
  add column if not exists case_type text;

update public.admin_cases
set case_type = queue_type
where case_type is null;

alter table public.admin_cases
  alter column case_type set not null;
