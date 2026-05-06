export type PatientDashboardLoadOptions = {
  normalizeStatuses?: boolean;
};

export function shouldNormalizePatientDashboardStatuses(
  options: PatientDashboardLoadOptions = {}
): boolean {
  return options.normalizeStatuses !== false;
}
