-- Drop the outdated triggers and functions that reference doctor_user_id
drop trigger if exists appointments_sync_assignment on public.appointments;
drop trigger if exists sync_doctor_patient_assignment_from_appointment on public.appointments;

drop trigger if exists appointments_validate_slot on public.appointments;
drop trigger if exists validate_appointment_slot on public.appointments;

drop function if exists public.sync_doctor_patient_assignment_from_appointment() cascade;
drop function if exists public.validate_appointment_slot() cascade;
drop function if exists public.can_access_patient(uuid) cascade;

-- Recreate validate_appointment_slot using healer terminology
create or replace function public.validate_appointment_slot()
returns trigger
language plpgsql
security definer
as $$
declare
  slot_record public.healer_availability_slots%rowtype;
begin
  if new.slot_id is null then
    return new;
  end if;

  select *
  into slot_record
  from public.healer_availability_slots
  where id = new.slot_id;

  if not found then
    raise exception 'Selected availability slot does not exist';
  end if;

  if slot_record.healer_user_id <> new.healer_user_id then
    raise exception 'Appointment healer must match the selected availability slot healer';
  end if;

  if slot_record.status in ('blocked', 'cancelled') then
    raise exception 'Selected availability slot is not bookable';
  end if;

  if new.starts_at < slot_record.starts_at or new.ends_at > slot_record.ends_at then
    raise exception 'Appointment time must fall within the selected availability slot';
  end if;

  new.mode = slot_record.mode;
  return new;
end;
$$;

create trigger appointments_validate_slot
  before insert or update on public.appointments
  for each row
  execute function public.validate_appointment_slot();

-- Recreate sync care status using healer terminology
create or replace function public.sync_healer_healie_care_status_from_appointment()
returns trigger
language plpgsql
security definer
as $$
begin
  if tg_op = 'DELETE' then
    return old;
  end if;

  if new.status in ('requested', 'confirmed', 'completed') then
    insert into public.healer_healie_care_statuses (
      healer_user_id,
      healie_user_id,
      latest_appointment_id,
      care_status
    )
    values (
      new.healer_user_id,
      new.healie_user_id,
      new.id,
      'new_healie'
    )
    on conflict (healer_user_id, healie_user_id) do update
    set latest_appointment_id = new.id,
        updated_at = timezone('utc', now());
  end if;

  return new;
end;
$$;

create trigger appointments_sync_care_status
  after insert or update on public.appointments
  for each row
  execute function public.sync_healer_healie_care_status_from_appointment();

-- Recreate can_access_healie (replacing can_access_patient)
create or replace function public.can_access_healie(target_healie_user_id uuid)
returns boolean
language sql
security definer
as $$
  select
    target_healie_user_id = auth.uid()
    or public.current_user_is_admin()
    or exists (
      select 1
      from public.healer_healie_care_statuses hhcs
      where hhcs.healer_user_id = auth.uid()
        and hhcs.healie_user_id = target_healie_user_id
    );
$$;
