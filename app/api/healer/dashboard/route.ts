import { NextRequest, NextResponse } from "next/server";

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from "@/src/features/healer/lib/healerAuth";
import { getHealerDashboardData } from "@/src/features/healer/lib/healerPortal";
import { withRouteMonitoring } from "@/src/shared/lib/technicalMonitoring";

type HealerDashboardResponse =
  | Awaited<ReturnType<typeof getHealerDashboardData>>
  | { error: string };

export const GET = withRouteMonitoring(
  {
    routeKey: "healer_dashboard",
    sampleRate: 1,
    slowThresholdMs: 2500,
  },
  async (
    request: NextRequest,
  ): Promise<NextResponse<HealerDashboardResponse>> => {
    try {
      const user = await requireAuthenticatedHealerFromRequest(request);
      const dashboard = await getHealerDashboardData(user.id);

          return NextResponse.json(dashboard, {
            status: 200,
            headers: {
              "Cache-Control": "private, no-store",
              Vary: "Authorization",
            },
          });
    } catch (error) {
      console.error("Unexpected error while loading healer dashboard:", error);

      if (error instanceof HealerAuthError) {
        return NextResponse.json(
          { error: error.message },
          { status: error.statusCode },
        );
      }

      if (
        error instanceof Error &&
        error.message === "Supabase request timed out."
      ) {
        return NextResponse.json(
          { error: "Timed out while loading the healer dashboard." },
          { status: 504 },
        );
      }

      return NextResponse.json(
        {
          error:
            error instanceof Error ? error.message : "Internal server error.",
        },
        { status: 500 },
      );
    }
  }
);
