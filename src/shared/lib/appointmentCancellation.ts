export type AppointmentCancellationActor = "patient" | "doctor" | "admin";

type AppointmentCancellationNotificationInput = {
  consultationLabel: string;
  cancelledByRole: AppointmentCancellationActor | null | undefined;
};

type AppointmentCancellationEligibilityInput = {
  status: string;
  starts_at: string;
  patient_cancellation_requested_at: string | null | undefined;
};

type AppointmentCancellationStatusInput = {
  status: string;
  patient_cancellation_requested_at: string | null | undefined;
};

const CANCELLABLE_PATIENT_APPOINTMENT_STATUSES = new Set([
  "payment_pending",
  "requested",
  "confirmed",
]);

export function hasPendingPatientCancellationRequest(
  appointment: AppointmentCancellationStatusInput,
): boolean {
  return (
    CANCELLABLE_PATIENT_APPOINTMENT_STATUSES.has(appointment.status) &&
    Boolean(appointment.patient_cancellation_requested_at)
  );
}

export function canPatientRequestAppointmentCancellation(
  appointment: AppointmentCancellationEligibilityInput,
): boolean {
  if (hasPendingPatientCancellationRequest(appointment)) {
    return false;
  }

  if (!CANCELLABLE_PATIENT_APPOINTMENT_STATUSES.has(appointment.status)) {
    return false;
  }

  const startsAt = new Date(appointment.starts_at).getTime();

  if (Number.isNaN(startsAt)) {
    return false;
  }

  return startsAt > Date.now();
}

export function getPatientCancellationNotificationMessage(
  params: AppointmentCancellationNotificationInput,
): string {
  if (params.cancelledByRole === "doctor") {
    return `${params.consultationLabel} was cancelled by your doctor.`;
  }

  return `${params.consultationLabel} has been cancelled.`;
}

export function getPatientAppointmentStatusMessage(
  appointment: AppointmentCancellationStatusInput,
): string | null {
  if (!hasPendingPatientCancellationRequest(appointment)) {
    return null;
  }

  return "Your cancellation request is with the admin team. Payment and refund handling will be reviewed before the appointment is cancelled.";
}
