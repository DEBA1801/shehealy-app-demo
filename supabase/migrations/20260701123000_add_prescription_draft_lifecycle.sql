alter table public.healer_consultation_notes
  add column if not exists prescription_status text not null default 'draft',
  add column if not exists finalized_at timestamptz,
  add column if not exists prescription_sent_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'healer_consultation_notes_prescription_status_check'
      and conrelid = 'public.healer_consultation_notes'::regclass
  ) then
    alter table public.healer_consultation_notes
      add constraint healer_consultation_notes_prescription_status_check
      check (prescription_status in ('draft', 'finalized'));
  end if;
end
$$;

update public.healer_consultation_notes notes
set
  prescription_status = 'finalized',
  finalized_at = coalesce(notes.finalized_at, notes.updated_at)
from public.appointments appointments
where notes.appointment_id = appointments.id
  and appointments.status = 'completed'
  and notes.prescription_status = 'draft'
  and (
    nullif(trim(coalesce(notes.note_text, '')), '') is not null
    or nullif(trim(coalesce(notes.prescription_text, '')), '') is not null
    or nullif(trim(coalesce(notes.follow_up_plan, '')), '') is not null
    or nullif(trim(coalesce(notes.presenting_concern, '')), '') is not null
    or nullif(trim(coalesce(notes.clinical_observations, '')), '') is not null
    or nullif(trim(coalesce(notes.care_plan, '')), '') is not null
    or notes.follow_up_at is not null
  );

do $$
begin
  if to_regclass('public.email_notifications') is not null then
    update public.healer_consultation_notes notes
    set prescription_sent_at = coalesce(notes.prescription_sent_at, latest.sent_at, latest.created_at)
    from (
      select distinct on ((payload ->> 'appointment_id'))
        payload ->> 'appointment_id' as appointment_id,
        sent_at,
        created_at
      from public.email_notifications
      where template_key = 'healie_prescription_pdf'
        and payload ? 'appointment_id'
        and coalesce(queue_status, status, '') not in ('cancelled', 'failed')
      order by (payload ->> 'appointment_id'), coalesce(sent_at, created_at) desc
    ) latest
    where notes.appointment_id::text = latest.appointment_id
      and notes.prescription_status = 'finalized';
  end if;
end
$$;
