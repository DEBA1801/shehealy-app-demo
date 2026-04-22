export function parseAdminRosterEmailBlocklist(
  value: string | null | undefined
): Set<string> {
  return new Set(
    (value ?? '')
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function shouldIncludeAdminPatientRosterAccount(params: {
  userId: string;
  email: string | null;
  doctorUserIds: ReadonlySet<string>;
  adminEmails: ReadonlySet<string>;
}): boolean {
  if (params.doctorUserIds.has(params.userId)) {
    return false;
  }

  const normalizedEmail = params.email?.trim().toLowerCase() ?? null;

  if (normalizedEmail && params.adminEmails.has(normalizedEmail)) {
    return false;
  }

  return true;
}
