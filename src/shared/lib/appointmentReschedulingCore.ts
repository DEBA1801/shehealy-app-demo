export function canRescheduleAppointment(appointment: {
  starts_at: string;
  status: string;
}, now = Date.now()): boolean {
  const startsAt = Date.parse(appointment.starts_at);

  return (
    (appointment.status === 'requested' || appointment.status === 'confirmed') &&
    Number.isFinite(startsAt) &&
    startsAt > now
  );
}

type AppointmentRescheduleRpcError = {
  code?: string | null;
  message?: string | null;
};

export const APPOINTMENT_RESCHEDULE_CONFLICT_MESSAGE =
  'The selected time conflicts with another appointment for this healie. Please choose a different time.';

export function getAppointmentRescheduleErrorMessage(
  error: AppointmentRescheduleRpcError | null,
): string {
  if (
    error?.code === '23P01' ||
    error?.message?.includes(
      'appointments_healie_user_id_appointment_range_excl',
    )
  ) {
    return APPOINTMENT_RESCHEDULE_CONFLICT_MESSAGE;
  }

  return error?.message || 'Failed to reschedule the appointment.';
}
