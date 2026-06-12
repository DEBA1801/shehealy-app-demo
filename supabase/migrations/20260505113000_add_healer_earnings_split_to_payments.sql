alter table public.appointment_payments
  add column if not exists service_charge_rate_bps integer not null default 3000,
  add column if not exists service_charge_subunits integer,
  add column if not exists healer_share_subunits integer,
  add column if not exists earnings_split_calculated_at timestamptz;

update public.appointment_payments
set
  service_charge_rate_bps = 3000,
  service_charge_subunits = round(amount_subunits * 0.3)::integer,
  healer_share_subunits = amount_subunits - round(amount_subunits * 0.3)::integer,
  earnings_split_calculated_at = coalesce(captured_at, updated_at, now())
where status = 'captured'
  and (
    service_charge_subunits is null
    or healer_share_subunits is null
    or earnings_split_calculated_at is null
  );

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'appointment_payments_service_charge_rate_bps_check'
      and conrelid = 'public.appointment_payments'::regclass
  ) then
    alter table public.appointment_payments
      add constraint appointment_payments_service_charge_rate_bps_check
      check (service_charge_rate_bps >= 0 and service_charge_rate_bps <= 10000);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'appointment_payments_earnings_split_non_negative_check'
      and conrelid = 'public.appointment_payments'::regclass
  ) then
    alter table public.appointment_payments
      add constraint appointment_payments_earnings_split_non_negative_check
      check (
        (service_charge_subunits is null or service_charge_subunits >= 0)
        and (healer_share_subunits is null or healer_share_subunits >= 0)
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'appointment_payments_earnings_split_total_check'
      and conrelid = 'public.appointment_payments'::regclass
  ) then
    alter table public.appointment_payments
      add constraint appointment_payments_earnings_split_total_check
      check (
        service_charge_subunits is null
        or healer_share_subunits is null
        or service_charge_subunits + healer_share_subunits = amount_subunits
      );
  end if;
end $$;
