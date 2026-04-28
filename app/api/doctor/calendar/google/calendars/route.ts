import { NextRequest, NextResponse } from "next/server";

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from "@/src/features/doctor/lib/doctorAuth";
import { listDoctorGoogleCalendars } from "@/src/shared/lib/googleCalendarSync";

type CalendarsResponse =
  | Awaited<ReturnType<typeof listDoctorGoogleCalendars>>
  | {
      error: string;
    };

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<CalendarsResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const result = await listDoctorGoogleCalendars(user.id);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof DoctorAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    console.error("Unexpected error while loading Google calendars.", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load Google calendars.",
      },
      { status: 500 },
    );
  }
}
