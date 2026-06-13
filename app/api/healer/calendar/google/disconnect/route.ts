import { NextRequest, NextResponse } from "next/server";

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from "@/src/features/healer/lib/healerAuth";
import { disconnectHealerGoogleCalendar } from "@/src/shared/lib/googleCalendarSync";

type DisconnectResponse =
  | {
      connection: Awaited<ReturnType<typeof disconnectHealerGoogleCalendar>>;
    }
  | {
      error: string;
    };

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
): Promise<NextResponse<DisconnectResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const connection = await disconnectHealerGoogleCalendar(user.id);
    return NextResponse.json({ connection }, { status: 200 });
  } catch (error) {
    if (error instanceof HealerAuthError) {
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
