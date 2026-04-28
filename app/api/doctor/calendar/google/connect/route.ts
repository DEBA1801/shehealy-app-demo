import { NextRequest, NextResponse } from "next/server";

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from "@/src/features/doctor/lib/doctorAuth";
import { createGoogleCalendarConnectUrl } from "@/src/shared/lib/googleCalendarSync";

type ConnectResponse =
  | {
      auth_url: string;
    }
  | {
      error: string;
    };

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<ConnectResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const returnPath =
      request.nextUrl.searchParams.get("returnPath") || "/doctor/profile";

    return NextResponse.json(
      {
        auth_url: createGoogleCalendarConnectUrl({
          doctorUserId: user.id,
          returnPath,
        }),
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof DoctorAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    console.error("Unexpected error while starting Google Calendar OAuth.", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to connect Google Calendar.",
      },
      { status: 500 },
    );
  }
}
