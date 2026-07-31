import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';

import { getAppointmentRescheduleErrorMessage } from './appointmentReschedulingCore';

export { canRescheduleAppointment } from './appointmentReschedulingCore';

export type AppointmentRescheduleResult = {
  previousSlotId: string | null;
  nextSlotId: string;
  previousStartsAt: string;
  previousEndsAt: string | null;
  nextStartsAt: string;
  nextEndsAt: string;
};

type AppointmentRescheduleRpcRow = {
  previous_slot_id: string | null;
  next_slot_id: string;
  previous_starts_at: string;
  previous_ends_at: string | null;
  next_starts_at: string;
  next_ends_at: string;
};

export async function rescheduleAppointmentSlot(params: {
  appointmentId: string;
  healerUserId: string;
  startsAt: string;
  endsAt: string;
}): Promise<AppointmentRescheduleResult> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer.rpc('reschedule_appointment_slot', {
        p_appointment_id: params.appointmentId,
        p_healer_user_id: params.healerUserId,
        p_starts_at: params.startsAt,
        p_ends_at: params.endsAt,
      }))(),
    8000,
  );

  if (error) {
    throw new Error(getAppointmentRescheduleErrorMessage(error));
  }

  const row = (data as AppointmentRescheduleRpcRow[] | null)?.[0];

  if (!row) {
    throw new Error('Failed to load the rescheduled appointment.');
  }

  return {
    previousSlotId: row.previous_slot_id,
    nextSlotId: row.next_slot_id,
    previousStartsAt: row.previous_starts_at,
    previousEndsAt: row.previous_ends_at,
    nextStartsAt: row.next_starts_at,
    nextEndsAt: row.next_ends_at,
  };
}
