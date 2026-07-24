import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  getAdminDashboardData,
  type AdminDashboardData,
  type DashboardPeriodType,
} from '@/src/features/admin/lib/dashboard';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';

type AdminDashboardResponse = AdminDashboardData | { error: string };

function isDashboardPeriodType(value: string | null): value is DashboardPeriodType {
  return (
    value === 'today' ||
    value === '7days' ||
    value === '30days' ||
    value === '90days' ||
    value === 'custom'
  );
}

export const GET = withRouteMonitoring(
  {
    routeKey: 'admin_dashboard',
    sampleRate: 1,
    slowThresholdMs: 3000,
  },
  async (request: NextRequest): Promise<NextResponse<AdminDashboardResponse>> => {
    try {
      await requireAdminUserFromRequest(request);

      const periodParam = request.nextUrl.searchParams.get('period');
      const period = isDashboardPeriodType(periodParam) ? periodParam : 'today';
      const customStart = request.nextUrl.searchParams.get('start');
      const customEnd = request.nextUrl.searchParams.get('end');

      const dashboard = await getAdminDashboardData({
        period,
        customDateRange:
          customStart && customEnd
            ? {
                start: customStart,
                end: customEnd,
              }
            : undefined,
      });

      return NextResponse.json(dashboard, { status: 200 });
    } catch (error) {
      console.error('Unexpected error while loading the admin dashboard:', error);

      if (error instanceof AdminAuthError) {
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
          { error: 'Timed out while loading the admin dashboard.' },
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
