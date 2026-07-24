import { NextRequest, NextResponse } from "next/server";

import { reconcileEivaSubscriptions } from "@/src/features/healie/lib/eivaSubscriptions";
import { dispatchPendingEmailNotifications } from "@/src/shared/lib/notifications";
import { getCronSecret } from "@/src/shared/lib/notifications/config";
import { recordOperationalAlert } from "@/src/shared/lib/operationalAlerts";
import { withRouteMonitoring } from "@/src/shared/lib/technicalMonitoring";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(request: NextRequest): boolean {
  const cronSecret = getCronSecret();
  return Boolean(
    cronSecret &&
      request.headers.get("authorization") === `Bearer ${cronSecret}`,
  );
}

async function runDailyMaintenance(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let subscriptions: Awaited<ReturnType<typeof reconcileEivaSubscriptions>> | null =
    null;
  let subscriptionError: string | null = null;

  try {
    subscriptions = await reconcileEivaSubscriptions();
    if (subscriptions.failed > 0) {
      subscriptionError = `${subscriptions.failed} EIVA subscription reconciliation operation(s) failed.`;
    }
  } catch (error) {
    subscriptionError =
      error instanceof Error ? error.message : "Subscription reconciliation failed.";
  }

  if (subscriptionError) {
    void recordOperationalAlert({
      category: "payment_webhook",
      fingerprint: "eiva_daily_reconciliation_failure",
      message: "Daily EIVA subscription reconciliation failed.",
      severity: "critical",
    });
  }

  try {
    const email = await dispatchPendingEmailNotifications();
    const success = subscriptionError === null;
    return NextResponse.json(
      { success, subscriptions, email, subscriptionError },
      { status: success ? 200 : 500 },
    );
  } catch (error) {
    const emailError =
      error instanceof Error ? error.message : "Email dispatch failed.";
    return NextResponse.json(
      {
        success: false,
        subscriptions,
        subscriptionError,
        emailError,
      },
      { status: 500 },
    );
  }
}

export const GET = withRouteMonitoring(
  { routeKey: "email_dispatch", slowThresholdMs: 8000 },
  runDailyMaintenance,
);
