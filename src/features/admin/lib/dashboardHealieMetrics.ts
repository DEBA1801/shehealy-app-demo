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
  healies: DashboardHealieProfileLookup[];
  userDirectory: ReadonlyMap<string, DashboardHealieDirectoryEntry>;
  healerUserIds: ReadonlySet<string>;
  adminEmails: ReadonlySet<string>;
}): DashboardHealieProfileLookup[] {
  return params.healies.filter((profile) =>
    params.userDirectory.get(profile.user_id)?.account_type === 'healie' &&
    shouldIncludeAdminHealieRosterAccount({
      userId: profile.user_id,
      email: params.userDirectory.get(profile.user_id)?.email ?? null,
      healerUserIds: params.healerUserIds,
      adminEmails: params.adminEmails,
    })
  );
}

export function countDashboardHealiesCreatedInRange(
  healies: DashboardHealieProfileLookup[],
  range: { start: Date; end: Date }
): number {
  return healies.reduce((total, healie) => {
    if (!healie.created_at) {
      return total;
    }

    const createdAt = new Date(healie.created_at);

    if (!Number.isFinite(createdAt.getTime())) {
      return total;
    }

    if (createdAt < range.start || createdAt > range.end) {
      return total;
    }

    return total + 1;
  }, 0);
}
