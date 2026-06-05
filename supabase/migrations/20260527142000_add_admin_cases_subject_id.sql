alter table public.admin_cases
  add column if not exists subject_id uuid;

update public.admin_cases
set subject_id = entity_id
where subject_id is null;

alter table public.admin_cases
  alter column subject_id set not null;
