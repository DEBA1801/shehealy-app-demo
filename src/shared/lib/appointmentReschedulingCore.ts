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
