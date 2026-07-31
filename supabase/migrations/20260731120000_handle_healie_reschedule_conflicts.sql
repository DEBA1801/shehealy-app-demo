create or replace function public.reschedule_appointment_slot(
  p_appointment_id uuid,
  p_healer_user_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns table (
  previous_slot_id uuid,
  next_slot_id uuid,
  previous_starts_at timestamptz,
  previous_ends_at timestamptz,
  next_starts_at timestamptz,
  next_ends_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  appointment_record public.appointments%rowtype;
  current_slot public.healer_availability_slots%rowtype;
  created_slot public.healer_availability_slots%rowtype;
begin
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then
    raise exception 'Please choose a valid future start and end time.';
  end if;

  if p_starts_at <= timezone('utc', now()) then
    raise exception 'Appointments can only be rescheduled to a future time.';
  end if;

  -- Serialize changes to the healer's schedule while the slot is moved.
  perform pg_advisory_xact_lock(hashtextextended(p_healer_user_id::text, 0));

  select *
  into appointment_record
  from public.appointments
  where id = p_appointment_id
    and healer_user_id = p_healer_user_id
  for update;

  if not found then
    raise exception 'appointment_id was not found.';
  end if;

  -- Also serialize reschedules for this healie so two concurrent moves cannot
  -- both pass the conflict check before either appointment is updated.
  perform pg_advisory_xact_lock(
    hashtextextended('healie:' || appointment_record.healie_user_id::text, 0)
  );

  if appointment_record.status::text not in ('requested', 'confirmed')
    or appointment_record.starts_at <= timezone('utc', now()) then
    raise exception 'Only future requested or confirmed appointments can be rescheduled.';
  end if;

  if exists (
    select 1
    from public.appointment_cancellation_requests request
    where request.appointment_id = appointment_record.id
      and request.status = 'pending_review'
  ) then
    raise exception 'Resolve the pending cancellation request before rescheduling this appointment.';
  end if;

  if appointment_record.starts_at = p_starts_at
    and appointment_record.ends_at = p_ends_at then
    return query select
      appointment_record.slot_id,
      appointment_record.slot_id,
      appointment_record.starts_at,
      appointment_record.ends_at,
      appointment_record.starts_at,
      appointment_record.ends_at;
    return;
  end if;

  if exists (
    select 1
    from public.appointments other_appointment
    where other_appointment.healie_user_id = appointment_record.healie_user_id
      and other_appointment.id <> appointment_record.id
      and other_appointment.status::text in ('payment_pending', 'requested', 'confirmed')
      and other_appointment.starts_at < p_ends_at
      and other_appointment.ends_at > p_starts_at
  ) then
    raise exception 'The selected time conflicts with another appointment for this healie. Please choose a different time.';
  end if;

  if exists (
    select 1
    from public.healer_availability_slots slot
    where slot.healer_user_id = p_healer_user_id
      and slot.status = 'booked'
      and slot.id is distinct from appointment_record.slot_id
      and slot.starts_at < p_ends_at
      and slot.ends_at > p_starts_at
  ) then
    raise exception 'The selected time overlaps with another booked appointment.';
  end if;

  if appointment_record.slot_id is not null then
    select *
    into current_slot
    from public.healer_availability_slots
    where id = appointment_record.slot_id
      and healer_user_id = p_healer_user_id
    for update;
  end if;

  delete from public.healer_availability_slots slot
  where slot.healer_user_id = p_healer_user_id
    and slot.id is distinct from appointment_record.slot_id
    and slot.status <> 'booked'
    and slot.starts_at < p_ends_at
    and slot.ends_at > p_starts_at;

  if current_slot.id is not null then
    update public.healer_availability_slots
    set status = 'available'
    where id = current_slot.id;
  end if;

  insert into public.healer_availability_slots (
    healer_user_id,
    starts_at,
    ends_at,
    mode,
    status,
    location_label,
    meeting_provider,
    metadata
  )
  values (
    p_healer_user_id,
    p_starts_at,
    p_ends_at,
    appointment_record.mode,
    'booked',
    coalesce(nullif(btrim(current_slot.location_label), ''), 'Online'),
    nullif(btrim(current_slot.meeting_provider), ''),
    '{}'::jsonb
  )
  returning * into created_slot;

  begin
    update public.appointments
    set slot_id = created_slot.id,
        starts_at = created_slot.starts_at,
        ends_at = created_slot.ends_at,
        mode = created_slot.mode,
        updated_at = timezone('utc', now())
    where id = appointment_record.id;
  exception
    when exclusion_violation then
      -- Keep database constraint details out of the healer portal. The
      -- exception rolls the entire slot swap back atomically.
      raise exception 'The selected time conflicts with another appointment for this healie. Please choose a different time.';
  end;

  return query select
    appointment_record.slot_id,
    created_slot.id,
    appointment_record.starts_at,
    appointment_record.ends_at,
    created_slot.starts_at,
    created_slot.ends_at;
end;
$$;

revoke all on function public.reschedule_appointment_slot(uuid, uuid, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.reschedule_appointment_slot(uuid, uuid, timestamptz, timestamptz)
  to service_role;
