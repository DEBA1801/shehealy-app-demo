export type AppointmentCancellationActor = "patient" | "doctor" | "admin";

type AppointmentCancellationNotificationInput = {
  consultationLabel: string;
  cancelledByRole: AppointmentCancellationActor | null | undefined;
};

type AppointmentCancellationEligibilityInput = {
  status: string;
  starts_at: string;
  healie_cancellation_requested_at: string | null | undefined;
};

type AppointmentCancellationStatusInput = {
  status: string;
  healie_cancellation_requested_at: string | null | undefined;
};

const CANCELLABLE_PATIENT_APPOINTMENT_STATUSES = new Set([
  "payment_pending",
  "requested",
  "confirmed",
]);

export function hasPendingHealieCancellationRequest(
  appointment: AppointmentCancellationStatusInput,
): boolean {
  return (
    CANCELLABLE_PATIENT_APPOINTMENT_STATUSES.has(appointment.status) &&
    Boolean(appointment.healie_cancellation_requested_at)
  );
}

export function canHealieRequestAppointmentCancellation(
  appointment: AppointmentCancellationEligibilityInput,
): boolean {
  if (hasPendingHealieCancellationRequest(appointment)) {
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

export function getHealieCancellationNotificationMessage(
  params: AppointmentCancellationNotificationInput,
): string {
  if (params.cancelledByRole === "doctor") {
    return `${params.consultationLabel} was cancelled by your healer.`;
  }

  return `${params.consultationLabel} has been cancelled.`;
}

export function getHealieAppointmentStatusMessage(
  appointment: AppointmentCancellationStatusInput,
): string | null {
  if (!hasPendingHealieCancellationRequest(appointment)) {
    return null;
  }

  return "Your cancellation request is with the admin team. Payment and refund handling will be reviewed before the appointment is cancelled.";
}
