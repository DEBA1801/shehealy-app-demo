import { NextRequest, NextResponse } from "next/server";

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from "@/src/features/healer/lib/healerAuth";
import { listHealerGoogleCalendars } from "@/src/shared/lib/googleCalendarSync";

type CalendarsResponse =
  | Awaited<ReturnType<typeof listHealerGoogleCalendars>>
  | {
      error: string;
    };

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<CalendarsResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const result = await listHealerGoogleCalendars(user.id);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof HealerAuthError) {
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
