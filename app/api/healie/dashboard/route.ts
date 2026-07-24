import { NextRequest, NextResponse } from 'next/server';

import {
  HealieAuthError,
  getHealieProfileByUserId,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/healie/lib/healieAuth';
import { getHealieDashboardData } from '@/src/features/healie/lib/healiePortal';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';

type HealieDashboardResponse =
  | Awaited<ReturnType<typeof getHealieDashboardData>>
  | { error: string };

export const GET = withRouteMonitoring(
  {
    routeKey: 'healie_dashboard',
    sampleRate: 1,
    slowThresholdMs: 2500,
  },
  async (request: NextRequest): Promise<NextResponse<HealieDashboardResponse>> => {
    try {
      const user = await requireAuthenticatedUserFromRequest(request);

      const [profile, dashboardData] = await Promise.all([
        getHealieProfileByUserId(user.id),
        getHealieDashboardData({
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
      console.error('Unexpected error while loading the healie dashboard:', error);

      if (error instanceof HealieAuthError) {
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
          { error: 'Timed out while loading your healie dashboard.' },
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
