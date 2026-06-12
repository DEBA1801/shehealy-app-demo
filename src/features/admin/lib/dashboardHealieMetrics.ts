import { shouldIncludeAdminHealieRosterAccount } from './adminHealieRosterFilters.ts';

export type DashboardHealieProfileLookup = {
  user_id: string;
  created_at?: string | null;
};

export type DashboardHealieDirectoryEntry = {
  email: string | null;
  account_type?: string | null;
};

export function filterDashboardHealieProfiles(params: {
  patients: DashboardHealieProfileLookup[];
  userDirectory: ReadonlyMap<string, DashboardHealieDirectoryEntry>;
  doctorUserIds: ReadonlySet<string>;
  adminEmails: ReadonlySet<string>;
}): DashboardHealieProfileLookup[] {
  return params.patients.filter((profile) =>
    params.userDirectory.get(profile.user_id)?.account_type === 'patient' &&
    shouldIncludeAdminHealieRosterAccount({
      userId: profile.user_id,
      email: params.userDirectory.get(profile.user_id)?.email ?? null,
      doctorUserIds: params.doctorUserIds,
      adminEmails: params.adminEmails,
    })
  );
}

export function countDashboardHealiesCreatedInRange(
  patients: DashboardHealieProfileLookup[],
  range: { start: Date; end: Date }
): number {
  return patients.reduce((total, patient) => {
    if (!patient.created_at) {
      return total;
    }

    const createdAt = new Date(patient.created_at);

    if (!Number.isFinite(createdAt.getTime())) {
      return total;
    }

    if (createdAt < range.start || createdAt > range.end) {
      return total;
    }

    return total + 1;
  }, 0);
}
