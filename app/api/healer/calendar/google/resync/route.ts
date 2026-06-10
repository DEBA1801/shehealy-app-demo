import { NextRequest, NextResponse } from "next/server";

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from "@/src/features/healer/lib/healerAuth";
import { resyncHealerGoogleCalendar } from "@/src/shared/lib/googleCalendarSync";

type ResyncResponse =
  | {
      success: true;
      result: Awaited<ReturnType<typeof resyncHealerGoogleCalendar>>;
    }
  | {
      error: string;
    };

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
): Promise<NextResponse<ResyncResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const result = await resyncHealerGoogleCalendar(user.id);
    return NextResponse.json({ success: true, result }, { status: 200 });
  } catch (error) {
    if (error instanceof HealerAuthError) {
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
