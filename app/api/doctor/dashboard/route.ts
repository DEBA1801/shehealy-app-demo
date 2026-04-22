import { NextRequest, NextResponse } from "next/server";

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from "@/src/features/doctor/lib/doctorAuth";
import { getDoctorDashboardData } from "@/src/features/doctor/lib/doctorPortal";
import { withRouteMonitoring } from "@/src/shared/lib/technicalMonitoring";

type DoctorDashboardResponse =
  | Awaited<ReturnType<typeof getDoctorDashboardData>>
  | { error: string };

export const GET = withRouteMonitoring(
  {
    routeKey: "doctor_dashboard",
    slowThresholdMs: 2500,
  },
  async (
    request: NextRequest,
  ): Promise<NextResponse<DoctorDashboardResponse>> => {
    try {
      const user = await requireAuthenticatedDoctorFromRequest(request);
      const dashboard = await getDoctorDashboardData(user.id);

      return NextResponse.json(dashboard, {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300",
        },
      });
    } catch (error) {
      console.error("Unexpected error while loading doctor dashboard:", error);

      if (error instanceof DoctorAuthError) {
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
          { error: "Timed out while loading the doctor dashboard." },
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
