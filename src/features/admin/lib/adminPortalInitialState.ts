export function hasInitialAdminDashboard(input: unknown): boolean {
  return Boolean(
    input &&
      typeof input === 'object' &&
      'period' in input &&
      'generatedAt' in input &&
      'metrics' in input &&
      Array.isArray((input as { appointments?: unknown }).appointments) &&
      Array.isArray((input as { topDoctors?: unknown }).topDoctors) &&
      Array.isArray((input as { activityLog?: unknown }).activityLog) &&
      Array.isArray((input as { statusItems?: unknown }).statusItems) &&
      Array.isArray((input as { consultationTrend?: unknown }).consultationTrend) &&
      Array.isArray((input as { revenueTrend?: unknown }).revenueTrend) &&
      'systemHealth' in input
  );
}

function hasInitialRoster(input: unknown, options?: { requireSearch?: boolean }): boolean {
  return Boolean(
    input &&
      typeof input === 'object' &&
      Array.isArray((input as { items?: unknown }).items) &&
      typeof (input as { page?: unknown }).page === 'number' &&
      typeof (input as { limit?: unknown }).limit === 'number' &&
      typeof (input as { total?: unknown }).total === 'number' &&
      typeof (input as { has_more?: unknown }).has_more === 'boolean' &&
      'summary' in input &&
      'status' in input &&
      (!options?.requireSearch || typeof (input as { search?: unknown }).search === 'string')
  );
}

export function hasInitialAdminDoctorRoster(input: unknown): boolean {
  return hasInitialRoster(input, { requireSearch: true });
}

export function hasInitialAdminPatientRoster(input: unknown): boolean {
  return hasInitialRoster(input, { requireSearch: true });
}

export function hasInitialAdminAppointmentRoster(input: unknown): boolean {
  return hasInitialRoster(input);
}

export function hasInitialAdminSystemHealthIssues(input: unknown): boolean {
  return Boolean(
    input &&
      typeof input === 'object' &&
      typeof (input as { page?: unknown }).page === 'number' &&
      typeof (input as { limit?: unknown }).limit === 'number' &&
      typeof (input as { hasMore?: unknown }).hasMore === 'boolean' &&
      Array.isArray((input as { issues?: unknown }).issues)
  );
}
