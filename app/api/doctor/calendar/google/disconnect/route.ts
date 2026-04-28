import { NextRequest, NextResponse } from "next/server";

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from "@/src/features/doctor/lib/doctorAuth";
import { disconnectDoctorGoogleCalendar } from "@/src/shared/lib/googleCalendarSync";

type DisconnectResponse =
  | {
      connection: Awaited<ReturnType<typeof disconnectDoctorGoogleCalendar>>;
    }
  | {
      error: string;
    };

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
): Promise<NextResponse<DisconnectResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const connection = await disconnectDoctorGoogleCalendar(user.id);
    return NextResponse.json({ connection }, { status: 200 });
  } catch (error) {
    if (error instanceof DoctorAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    console.error("Unexpected error while disconnecting Google Calendar.", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to disconnect Google Calendar.",
      },
      { status: 500 },
    );
  }
}
