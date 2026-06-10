export function hasInitialDashboardData(input: {
  healer: { authenticated: true; profile_complete: boolean } | null;
  dashboard: Record<string, unknown> | null;
}): boolean {
  return Boolean(input.healer?.authenticated && input.dashboard);
}

export function hasInitialAppointmentsData(
  input: { healer_name: string; appointments: unknown[] } | null
): boolean {
  return Boolean(
    input && typeof input.healer_name === 'string' && Array.isArray(input.appointments)
  );
}

export function hasInitialPatientsData(input: unknown[] | null): boolean {
  return Array.isArray(input);
}

export function hasInitialAvailabilityData(
  input: { slots: unknown[]; recurring_rule: unknown | null } | null
): boolean {
  return Boolean(input && Array.isArray(input.slots) && 'recurring_rule' in input);
}

export function hasInitialConsultationDetailData(
  input: { appointment?: { id?: unknown }; prescription_history?: unknown[] } | null
): boolean {
  return Boolean(
    input &&
      typeof input.appointment?.id === 'string' &&
      Array.isArray(input.prescription_history)
  );
}

export function hasInitialNotificationsData(input: unknown[] | null): boolean {
  return Array.isArray(input);
}

export function hasInitialPatientProfileData(
  input: {
    patient?: { user_id?: unknown };
    consultations?: unknown[];
    prescription_history?: unknown[];
  } | null
): boolean {
  return Boolean(
    input &&
      typeof input.patient?.user_id === 'string' &&
      Array.isArray(input.consultations) &&
      Array.isArray(input.prescription_history)
  );
}
