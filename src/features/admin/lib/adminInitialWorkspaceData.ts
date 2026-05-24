import type { AdminAppointmentsResponse } from './adminAppointments.ts';
import type { AdminDoctorsResponse } from './adminDoctors.ts';
import type { AdminPatientsResponse } from './adminPatients.ts';
import type { AdminUsersListResponse } from './adminUsers.ts';
import type {
  AdminDoctorPayoutListResponse,
  AdminDoctorPayoutListStatus,
} from './adminDoctorPayouts.ts';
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
      workspace: 'doctors';
      doctors: Extract<AdminDoctorsResponse, { items: unknown[] }> | null;
      error: string | null;
    }
  | {
      workspace: 'patients';
      patients: Extract<AdminPatientsResponse, { items: unknown[] }> | null;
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
      payments: AdminDoctorPayoutListResponse | null;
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

    if (route.workspace === 'doctors') {
      const { listAdminDoctorList } = await import('./adminPortal.ts');
      return {
        workspace: 'doctors',
        doctors: await listAdminDoctorList({
          status: 'all',
          search: '',
          page: 1,
          limit: 12,
        }),
        error: null,
      };
    }

    if (route.workspace === 'patients') {
      const { listAdminPatientList } = await import('./adminPatientsData.ts');
      return {
        workspace: 'patients',
        patients: await listAdminPatientList({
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
      const { listAdminDoctorPayouts } = await import('./adminDoctorPayouts.ts');
      return {
        workspace: 'payments',
        payments: await listAdminDoctorPayouts({
          status: 'all' as AdminDoctorPayoutListStatus,
          doctorUserId: null,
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

    if (route.workspace === 'doctors') {
      return {
        workspace: 'doctors',
        doctors: null,
        error: getErrorMessage(error, 'Failed to load the admin doctor directory.'),
      };
    }

    if (route.workspace === 'patients') {
      return {
        workspace: 'patients',
        patients: null,
        error: getErrorMessage(error, 'Failed to load the admin patient workspace.'),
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
