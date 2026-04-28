import { NextRequest, NextResponse } from "next/server";

import { completeGoogleCalendarOAuthCallback } from "@/src/shared/lib/googleCalendarSync";
import { getAppBaseUrl } from "@/src/shared/lib/notifications/config";

export const dynamic = "force-dynamic";

function buildRedirectUrl(path: string, params: Record<string, string>): URL {
  const baseUrl = getAppBaseUrl();
  const url = new URL(path, baseUrl);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  return url;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const oauthError = request.nextUrl.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      buildRedirectUrl("/doctor/profile", {
        calendar: "error",
        reason: "Google Calendar authorization was cancelled.",
      }),
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(
      buildRedirectUrl("/doctor/profile", {
        calendar: "error",
        reason: "Google Calendar authorization response was incomplete.",
      }),
    );
  }

  try {
    const result = await completeGoogleCalendarOAuthCallback({ code, state });
    return NextResponse.redirect(
      buildRedirectUrl(result.returnPath, {
        calendar: "connected",
      }),
    );
  } catch (error) {
    console.error(
      "Unexpected error while completing Google Calendar OAuth.",
      error,
    );
    return NextResponse.redirect(
      buildRedirectUrl("/doctor/profile", {
        calendar: "error",
        reason:
          error instanceof Error
            ? error.message
            : "Unable to complete Google Calendar connection.",
      }),
    );
  }
}
