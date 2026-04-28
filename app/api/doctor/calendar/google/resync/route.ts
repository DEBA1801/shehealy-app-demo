import { NextRequest, NextResponse } from "next/server";

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from "@/src/features/doctor/lib/doctorAuth";
import { resyncDoctorGoogleCalendar } from "@/src/shared/lib/googleCalendarSync";

type ResyncResponse =
  | {
      success: true;
      result: Awaited<ReturnType<typeof resyncDoctorGoogleCalendar>>;
    }
  | {
      error: string;
    };

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
): Promise<NextResponse<ResyncResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const result = await resyncDoctorGoogleCalendar(user.id);
    return NextResponse.json({ success: true, result }, { status: 200 });
  } catch (error) {
    if (error instanceof DoctorAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    console.error("Unexpected error while resyncing Google Calendar.", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to resync Google Calendar.",
      },
      { status: 500 },
    );
  }
}
