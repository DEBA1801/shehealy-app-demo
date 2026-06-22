import { NextRequest, NextResponse } from "next/server";

import {
  dispatchPendingGoogleCalendarSyncJobs,
  getGoogleCalendarSyncSecret,
} from "@/src/shared/lib/googleCalendarSync";
import { getCronSecret } from "@/src/shared/lib/notifications/config";
import { withRouteMonitoring } from "@/src/shared/lib/technicalMonitoring";
import { recordOperationalAlert } from "@/src/shared/lib/operationalAlerts";

export const dynamic = "force-dynamic";

type DispatchResponse =
  | {
      success: true;
      result: Awaited<ReturnType<typeof dispatchPendingGoogleCalendarSyncJobs>>;
    }
  | {
      success: false;
      error: string;
    };

function getBearerToken(request: NextRequest): string | null {
  const authorization = request.headers.get("authorization");
  return authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : null;
}

function isAuthorized(request: NextRequest): boolean {
  const token = getBearerToken(request);
  const allowedSecrets = [getGoogleCalendarSyncSecret(), getCronSecret()].filter(
    (secret): secret is string => Boolean(secret),
  );

  return token !== null && allowedSecrets.includes(token);
}

function parseBatchSize(request: NextRequest): number | undefined {
  const value = request.nextUrl.searchParams.get("batch");

  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

async function dispatchGoogleCalendarQueue(
  request: NextRequest,
): Promise<NextResponse<DispatchResponse>> {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized." },
      { status: 401 },
    );
  }

  try {
    const result = await dispatchPendingGoogleCalendarSyncJobs({
      batchSize: parseBatchSize(request),
    });

    return NextResponse.json({ success: true, result }, { status: 200 });
  } catch (error) {
    console.error("Unexpected error while dispatching Google Calendar sync jobs.", error);
    void recordOperationalAlert({
      category: "google_calendar_dispatch",
      fingerprint: "dispatch_failure",
      message: "Google Calendar sync dispatch failed.",
      severity: "warning",
    });
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to dispatch Google Calendar sync jobs.",
      },
      { status: 500 },
    );
  }
}

export const GET = withRouteMonitoring(
  {
    routeKey: "google_calendar_dispatch",
    slowThresholdMs: 4000,
  },
  async (request: NextRequest): Promise<NextResponse<DispatchResponse>> =>
    dispatchGoogleCalendarQueue(request),
);

export const POST = withRouteMonitoring(
  {
    routeKey: "google_calendar_dispatch",
    slowThresholdMs: 4000,
  },
  async (request: NextRequest): Promise<NextResponse<DispatchResponse>> =>
    dispatchGoogleCalendarQueue(request),
);
