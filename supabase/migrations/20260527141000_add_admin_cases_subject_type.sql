alter table public.admin_cases
  add column if not exists subject_type text;

update public.admin_cases
set subject_type = entity_type
where subject_type is null;

alter table public.admin_cases
  alter column subject_type set not null;
