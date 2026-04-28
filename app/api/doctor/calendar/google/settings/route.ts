import { NextRequest, NextResponse } from "next/server";

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from "@/src/features/doctor/lib/doctorAuth";
import {
  getDoctorGoogleCalendarConnectionStatus,
  updateDoctorGoogleCalendarSettings,
} from "@/src/shared/lib/googleCalendarSync";

type SettingsResponse =
  | {
      connection: Awaited<ReturnType<typeof getDoctorGoogleCalendarConnectionStatus>>;
    }
  | {
      error: string;
    };

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<SettingsResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const connection = await getDoctorGoogleCalendarConnectionStatus(user.id);
    return NextResponse.json({ connection }, { status: 200 });
  } catch (error) {
    if (error instanceof DoctorAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    console.error("Unexpected error while loading Google Calendar settings.", error);
    return NextResponse.json(
      { error: "Unable to load Google Calendar settings." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
): Promise<NextResponse<SettingsResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const body = (await request.json()) as {
      selected_calendar_id?: unknown;
      sync_enabled?: unknown;
    };
    const selectedCalendarId =
      typeof body.selected_calendar_id === "string" &&
      body.selected_calendar_id.trim()
        ? body.selected_calendar_id.trim()
        : null;
    const syncEnabled =
      typeof body.sync_enabled === "boolean" ? body.sync_enabled : false;
    const connection = await updateDoctorGoogleCalendarSettings({
      doctorUserId: user.id,
      selectedCalendarId,
      syncEnabled,
    });

    return NextResponse.json({ connection }, { status: 200 });
  } catch (error) {
    if (error instanceof DoctorAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    console.error("Unexpected error while saving Google Calendar settings.", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to save Google Calendar settings.",
      },
      { status: 500 },
    );
  }
}
