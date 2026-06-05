with ranked_cases as (
  select
    id,
    row_number() over (
      partition by queue_type, entity_type, entity_id
      order by updated_at desc, created_at desc, id desc
    ) as duplicate_rank
  from public.admin_cases
)
delete from public.admin_cases as cases
using ranked_cases
where cases.id = ranked_cases.id
  and ranked_cases.duplicate_rank > 1;

do $$
declare
  queue_type_attnum smallint;
  entity_type_attnum smallint;
  entity_id_attnum smallint;
begin
  select attnum
    into queue_type_attnum
  from pg_attribute
  where attrelid = 'public.admin_cases'::regclass
    and attname = 'queue_type'
    and not attisdropped;

  select attnum
    into entity_type_attnum
  from pg_attribute
  where attrelid = 'public.admin_cases'::regclass
    and attname = 'entity_type'
    and not attisdropped;

  select attnum
    into entity_id_attnum
  from pg_attribute
  where attrelid = 'public.admin_cases'::regclass
    and attname = 'entity_id'
    and not attisdropped;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.admin_cases'::regclass
      and contype = 'u'
      and conkey = array[queue_type_attnum, entity_type_attnum, entity_id_attnum]
  ) and not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'admin_cases'
      and indexdef ilike 'create unique index % on public.admin_cases%queue_type, entity_type, entity_id%'
  ) then
    create unique index admin_cases_queue_entity_unique_idx
      on public.admin_cases (queue_type, entity_type, entity_id);
  end if;
end $$;
