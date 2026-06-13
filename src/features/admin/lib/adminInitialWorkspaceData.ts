import type { AdminAppointmentsResponse } from './adminAppointments.ts';
import type { AdminHealersResponse } from './adminHealers.ts';
import type { AdminHealiesResponse } from './adminHealies.ts';
import type { AdminUsersListResponse } from './adminUsers.ts';
import type {
  AdminHealerPayoutListResponse,
  AdminHealerPayoutListStatus,
} from './adminHealerPayouts.ts';
import type {
  AdminDashboardData,
  PaginatedSystemHealthIssueResponse,
} from './dashboard.ts';
import type { AdminWorkspaceRoute } from './adminWorkspaceRouting.ts';

export type AdminInitialWorkspaceData =
  | {
      workspace: 'dashboard';
      dashboard: AdminDashboardData | null;
      error: string | null;
    }
  | {
      workspace: 'healers';
      healers: Extract<AdminHealersResponse, { items: unknown[] }> | null;
      error: string | null;
    }
  | {
      workspace: 'healies';
      healies: Extract<AdminHealiesResponse, { items: unknown[] }> | null;
      error: string | null;
    }
  | {
      workspace: 'users';
      users: AdminUsersListResponse | null;
      error: string | null;
    }
  | {
      workspace: 'appointments';
      appointments: Extract<AdminAppointmentsResponse, { items: unknown[] }> | null;
      error: string | null;
    }
  | {
      workspace: 'payments';
      payments: AdminHealerPayoutListResponse | null;
      error: string | null;
    }
  | {
      workspace: 'system_health_issues';
      systemHealthIssues: PaginatedSystemHealthIssueResponse | null;
      error: string | null;
    };

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getIssuePage(nextPath: string): number {
  const queryIndex = nextPath.indexOf('?');

  if (queryIndex === -1) {
    return 1;
  }

  const searchParams = new URLSearchParams(nextPath.slice(queryIndex + 1));
  const page = Number(searchParams.get('page') ?? '1');
  return Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}

export async function loadAdminInitialWorkspaceData(
  route: AdminWorkspaceRoute
): Promise<AdminInitialWorkspaceData> {
  try {
    if (route.workspace === 'dashboard') {
      const { getAdminDashboardData } = await import('./dashboard.ts');
      return {
        workspace: 'dashboard',
        dashboard: await getAdminDashboardData({ period: 'today' }),
        error: null,
      };
    }

    if (route.workspace === 'healers') {
      const { listAdminHealerList } = await import('./adminPortal.ts');
      return {
        workspace: 'healers',
        healers: await listAdminHealerList({
          status: 'all',
          search: '',
          page: 1,
          limit: 12,
        }),
        error: null,
      };
    }

    if (route.workspace === 'healies') {
      const { listAdminHealieList } = await import('./adminHealiesData.ts');
      return {
        workspace: 'healies',
        healies: await listAdminHealieList({
          status: 'all',
          search: '',
          page: 1,
          limit: 20,
        }),
        error: null,
      };
    }

    if (route.workspace === 'users') {
      const { listAdminUsers } = await import('./adminUsersData.ts');
      return {
        workspace: 'users',
        users: await listAdminUsers({
          role: 'all',
          search: '',
          page: 1,
          limit: 20,
        }),
        error: null,
      };
    }

    if (route.workspace === 'appointments') {
      const { listAdminAppointments } = await import('./adminAppointmentsData.ts');
      return {
        workspace: 'appointments',
        appointments: await listAdminAppointments({
          status: 'all',
          page: 1,
          limit: 20,
        }),
        error: null,
      };
    }

    if (route.workspace === 'payments') {
      const { listAdminHealerPayouts } = await import('./adminHealerPayouts.ts');
      return {
        workspace: 'payments',
        payments: await listAdminHealerPayouts({
          status: 'all' as AdminHealerPayoutListStatus,
          healerUserId: null,
          from: null,
          to: null,
          page: 1,
          limit: 20,
        }),
        error: null,
      };
    }

    const { getAdminSystemHealthIssuesPage } = await import('./dashboard.ts');
    return {
      workspace: 'system_health_issues',
      systemHealthIssues: await getAdminSystemHealthIssuesPage({
        page: getIssuePage(route.nextPath),
        limit: 20,
      }),
      error: null,
    };
  } catch (error) {
    if (route.workspace === 'dashboard') {
      return {
        workspace: 'dashboard',
        dashboard: null,
        error: getErrorMessage(error, 'Failed to load the admin dashboard.'),
      };
    }

    if (route.workspace === 'healers') {
      return {
        workspace: 'healers',
        healers: null,
        error: getErrorMessage(error, 'Failed to load the admin healer directory.'),
      };
    }

    if (route.workspace === 'healies') {
      return {
        workspace: 'healies',
        healies: null,
        error: getErrorMessage(error, 'Failed to load the admin healie workspace.'),
      };
    }

    if (route.workspace === 'users') {
      return {
        workspace: 'users',
        users: null,
        error: getErrorMessage(error, 'Failed to load admin users.'),
      };
    }

    if (route.workspace === 'appointments') {
      return {
        workspace: 'appointments',
        appointments: null,
        error: getErrorMessage(error, 'Failed to load admin appointments.'),
      };
    }

    if (route.workspace === 'payments') {
      return {
        workspace: 'payments',
        payments: null,
        error: getErrorMessage(error, 'Failed to load admin payments.'),
      };
    }

    return {
      workspace: 'system_health_issues',
      systemHealthIssues: null,
      error: getErrorMessage(error, 'Failed to load system health issues.'),
    };
  }
}
