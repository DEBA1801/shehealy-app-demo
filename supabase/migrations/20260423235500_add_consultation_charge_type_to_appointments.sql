alter table public.appointments
  add column if not exists consultation_charge_type text;

update public.appointments
set consultation_charge_type =
  case
    when coalesce(final_price_amount, price_amount, 0) > 0 then 'paid'
    else 'free'
  end
where consultation_charge_type is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.appointments'::regclass
      and conname = 'appointments_consultation_charge_type_check'
  ) then
    alter table public.appointments
      add constraint appointments_consultation_charge_type_check
      check (
        consultation_charge_type is null
        or consultation_charge_type in ('free', 'paid')
      );
  end if;
end $$;
