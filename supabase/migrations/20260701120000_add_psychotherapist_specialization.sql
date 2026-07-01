do $$
begin
  if exists (
    select 1
    from public.medical_specializations
    where code = 'psychotherapist'
  ) then
    update public.medical_specializations
    set
      name = 'Psychotherapist',
      description = 'Psychotherapist',
      is_active = true
    where code = 'psychotherapist';

    update public.medical_specializations
    set is_active = false
    where code = 'psychotherapists';
  elsif exists (
    select 1
    from public.medical_specializations
    where code = 'psychotherapists'
  ) then
    update public.medical_specializations
    set
      name = 'Psychotherapist',
      code = 'psychotherapist',
      description = 'Psychotherapist',
      is_active = true
    where code = 'psychotherapists';
  else
    insert into public.medical_specializations (name, code, description, is_active)
    values ('Psychotherapist', 'psychotherapist', 'Psychotherapist', true);
  end if;
end
$$;
