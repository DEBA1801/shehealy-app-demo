import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  getPatientProfileByUserId,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import { getPatientDashboardData } from '@/src/features/patient/lib/patientPortal';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';

type PatientDashboardResponse =
  | Awaited<ReturnType<typeof getPatientDashboardData>>
  | { error: string };

export const GET = withRouteMonitoring(
  {
    routeKey: 'patient_dashboard',
    slowThresholdMs: 2500,
  },
  async (request: NextRequest): Promise<NextResponse<PatientDashboardResponse>> => {
    try {
      const user = await requireAuthenticatedUserFromRequest(request);

      const [profile, dashboardData] = await Promise.all([
        getPatientProfileByUserId(user.id),
        getPatientDashboardData({
          userId: user.id,
          email: user.email ?? null,
          fullName:
            typeof user.user_metadata?.full_name === 'string'
              ? user.user_metadata.full_name
              : null,
          profileComplete: false, // Will be overwritten below
        }),
      ]);

      const dashboard = {
        ...dashboardData,
        profile_complete: Boolean(profile),
      };

      return NextResponse.json(dashboard, { status: 200 });
    } catch (error) {
      console.error('Unexpected error while loading the patient dashboard:', error);

      if (error instanceof PatientAuthError) {
        return NextResponse.json(
          { error: error.message },
          { status: error.statusCode }
        );
      }

      if (
        error instanceof Error &&
        error.message === 'Supabase request timed out.'
      ) {
        return NextResponse.json(
          { error: 'Timed out while loading your patient dashboard.' },
          { status: 504 }
        );
      }

      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : 'Internal server error.',
        },
        { status: 500 }
      );
    }
  }
);
