import { shouldIncludeAdminPatientRosterAccount } from './adminPatientRosterFilters.ts';

export type DashboardPatientProfileLookup = {
  user_id: string;
  created_at?: string | null;
};

export type DashboardPatientDirectoryEntry = {
  email: string | null;
  account_type?: string | null;
};

export function filterDashboardPatientProfiles(params: {
  patients: DashboardPatientProfileLookup[];
  userDirectory: ReadonlyMap<string, DashboardPatientDirectoryEntry>;
  doctorUserIds: ReadonlySet<string>;
  adminEmails: ReadonlySet<string>;
}): DashboardPatientProfileLookup[] {
  return params.patients.filter((profile) =>
    params.userDirectory.get(profile.user_id)?.account_type === 'patient' &&
    shouldIncludeAdminPatientRosterAccount({
      userId: profile.user_id,
      email: params.userDirectory.get(profile.user_id)?.email ?? null,
      doctorUserIds: params.doctorUserIds,
      adminEmails: params.adminEmails,
    })
  );
}

export function countDashboardPatientsCreatedInRange(
  patients: DashboardPatientProfileLookup[],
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
